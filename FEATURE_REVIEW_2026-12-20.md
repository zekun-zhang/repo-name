# Feature Review — 2026-12-20

## Status: Planning Document #44 — 154 Proposals, 0 Implemented

The pattern continues: a scheduled task fires, another review appears. The last four reviews (GG through II) each concluded with "stop planning, start building." This one makes the same observation, then does its job anyway.

This review targets **five blind spots found by auditing the actual runtime behavior of the code**, not by brainstorming feature categories. Each proposal comes from a concrete weakness observed in the source files themselves.

---

## Code Audit: What the Source Actually Reveals

Reading all 13 source files and the server closely, five issues surface that no prior proposal has addressed — not because they're exotic, but because prior reviews focused on what the app *could* do rather than where the app *actually breaks down* for someone using it daily.

| Blind Spot | File | Why It Matters |
|-----------|------|----------------|
| Grid only shows last 14 days — all older data is invisible | `App.tsx:24` | Months of history exist in `data.json` but the user can never see it |
| `createdAt` is stored but never used — new habits look like failures | `types.ts:8`, `HabitRow.tsx:130-151` | A habit created yesterday shows 13 blank cells |
| Only current streak shown — no memory of personal bests | `utils.ts:16-35` | Breaking a streak feels like losing everything |
| Server has zero backup mechanism — one bad write loses all data | `server/app.js:31-33` | `writeData` overwrites the single file with no safety net |
| 14-column grid overflows on mobile — no responsive handling | `App.css:254-266` | Day cells are fixed 26px; 14 columns + label + streak + actions ≈ 500px minimum |

---

## New Feature Proposals: JJ Series

### JJ1: Date Range Navigator — See Your Whole History

**Blind spot:** `App.tsx` line 24 hardcodes `generatePastNDays(14, today)`. All log data older than 14 days is invisible in the UI. A user with 6 months of data sees only the last 2 weeks, forever. Their long-term patterns, early struggles, and growth arc are hidden in a JSON file they'll never open.

**Problem:** The habit tracker stores every completion since the habit was created, but only renders the most recent 14. There's no way to scroll, pan, or navigate through time. A user who wants to see "how was my October?" can't. This makes the app feel ephemeral — like it only cares about the present — when the whole point of a habit tracker is to show long-term consistency.

**What:** Two arrow buttons flanking the "Last 14 days" header. "←" shifts the window 7 days earlier. "→" shifts it 7 days later (disabled when already showing today). A "Today" button snaps back to the current view. The window always shows 14 consecutive days; only the offset changes.

**Implementation:**
```typescript
// In App.tsx
const [dayOffset, setDayOffset] = useState(0)
const referenceDate = useMemo(() => {
  const d = new Date(today)
  d.setDate(d.getDate() - dayOffset)
  return d.toISOString().slice(0, 10)
}, [today, dayOffset])
const past14Days = generatePastNDays(14, referenceDate)
```

- Left arrow: `setDayOffset(prev => prev + 7)` — goes back one week
- Right arrow: `setDayOffset(prev => Math.max(0, prev - 7))` — goes forward one week
- "Today" button: `setDayOffset(0)` — only shown when offset > 0
- The date column headers already render from `past14Days`, so they update automatically
- Toggling cells in past windows still works — the toggle function doesn't restrict by date

**What it does NOT do:** No infinite scroll, no calendar picker, no month view. Just two arrows and a reset button on the existing grid.

**Lines of code:** ~25 (3 state, 10 navigation buttons, 12 CSS for the nav bar).
**Effort:** 30 minutes.

---

### JJ2: Habit Age Awareness — Don't Punish What Didn't Exist

**Blind spot:** Every habit has a `createdAt` timestamp (`types.ts:8`), but `HabitRow.tsx` renders all 14 day cells identically regardless of when the habit was created. A habit added today shows 13 blank cells — visually indistinguishable from 13 missed days. This makes new habits look like failures from day one.

**Problem:** The blank-cell-equals-failure visual language is correct for days where the habit existed and was skipped. It's wrong for days before the habit existed. The user knows the difference, but the UI doesn't show it. For someone adding their fifth new habit, the grid is a wall of "failure" that's actually just "not yet started." This subtly discourages adding new habits.

**What:** Day cells for dates before the habit's `createdAt` get a distinct visual treatment: lower opacity, no hover effect, no click handler, and a different background (diagonal hatch or simple dimming). They're clearly "not applicable" rather than "missed."

**Implementation:**
```typescript
// In HabitRow.tsx, inside the past14Days.map():
const habitStartDate = habit.createdAt.slice(0, 10)
const existed = d >= habitStartDate

return (
  <td key={d}>
    {existed ? (
      <button className={...} onClick={() => onToggle(habit.id, d)} aria-pressed={checked}>
        {checked ? '✓' : ''}
      </button>
    ) : (
      <span className="day-cell day-cell-na" aria-label="Before habit was created" />
    )}
  </td>
)
```

CSS addition:
```css
.day-cell-na {
  opacity: 0.2;
  cursor: default;
  background: repeating-linear-gradient(
    45deg, transparent, transparent 3px,
    rgba(55, 65, 81, 0.3) 3px, rgba(55, 65, 81, 0.3) 4px
  );
}
```

**Side effect:** This also fixes a latent bug — users can currently toggle completion for dates before a habit existed, creating logically impossible data.

**Lines of code:** ~20 (10 component logic, 10 CSS).
**Effort:** 20 minutes.

---

### JJ3: Streak Personal Best — Memory of Your Peak

**Blind spot:** `calculateStreak` in `utils.ts` computes only the *current* streak — the unbroken chain ending today. When a streak breaks, it resets to 0. The user's best-ever performance vanishes. There's no record of "you once kept this up for 23 consecutive days."

**Problem:** Losing a long streak is the #1 reason people abandon habit trackers. The current UI makes it worse: yesterday you had "14 days," today you have "0 days." The 14-day achievement is gone, replaced by a number that says "you failed." A personal best record changes the narrative: "0 days current, 14 days best" says "you've done this before — you can do it again."

**What:** Display both current streak and all-time best streak in the streak pill. Format: `3d / best: 14d`. When the current streak equals or exceeds the best, show a "New best!" indicator (a subtle star or color change).

**Implementation:**
```typescript
// New function in utils.ts
export function longestStreak(dates: string[], frequency: 'daily' | 'weekly'): number {
  if (!dates.length) return 0
  if (frequency === 'weekly') return longestWeeklyStreak(dates)

  const sorted = [...dates].sort()
  let best = 1, current = 1

  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1])
    const curr = new Date(sorted[i])
    const diffDays = (curr.getTime() - prev.getTime()) / 86400000

    if (diffDays === 1) {
      current++
      best = Math.max(best, current)
    } else if (diffDays > 1) {
      current = 1
    }
    // diffDays === 0: duplicate date, skip
  }
  return best
}
```

UI change in `HabitRow.tsx`:
```typescript
const best = longestStreak(dates, habit.frequency)
const isNewBest = streak > 0 && streak >= best
// streak pill shows: "3d / 14d" or "14d ★" when current equals best
```

**Data model change:** None. This is computed from existing log data on each render. No migration, no server change, no new API.

**Lines of code:** ~40 (20 util function, 10 weekly variant, 10 display logic).
**Effort:** 45 minutes.

---

### JJ4: Write-Ahead Backup — Server Data Safety Net

**Blind spot:** `server/app.js` line 31-33 — `writeData` does `fs.writeFile(dataFile, ...)`. This is a destructive overwrite. If the process crashes mid-write, `data.json` is corrupted or truncated. If a bug causes bad data to be serialized, the good data is gone. There is no backup, no write-ahead log, no recovery mechanism.

**Problem:** The app stores potentially months of personal consistency data in a single file. `fs.writeFile` is not atomic on most filesystems — a crash during write can produce a half-written file. Even without crashes, bugs in future features could write malformed data, overwriting valid data permanently. For a tool whose entire value is accumulated history, this is an existential risk.

**What:** Two changes:
1. **Atomic writes**: Write to a temp file first, then rename (rename is atomic on POSIX). This prevents half-written corruption.
2. **Rotating backups**: Before each write, copy the current file to `data.backup.json`. Keep one backup — the last known-good state. The user can manually restore by copying it back.

**Implementation:**
```javascript
// Replace writeData in server/app.js
async function writeData(data) {
  const content = JSON.stringify(data, null, 2)

  // Rotate backup (best-effort, don't fail the write)
  try {
    await fs.copyFile(dataFile, dataFile.replace('.json', '.backup.json'))
  } catch { /* first write, no existing file to back up */ }

  // Atomic write: write to temp, then rename
  const tmpFile = dataFile + '.tmp'
  await fs.writeFile(tmpFile, content, 'utf-8')
  await fs.rename(tmpFile, dataFile)
}
```

**What it does NOT do:** No version history, no multiple backup generations, no cloud sync. Just one backup file and crash-safe writes. The simplest meaningful safety net.

**Lines of code:** ~10.
**Effort:** 15 minutes.

---

### JJ5: Responsive Grid — Make It Work on Phones

**Blind spot:** The habit grid renders 14 day-columns at a fixed 26px each, plus a habit name column, a streak column, and an action buttons column. The minimum table width is roughly 500-550px. Phone screens are 375px. The only accommodation is `overflow-x: auto` on `.habits-table-wrapper` — meaning the grid scrolls horizontally. Users must scroll left-right to see their recent days and then scroll again to reach the action buttons. This makes the app unusable as a daily mobile tool.

**Problem:** Most habit tracking happens on phones — first thing in the morning, last thing at night. If the user can't see today's column and the action buttons on the same screen, every interaction requires scrolling. The friction will drive them to a native app.

**What:** A CSS-only responsive adjustment. On screens narrower than 600px:
- Reduce the visible window from 14 days to 7 days
- Today's column is always visible (furthest right)
- Increase cell size slightly for touch targets (32px instead of 26px)
- Stack the row actions vertically

**Implementation:**
```typescript
// In App.tsx — make the day count responsive
const [dayCount, setDayCount] = useState(14)

useEffect(() => {
  const mq = window.matchMedia('(max-width: 600px)')
  const handler = (e: MediaQueryListEvent | MediaQueryList) => {
    setDayCount(e.matches ? 7 : 14)
  }
  handler(mq)
  mq.addEventListener('change', handler)
  return () => mq.removeEventListener('change', handler)
}, [])

const past14Days = generatePastNDays(dayCount, today)
```

CSS additions:
```css
@media (max-width: 600px) {
  .day-cell { width: 32px; height: 32px; }
  .row-actions { flex-direction: column; gap: 2px; }
  .habits-table th, .habits-table td { padding: 4px 2px; }
}
```

**What it does NOT do:** No separate mobile view, no native app wrapper, no swipe gestures. Just fewer columns and bigger touch targets on small screens.

**Lines of code:** ~25 (10 responsive state, 15 CSS).
**Effort:** 30 minutes.

---

## What These Five Proposals Share

| Property | JJ1 | JJ2 | JJ3 | JJ4 | JJ5 |
|----------|-----|-----|-----|-----|-----|
| Found by reading actual source code | ✓ | ✓ | ✓ | ✓ | ✓ |
| Genuinely novel (never proposed in 154 entries) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Under 1 hour to implement | ✓ | ✓ | ✓ | ✓ | ✓ |
| No data migration required | ✓ | ✓ | ✓ | ✓ | ✓ |
| No new API endpoints | ✓ | ✓ | ✓ | ✓ | — |
| Fixes a real usability or safety problem | ✓ | ✓ | ✓ | ✓ | ✓ |

Total effort for all five: ~2.5 hours.

---

## Honest Assessment

This is review #44. The project now has **159 proposals and 0 implementations**. The planning-to-code ratio is approximately 500 characters of planning per line of running code.

The JJ-series proposals above are designed from code-level observations, not feature brainstorming. Each addresses a concrete weakness visible in the source: invisible history (JJ1), misleading visuals (JJ2), lost achievement data (JJ3), data loss risk (JJ4), and phone unusability (JJ5). They are small, independent, and require no model changes.

The most impactful items across the entire backlog remain items 1-6 from BACKLOG.md (timezone fix, aria labels, search, audio, batch check-in, difficulty). The JJ-series proposals slot in well as quick wins that improve daily reliability. BACKLOG.md has been updated to reflect this.

---

*Generated by scheduled task "daily feature review", 2026-12-20 18:07 UTC.*
*Review #44. Proposals to date: 159 (154 prior + JJ1-JJ5). Implemented: 0.*
