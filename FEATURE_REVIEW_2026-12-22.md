# Feature Review — 2026-12-22

## Code Audit Summary

This review is based on reading all 13 source files (~1,358 lines including CSS) and cross-referencing against the full 164 prior proposals across 45 planning documents. The focus: **runtime behavior and UI semantics** that prior reviews treated as background assumptions rather than proposable improvements.

### Key observations from this audit

1. **The grid has no day-of-week context** — `HabitTable.tsx:60-62` formats dates as `M/D` (e.g. "12/22"). There is no indication of which columns are Monday, Saturday, or Sunday. The user must mentally count backward from today to identify weekday patterns. For a tool built around daily rhythms, the grid is rhythm-blind.

2. **Weekly habits render identically to daily habits** — a weekly habit shows 14 individual day cells, but the user's target is per-week, not per-day. The grid says "you missed Monday, Tuesday, Wednesday..." for a habit whose contract is "once this week." `calculateWeeklyStreak` in `utils.ts:45-59` correctly groups by ISO week, but `HabitRow.tsx:130-151` doesn't — the grid and the streak logic disagree about what a "weekly" habit means.

3. **`readData()` silently wipes data on corruption** — `server/app.js:22-28` catches all read/parse errors and returns `{ habits: [], logs: {} }`. If `data.json` is corrupted (truncated write, disk error, hand-edit), every subsequent request sees empty data. The first write (any toggle, any habit edit) then overwrites the corrupted file with the empty state. All history is permanently destroyed, and neither the server nor the client logs a warning. JJ4 covers write-side safety; nothing covers this read-side bomb.

4. **Streaks are the only metric, and they're punishing** — the streak pill shows consecutive completions from today backward. Break a 30-day streak and you see "0 days." There is no memory of overall consistency. `calculateStreak` processes the full `dates` array but extracts only one number. The data for a richer metric (completion rate) already exists and is computed nowhere.

5. **`showToast` has a timer leak** — `useHabits.ts:13-16` creates a new `setTimeout` on every call without canceling the previous one. If two errors fire 2 seconds apart, the first timer (1 second remaining) clears the second toast early. Additionally, toasts only appear for errors — creating, archiving, or unarchiving a habit gives zero confirmation feedback.

---

## New Proposals (LL Series)

### LL1: Day-of-Week Column Identifiers + Weekend Shading

**Problem:** The grid header shows dates like "12/8", "12/9", "12/10" — fourteen numbers with no day-of-week context. The user cannot tell at a glance which columns are weekends. For habits with natural weekly rhythms (exercise, reading, meal prep), the most important pattern — "am I consistent on weekdays but skip weekends?" — is invisible. The user has to mentally map every column to a weekday before any pattern emerges.

**Solution:** Two changes in `HabitTable.tsx`:
1. Add a row of tiny day-of-week initials ("M", "T", "W", "T", "F", "S", "S") above the M/D labels.
2. Apply a subtle background tint to Saturday and Sunday columns (a `rgba(255,255,255,0.03)` stripe) so weekends are visually distinct across all habit rows.

**Implementation:**
```typescript
// In HabitTable.tsx, add above the M/D header row:
<tr>
  <th />
  <th />
  {past14Days.map((d) => {
    const day = new Date(d).getDay() // 0=Sun, 6=Sat
    const initial = ['S','M','T','W','T','F','S'][day]
    return <th key={`dow-${d}`} className={day === 0 || day === 6 ? 'weekend-col' : ''}>{initial}</th>
  })}
  <th />
</tr>
```

CSS addition:
```css
.weekend-col { color: rgba(156, 163, 175, 0.5); }
td.weekend-cell { background: rgba(255, 255, 255, 0.02); }
```

Pass the weekend flag into `HabitRow` so the `<td>` wrappers on day cells also carry the class. The visual effect is subtle — a barely-there stripe that makes the weekly rhythm scannable without reading any dates.

**Why this is new:** No prior proposal has addressed day-of-week display. The closest are "weekly rhythm score" (1 proposal, computes a number) and calendar-view heatmaps (5 proposals, entirely different components). This modifies the *existing* grid headers with zero new components and zero data changes.

**Effort:** 15 minutes
**Files changed:** `src/components/HabitTable.tsx`, `src/components/HabitRow.tsx`, `src/App.css`
**Risk:** Low — additive CSS, no data model impact

---

### LL2: Weekly Habit Grid View (Show Weeks, Not Days)

**Problem:** A habit with `frequency: 'weekly'` renders 14 individual day cells identical to a daily habit. The user picks "Weekly" expecting weekly tracking, but the grid says "you missed Monday, Tuesday, Wednesday, Thursday, Friday..." — 5 blank cells for a habit where checking in once this week is the actual target. The disconnect between the frequency model and the grid display is confusing and demoralizing. `calculateWeeklyStreak` already knows about ISO weeks; the grid does not.

**Solution:** When rendering a weekly habit, replace the 14 day-cells with week-cells. Each cell represents one ISO week. The cell is checked if any completion exists in that week. Show approximately the same horizontal span: 8 week-cells (covering ~2 months of history) in the same table width as 14 day-cells.

**Implementation:**
```typescript
// New utility in utils.ts
export function generatePastNWeeks(n: number, today: string): { weekKey: string; label: string; dates: string[] }[] {
  const weeks: { weekKey: string; label: string; dates: string[] }[] = []
  const cursor = new Date(today)
  // Walk to start of current ISO week (Monday)
  const dayOfWeek = cursor.getDay() || 7
  cursor.setDate(cursor.getDate() - dayOfWeek + 1)

  for (let i = 0; i < n; i++) {
    const weekStart = new Date(cursor)
    const weekEnd = new Date(cursor)
    weekEnd.setDate(weekEnd.getDate() + 6)
    const weekKey = getISOWeek(cursor.toISOString().slice(0, 10))
    const label = `${weekStart.getMonth() + 1}/${weekStart.getDate()}`
    // Collect all 7 dates in this week for checking
    const dates: string[] = []
    for (let d = 0; d < 7; d++) {
      const wd = new Date(weekStart)
      wd.setDate(wd.getDate() + d)
      dates.push(wd.toISOString().slice(0, 10))
    }
    weeks.unshift({ weekKey, label, dates })
    cursor.setDate(cursor.getDate() - 7)
  }
  return weeks
}
```

In `HabitRow`, when `habit.frequency === 'weekly'`: render week-cells instead of day-cells. Each week-cell checks if `dates.some(d => weekDates.includes(d))`. Click on a week-cell toggles today's date (if the week is current) or the first day of that week (for past weeks).

The header for weekly habits shows "W49", "W50", "W51" etc. instead of M/D. The streak pill already correctly shows weekly streaks.

**Why this is new:** The code audit identified "weekly frequency is partially implemented — streak calculation handles weekly, but the grid always shows 14 individual days." No prior proposal has addressed the grid representation for weekly habits. This is the missing piece that makes weekly frequency actually make sense.

**Effort:** 45 minutes
**Files changed:** `src/utils.ts`, `src/components/HabitRow.tsx`, `src/components/HabitTable.tsx`, `src/App.css`
**Risk:** Medium — changes grid rendering for weekly habits; daily habits are unaffected

---

### LL3: Silent Data Wipe Prevention (Read-Side Corruption Guard)

**Problem:** `server/app.js:22-28`:
```javascript
async function readData() {
  try {
    const raw = await fs.readFile(dataFile, 'utf-8')
    return JSON.parse(raw)
  } catch {
    return { habits: [], logs: {} }
  }
}
```
This catches ALL errors — file not found, permission denied, JSON parse failure, truncated file — and returns empty data. The intent is to handle first-run (no file exists yet), but the effect is catastrophic for any other failure mode.

Scenario: a half-written `data.json` from a mid-write crash (the exact problem JJ4 prevents on the write side). `readData()` catches the parse error. Returns `{ habits: [], logs: {} }`. The user opens the app. It loads fine — just empty. The user creates a habit. `writeData` overwrites `data.json` with `{ habits: [newHabit], logs: {} }`. Six months of history is permanently gone.

**Solution:** Distinguish "file doesn't exist" from "file exists but is unreadable":
```javascript
async function readData() {
  try {
    const raw = await fs.readFile(dataFile, 'utf-8')
    return JSON.parse(raw)
  } catch (err) {
    if (err.code === 'ENOENT') {
      return { habits: [], logs: {} }  // first run, no file yet
    }
    // File exists but is corrupted — do NOT return empty
    console.error(`CRITICAL: data.json is corrupted or unreadable: ${err.message}`)
    throw err  // let the request fail with 500
  }
}
```

This ensures that a corrupted file causes visible API errors ("Failed to load habits") instead of silently wiping data. The user sees the error state, the server logs the problem, and the corrupted file is preserved for manual recovery.

**Why this is new:** JJ4 proposed write-side safety (atomic writes + backup). No proposal has addressed the read-side failure path. These are independent problems — JJ4 prevents corruption from happening; LL3 prevents corruption from cascading into data loss if it happens anyway (from any cause, including bugs JJ4 can't prevent).

**Effort:** 10 minutes
**Files changed:** `server/app.js`
**Risk:** Very low — only changes behavior for corrupted files, which currently results in silent data loss

---

### LL4: Completion Rate Metric

**Problem:** The streak pill is the only performance indicator. It shows consecutive completions from today backward. A user who completed a habit 27 out of 30 days sees "0 days" after one miss. The 90% consistency is invisible — only the broken chain matters. This is the #1 UX complaint about streak-based habit trackers: streaks are psychologically punishing. They make consistent users feel like failures after a single bad day.

**Solution:** Show a completion rate percentage alongside the streak: `3d (87%)`. Computed as:
```typescript
function completionRate(dates: string[], createdAt: string, today: string): number {
  const start = new Date(createdAt.slice(0, 10))
  const end = new Date(today)
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1)
  const completions = dates.filter(d => d >= createdAt.slice(0, 10) && d <= today).length
  return Math.round((completions / totalDays) * 100)
}
```

For weekly habits: `weeksWithCompletion / weeksSinceCreation × 100`.

Display: the streak pill becomes `3d · 87%`. The percentage uses a subtle color scale: ≥80% green, 50-79% yellow, <50% dim. The streak remains prominent; the rate is secondary text.

**Why this is new:** Prior analytics proposals (heatmaps: 5, sparklines: 2, radar chart: 1, momentum map: 1) all require new views, new components, or rich visualizations. This is a single computed number displayed in the *existing* streak pill area. No new components, no new views, no data model changes. It uses `createdAt` (currently stored but never displayed) and the existing dates array.

**Effort:** 25 minutes
**Files changed:** `src/utils.ts`, `src/components/HabitRow.tsx`, `src/App.css`
**Risk:** Low — additive display, existing streak unchanged

---

### LL5: Toast Timer Fix + Success Feedback

**Problem (bug):** `useHabits.ts:13-16`:
```typescript
const showToast = useCallback((msg: string) => {
  setToast(msg)
  setTimeout(() => setToast(null), 3000)
}, [])
```
Each call creates a new timeout without canceling previous ones. If error A fires at t=0 and error B fires at t=2s, the timer from A clears B's toast at t=3s — B is visible for only 1 second instead of 3.

**Problem (UX):** Toasts only appear for errors. The user gets no confirmation that:
- A habit was created ("Failed to save" on error, silence on success)
- A habit was archived ("Failed to archive" on error, silence on success)
- A habit was unarchived (same)
- A habit was deleted (the `confirm()` dialog is the only feedback — if it succeeds, silence)

This is asymmetric: the user is told when things go wrong but not when things go right. For an app about positive reinforcement, this is exactly backward.

**Solution:**
```typescript
const timerRef = useRef<ReturnType<typeof setTimeout>>()

const showToast = useCallback((msg: string, type: 'error' | 'success' = 'error') => {
  if (timerRef.current) clearTimeout(timerRef.current)
  setToast({ msg, type })
  timerRef.current = setTimeout(() => setToast(null), 3000)
}, [])
```

Then add success calls:
- `addHabit`: after `api.createHabit` resolves, `showToast('Habit created!', 'success')`
- `archive`: after `api.archiveHabit` resolves, `showToast('Habit archived', 'success')`
- `unarchive`: after `api.unarchiveHabit` resolves, `showToast('Habit restored', 'success')`

CSS: success toast uses green background (`rgba(22, 163, 74, 0.95)`) instead of red. Same position, same animation.

**Why this is new:** "Undo toast" was proposed 4 times (FF2, V1, S3, plus one parked mention) — those are about adding an undo action to the toast. This fixes a *timer bug* in the existing toast system and adds *confirmation feedback* — different problem, different solution. No prior proposal has identified the stacking-timeout bug or proposed success toasts.

**Effort:** 20 minutes
**Files changed:** `src/hooks/useHabits.ts`, `src/App.tsx`, `src/App.css`
**Risk:** Low — fixes existing bug, adds non-blocking feedback

---

## Updated Backlog

Ordered by impact-to-effort ratio, with LL proposals integrated. BACKLOG.md remains the single source of truth.

### Tier 1 — Critical fixes & safety (1.75 hours)
| # | ID | Feature | Est. | Rationale |
|---|-----|---------|------|-----------|
| 1 | B1 | Fix timezone bug (UTC→local) | 15 min | Data corruption — completions on wrong day |
| 2 | KK3 | Safe optimistic rollback | 15 min | Data-loss race condition in existing UI |
| 3 | LL3 | Silent data wipe prevention | 10 min | Corrupted file causes permanent data loss |
| 4 | JJ4 | Write-ahead backup + atomic writes | 15 min | Data loss prevention on crash |
| 5 | KK1 | Stale tab detection & date refresh | 20 min | Wrong-day toggles after midnight |
| 6 | B3 | Add aria-labels to day cells | 15 min | Accessibility baseline |
| 7 | LL5 | Toast timer fix + success feedback | 20 min | Fixes timer bug, adds confirmation UX |

### Tier 2 — High-impact quick wins (3.25 hours)
| # | ID | Feature | Est. | Rationale |
|---|-----|---------|------|-----------|
| 8 | LL1 | Day-of-week column identifiers | 15 min | Grid becomes rhythm-scannable |
| 9 | KK2 | Habit-colored completion cells | 25 min | Makes color picker meaningful |
| 10 | LL4 | Completion rate metric | 25 min | Forgiving alternative to streak-only |
| 11 | KK4 | Temporal momentum fade | 20 min | Grid communicates recency |
| 12 | JJ2 | Habit age awareness | 20 min | Stop showing misleading blank cells |
| 13 | II1 | Search & filter bar | 20 min | Essential at 10+ habits |
| 14 | LL2 | Weekly habit grid view | 45 min | Weekly frequency finally makes visual sense |
| 15 | JJ1 | Date range navigator | 30 min | Access to history beyond 14 days |
| 16 | JJ3 | Streak personal best | 45 min | "You've done better before" motivation |

### Tier 3 — Meaningful features (4.5 hours)
| # | ID | Feature | Est. | Rationale |
|---|-----|---------|------|-----------|
| 17 | KK5 | Progressive inline onboarding | 1 hr | First-use experience |
| 18 | JJ5 | Responsive grid (7-day mobile) | 30 min | App is unusable on phones |
| 19 | II4 | Batch check-in | 1 hr | Power-user daily workflow |
| 20 | GG2 | Export/Import data | 2 hr | Data ownership and backup |

### Tier 4 — Model upgrades (9 hours, defer until Tiers 1–3 complete)
| # | ID | Feature | Est. | Rationale |
|---|-----|---------|------|-----------|
| 21 | HH1 | Flexible frequency targets | 3 hr | "3x/week" is a real need |
| 22 | HH3 | Habit lifecycle states | 2 hr | Paused/completed replaces binary archived |
| 23 | HH2 | Completion metadata (quality + notes) | 4 hr | Track how, not just whether |

### Parked (good ideas, not yet prioritized)
- BB5: Light/dark theme toggle (1.5 hr)
- GG3: Keyboard navigation (3 hr)
- II2: Habit difficulty rating (45 min)
- II3: Completion audio feedback (30 min)
- FF1: Manual habit ordering (1.5 hr)

### Dropped from prior reviews
All prior dropped items remain dropped. See FEATURE_REVIEW_2026-12-20.md for the full dropped list.

---

## The Elephant in the Room

This is review **#46**. The project has **169 proposals and 0 implementations**. The planning-to-code ratio is now approximately 530 characters of planning per line of running code. Every review since #38 has explicitly said "stop planning, start building." This one makes the same observation.

The LL-series proposals above are designed from code-level observations — a grid that hides its own weekly rhythm (LL1), a frequency mode whose grid contradicts its streak logic (LL2), a read-path that silently destroys data (LL3), a metric that's punishing instead of motivating (LL4), and a toast system with a timer bug (LL5). They total ~2 hours of implementation.

If this scheduled task were reconfigured to implement Tier 1 items (1-7) instead of producing review #47, the app would have correct timezones, safe rollbacks, corruption protection, stale-tab detection, accessibility labels, and working toasts — all in under 2 hours of coding.

---

## Stats
- **Total proposals to date:** 169 (164 prior + 5 new LL-series)
- **Proposals implemented:** 0
- **Backlog items:** 23 ordered + 5 parked
- **Estimated total backlog effort:** ~19.5 hours
- **This review's focus:** Grid semantics, read-side data safety, and metric psychology
