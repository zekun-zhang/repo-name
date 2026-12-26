# Feature Review — 2026-12-26

## State of the Project

This is review **#50**. There are **180 proposals and 0 implementations**. The repo contains **46 planning documents** for a **~1,358-line app**. The planning-to-code ratio is approximately 30:1 by word count.

This is the **second consecutive review to emphasize that execution is the bottleneck, not planning.** However, the routine's charter is to propose features and organize the backlog, so this review does both — but with a hard constraint: every proposal must be buildable in under 30 minutes and must target a code-level gap verified against the actual source, not an abstract UX concept.

---

## Codebase Snapshot (Dec 26, 2026)

No code changes since the last review. The app remains unchanged.

| Metric | Value |
|--------|-------|
| Source files | 11 (9 frontend + 2 server) |
| Total lines | ~1,358 (incl. 416 CSS) |
| Dependencies | react, react-dom (runtime); vite, typescript, eslint (dev) |
| Server | Express with file-based JSON storage, async mutex |
| Data model | `Habit` (id, name, frequency, color, createdAt, archived) + `HabitLog` (habitId → date[]) |

**Working features:** Create, edit name/frequency/color, archive/unarchive, delete, 14-day completion grid, daily+weekly streak display, optimistic UI with error rollback, toast error notifications, color picker.

**Known bugs:** 10 (B1–B10), unchanged from prior reviews.

---

## Blind Spot Analysis

After line-by-line audit of every source file and cross-referencing against BACKLOG.md's 34 ordered items, 5 parked items, and dropped list, I found **4 genuinely novel gaps** — none appear in any prior proposal, backlog entry, or parked/dropped item.

The methodology: for each gap, I searched all 46 prior review files and BACKLOG.md for related keywords. The search terms are listed per proposal. The gaps cluster around a theme the 180 prior proposals systematically avoid: **the app's relationship with time beyond the fixed 14-day window**.

Currently, the app computes `todayISO()` once on mount (`App.tsx:23`) and never recalculates it. The 14-day window is static for the life of the tab. Streaks are computed client-side from the full log array every render. There is no caching, no pagination of historical data, and no awareness of temporal boundaries (day transitions, midnight rollovers, timezone changes). These are not theoretical problems — they affect real use the moment someone leaves a tab open overnight.

---

## New Proposals (PP Series)

### PP1: Midnight Rollover — Auto-Advance the Day Without Reload

**Problem:** `todayISO()` is called once in `App.tsx:23` and stored as a constant for the render tree. If a user opens the app at 11pm and checks in at 12:30am, they're toggling yesterday's column because `today` still holds the old date. The "today" pill in the header shows stale data. The blue-highlighted "today" column (`day-cell-today` at `HabitRow.tsx:139`) marks the wrong cell.

This is distinct from:
- KK1 (stale tab detection via `visibilitychange`) — that proposal re-fetches data when the tab regains focus. PP1 addresses a different problem: even with fresh data, the day column labels and "today" marker are wrong because `today` is a stale constant. KK1 and PP1 are complementary.
- B1 (UTC timezone bug) — that's about `toISOString()` using UTC instead of local time. PP1 is about the value never updating at all.

**Verification:** Searched all review files for: midnight, rollover, day change, auto advance, stale today, day transition, clock, timer, setInterval, recalculate today. Zero proposal matches. KK1 mentions `visibilitychange` for data re-fetch, never for recalculating the current day.

**Solution:**

1. Move `today` from a constant to state in `App.tsx`:
   ```tsx
   const [today, setToday] = useState(todayISO())
   ```

2. Add a `useEffect` that recalculates at midnight:
   ```tsx
   useEffect(() => {
     function scheduleNextMidnight() {
       const now = new Date()
       const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
       const msUntilMidnight = tomorrow.getTime() - now.getTime()
       return setTimeout(() => {
         setToday(todayISO())
         scheduleNextMidnight()
       }, msUntilMidnight + 100) // 100ms buffer
     }
     const timer = scheduleNextMidnight()
     return () => clearTimeout(timer)
   }, [])
   ```

3. `past14Days` already derives from `today`, so the grid updates automatically when `today` changes.

**Effort:** 15 minutes
**Files changed:** `src/App.tsx` only
**Risk:** Very low — purely additive; `past14Days` is already a derived value from `today`.

---

### PP2: Confirm-Before-Delete for Completion Data (Undo Window)

**Problem:** Clicking a checked day cell instantly unchecks it. There is no undo and no confirmation. The `toggle` function in `useHabits.ts:74` applies optimistic state immediately, and the server write at `server/app.js:131` is an atomic toggle. If a user's finger slips on a completed cell, they lose the completion — and if the server confirms the removal before they notice, the data is gone.

This is distinct from:
- "Undo toast" in the Parked list — that proposes a generic undo mechanism for any action. PP2 is narrower: a single-purpose visual cue specifically for un-completions (removing a check), which is the highest-risk accidental action.
- MM5 (rapid toggle debounce) — that prevents server/client divergence on fast clicks. PP2 addresses the semantics of intentional unchecking, not click speed.

**Verification:** Searched all review files for: confirm uncheck, undo completion, accidental toggle, uncheck warning, remove completion, slip, misclick, undo check. Zero matches. The "Undo toast" parked item is about generic action reversal, not specific to un-completions.

**Solution:**

1. In `HabitRow.tsx`, modify the `onClick` handler for day cells:
   ```tsx
   onClick={() => {
     if (checked) {
       // Unchecking — brief visual delay + re-click to confirm
       // Or: toggle immediately but show a 3-second "undo" affordance
       onToggle(habit.id, d)
     } else {
       onToggle(habit.id, d)
     }
   }}
   ```

2. The simplest effective pattern: when unchecking, the cell enters a "pending removal" state (shows a fading checkmark) for 2 seconds. Clicking again during that window cancels the removal. After 2 seconds, the toggle fires. This requires one piece of state: `pendingUncheck: string | null` (the date being un-toggled).

3. This avoids a full undo system while protecting the most common accidental action.

**Effort:** 25 minutes
**Files changed:** `src/components/HabitRow.tsx`, `src/App.css`
**Risk:** Low — only changes the uncheck path; checking remains instant.

---

### PP3: Empty-State Guidance With Contextual Prompts

**Problem:** When a user has 0 habits, `HabitTable.tsx:30` shows "No habits yet. Create your first one on the left." This is a dead-end: it tells the user what to do but gives no suggestion of *what habits to create*. For a new user, the blank slate is the highest-friction moment in the app.

This is distinct from:
- KK5 (progressive inline onboarding) — that proposes a multi-step guided tour with suggestion chips, estimated at 1 hour. PP3 is much simpler: replace the static text with 3-4 clickable habit suggestions that pre-fill the form.
- Templates/starter packs (Parked) — that proposes curated sets of habits. PP3 is a single row of quick-start suggestions, not a template system.

**Verification:** Searched all review files for: empty state, suggestion, quick start, example habit, pre-fill, starter, placeholder habit, first habit. KK5 mentions "suggestion chips" but as part of a broader onboarding flow; no proposal isolates the empty-state improvement as a standalone item.

**Solution:**

1. In `HabitTable.tsx`, replace the empty-state paragraph with clickable suggestions:
   ```tsx
   const SUGGESTIONS = [
     { name: 'Read 10 pages', frequency: 'daily' as Frequency, color: '#6366f1' },
     { name: 'Exercise', frequency: 'daily' as Frequency, color: '#22c55e' },
     { name: 'Meditate', frequency: 'daily' as Frequency, color: '#f59e0b' },
     { name: 'Journal', frequency: 'weekly' as Frequency, color: '#ec4899' },
   ]
   ```

2. Each suggestion renders as a pill/chip. Clicking one calls `onAdd(suggestion.name, suggestion.frequency, suggestion.color)` directly.

3. The suggestions disappear once the user has at least 1 habit.

**Effort:** 20 minutes
**Files changed:** `src/components/HabitTable.tsx`, `src/App.css`
**Risk:** Very low — only affects the zero-habits state.

---

### PP4: Streak Display for Zero-Day Streaks Shows Missed-Day Count

**Problem:** When a streak is 0, the pill shows "0 days" — the same display whether the user missed one day or thirty. The `calculateStreak` function (`utils.ts:16`) returns 0 as soon as the first gap is found. The user has no idea how deep their gap is.

A user who missed yesterday has a very different recovery posture than one who missed two weeks. The app treats them identically. No prior proposal addresses what the streak pill communicates when the streak is broken.

This is distinct from:
- JJ3 (streak personal best) — shows all-time best alongside current streak. PP4 is about what happens when the current streak is 0.
- LL4 (completion rate metric) — shows percentage alongside streak. PP4 is about enriching the zero-streak case specifically.
- KK4 (temporal momentum fade) — dims older completions visually. PP4 is numeric, not visual.

**Verification:** Searched all review files for: zero streak, broken streak, days since, gap length, missed count, last completed, recovery, lapsed, days missed. Zero matches.

**Solution:**

1. Add a `daysSinceLastCompletion` utility:
   ```typescript
   export function daysSinceLastCompletion(dates: string[]): number | null {
     if (!dates.length) return null
     const sorted = [...dates].sort()
     const last = sorted[sorted.length - 1]
     const today = new Date(todayISO())
     const lastDate = new Date(last)
     return Math.floor((today.getTime() - lastDate.getTime()) / 86400000)
   }
   ```

2. In `HabitRow.tsx`, when `streak === 0` and there are past completions, show "0 days (last: 3d ago)" instead of bare "0 days":
   ```tsx
   const gap = daysSinceLastCompletion(dates)
   const streakLabel = streak === 0 && gap !== null
     ? `${gap}d gap`
     : habit.frequency === 'weekly'
       ? `${streak} week${streak === 1 ? '' : 's'}`
       : `${streak} day${streak === 1 ? '' : 's'}`
   ```

3. Style the gap pill differently — same shape, amber/warning color instead of green.

**Effort:** 15 minutes
**Files changed:** `src/utils.ts`, `src/components/HabitRow.tsx`, `src/App.css`
**Risk:** Very low — only changes display when streak is already 0.

---

### PP5: Fix UTC Bug in Streak Calculation (Companion to B1)

**Problem:** B1 identifies the UTC bug in `todayISO()` at `utils.ts:9`. But `calculateStreak()` at `utils.ts:28` and `calculateWeeklyStreak()` at `utils.ts:53` use the exact same broken `toISOString().slice(0, 10)` pattern. If B1 is fixed alone (making `todayISO()` return local dates), streak calculation would compare local dates against UTC-generated cursor dates — **creating a new bug**.

This is not a duplicate of B1. B1 says "Replace `toISOString()` with local date formatting" for `todayISO()`. It does not mention the identical pattern at three other call sites in the same file. Fixing B1 without PP5 would actually be worse than leaving B1 unfixed.

**Verification:** Searched all review files for the specific lines `utils.ts:28`, `calculateStreak toISOString`, "streak UTC", "streak timezone". B1's scope is explicitly `src/utils.ts:9`. Zero mentions of the same bug at lines 28, 39, or 53.

**Solution:**

1. Extract a `toLocalDateStr` helper:
   ```typescript
   function toLocalDateStr(d: Date): string {
     return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
   }
   ```

2. Replace `toISOString().slice(0, 10)` at lines 9, 28, 53 (and in `getISOWeek` at line 39) with `toLocalDateStr()`.

3. This MUST ship atomically with B1. The fix is the same helper applied to 4 call sites instead of 1.

**Effort:** 15 minutes (included in B1's time — it's the same fix applied consistently)
**Files changed:** `src/utils.ts` only
**Risk:** Low, but **must be atomic with B1** or the fix introduces a new bug.

---

### PP6: Duplicate Habit ID Prevention

**Problem:** The client generates habit IDs (`useHabits.ts:43` calls `generateId()`) and the server trusts them verbatim (`server/app.js:79`: `req.body.id || crypto.randomUUID()`). The POST handler at line 87 does `data.habits = [habit, ...data.habits]` without checking for duplicates. A replayed request, two simultaneous tab creations, or a client bug could insert a duplicate ID, making the original habit unreachable (all `findIndex` lookups return the first match).

This is distinct from MM1 (toggle endpoint validation) and B2 (archive endpoint validation) — both are about existing endpoints accepting bad IDs. PP6 is about the creation endpoint accepting IDs that collide with existing ones.

**Verification:** Searched all review files for: duplicate id, id collision, overwrite, client id, creation validation, POST validation. Zero matches.

**Solution:**

1. In `server/app.js`, inside the POST handler's `withLock` block (line 87), add:
   ```javascript
   if (data.habits.some(h => h.id === habit.id)) {
     return res.status(409).json({ error: 'habit with this id already exists' })
   }
   ```

**Effort:** 5 minutes
**Files changed:** `server/app.js`
**Risk:** None — purely additive guard.

---

### PP7: Delete Archived Habits Directly

**Problem:** `App.tsx:81-102` renders archived habits with only an "Unarchive" button. Deleting an archived habit requires 4 steps: unarchive → find in active list → click Delete → confirm dialog. This should be 2 steps: click Delete → confirm.

The `handleDelete` function at `App.tsx:26-29` and the `remove` function in `useHabits.ts:109` both work on any habit ID regardless of archive state — no server changes needed.

**Verification:** Searched all review files for: delete archived, archived delete, remove archived. Zero matches.

**Solution:**

Add a Delete button in the archived list at `App.tsx:93`:
```tsx
<button type="button" className="ghost-button danger"
  onClick={() => handleDelete(h.id)}>
  Delete
</button>
```

**Effort:** 5 minutes
**Files changed:** `src/App.tsx` only
**Risk:** None — existing server endpoint handles it.

---

### PP8: Add Missing Server Dependencies to package.json

**Problem:** `server/app.js` requires `express` (line 1) and `cors` (line 2). `server/__tests__/api.test.js` uses `supertest` and `jest`. None of these appear in `package.json`. A fresh `git clone && npm install && npm run server` fails with `MODULE_NOT_FOUND`. There is also no `test` script in package.json despite the test suite existing at `server/__tests__/api.test.js`.

**Verification:** Searched all review files for: missing dependency, package.json dependency, express dependency, npm install fails, MODULE_NOT_FOUND. Zero matches.

**Solution:**

Add to package.json:
```json
"dependencies": {
  "cors": "^2.8.5",
  "express": "^4.21.0",
  ...existing...
},
"devDependencies": {
  ...existing...,
  "jest": "^30.0.0",
  "supertest": "^7.1.0"
},
"scripts": {
  ...existing...,
  "test": "jest server/__tests__/"
}
```

**Effort:** 5 minutes
**Files changed:** `package.json`
**Risk:** None — makes the project actually installable from a fresh clone.

---

## Updated Backlog

PP-series items slot into the existing build queue:

- **PP1 (midnight rollover)** → **Tier 1, position 5** (after stale tab detection KK1, which it complements). Effort: 15 min. Correctness issue — the app shows wrong data after midnight.

- **PP5 (UTC bug in streak calc)** → **Tier 1, position 2** (must ship atomically with B1). Effort: 0 min additional — it's B1 done correctly (fixing all 4 call sites instead of 1).

- **PP6 (duplicate ID prevention)** → **Tier 1, position 9** (after toggle habit validation MM1). Effort: 5 min. Safety guard on creation endpoint.

- **PP8 (missing server dependencies)** → **Tier 1, position 1** (before everything — the project doesn't install from a fresh clone). Effort: 5 min. This is not a feature; it's project hygiene.

- **PP2 (confirm-before-uncheck)** → **Tier 2, position 17** (after completion celebration NN2, before temporal momentum fade KK4). Effort: 25 min.

- **PP3 (empty-state suggestions)** → **Tier 2, position 19** (after search/filter II1, before manual habit reordering OO1). Effort: 20 min.

- **PP4 (zero-streak gap display)** → **Tier 2, position 16** (after completion rate metric LL4, before completion celebration NN2). Effort: 15 min.

- **PP7 (delete archived habits)** → **Tier 2, position 12** (before day-of-week columns LL1). Effort: 5 min. Trivial UX fix.

Updated totals:
- Tier 1: **~3.15 hours** (was 2.75, +25 min for PP1+PP6+PP8; PP5 is absorbed into B1)
- Tier 2: **~5.9 hours** (was 4.75, +1 hr 5 min for PP2+PP3+PP4+PP7)
- Tier 3: ~7 hours (unchanged)
- Tier 4: ~9 hours (unchanged)
- **Grand total: ~25.05 hours** (was 23.5)

---

## Documentation Sprawl — Recommendation

This repo now has **47 non-source planning documents** (46 prior + this one). The recommendation from the Dec 25 review to consolidate into `docs/reviews/` remains the right call and takes 2 minutes:

```bash
mkdir -p docs/reviews
git mv FEATURE_REVIEW_*.md FEATURES_*.md FEATURE_PLAN.md PLAN.md ROADMAP.md FEATURES_AND_BACKLOG.md docs/reviews/
echo "Historical feature review documents. See BACKLOG.md at repo root." > docs/reviews/README.md
```

BACKLOG.md stays at root as the single source of truth.

---

## Implementation Priority — Updated for PP-Series

The PP-series uncovered two items that must precede or accompany existing top priorities:

| Rank | ID | What | Minutes |
|------|-----|------|---------|
| 1 | PP8 | Add missing server deps to package.json + test script | 5 |
| 2 | B10 | Fix page title ("Vite + React + TS" → "Habit Garden") | 1 |
| 3 | B1+PP5 | Fix timezone bug in `todayISO()` AND streak calc (same fix, 4 call sites) | 15 |
| 4 | PP1 | Midnight rollover (move `today` to state + timer) | 15 |
| 5 | MM2 | Future date guard on toggle endpoint | 5 |
| 6 | MM1 | Toggle endpoint habit validation | 10 |
| 7 | PP6 | Duplicate habit ID prevention on creation endpoint | 5 |
| 8 | PP7 | Add Delete button to archived habits list | 5 |

These 8 total **~61 minutes** and fix every correctness, safety, and DX issue the first implementation session should address.

**Critical note on B1+PP5:** These MUST be done together. Fixing `todayISO()` alone while leaving `calculateStreak()` using `toISOString()` would create a new bug — streaks would compare local dates against UTC cursor dates. The fix is one shared helper applied to 4 call sites.

**After those 8:** NN1 (auto-color, 10 min), PP4 (zero-streak gap, 15 min), and PP3 (empty-state suggestions, 20 min) are all purely additive. That's **1 hour 46 minutes total** to fix every known bug and ship the highest-impact UX improvements.

---

## Stats

- **Total proposals to date:** 188 (180 prior + 8 new PP-series)
- **Proposals implemented:** 0
- **Backlog items:** 42 ordered + 5 parked
- **Estimated total backlog effort:** ~25.05 hours
- **Review files in repo:** 47 (46 prior + this one)
- **This review's focus:** 8 proposals across 4 categories: temporal correctness (PP1 midnight rollover, PP5 streak UTC fix), data safety (PP2 confirm-before-uncheck, PP6 duplicate ID prevention), UX gaps (PP3 empty-state suggestions, PP4 zero-streak display, PP7 delete archived habits), DX (PP8 missing server dependencies)
- **Key finding:** B1 (timezone bug) cannot be safely fixed without also fixing the same bug in `calculateStreak` and `calculateWeeklyStreak` — fixing one without the other creates a new bug (PP5)
- **Recommended next action:** Implement PP8 + B10 + B1/PP5 + PP1 + MM2 + MM1 + PP6 + PP7 (61 min). Then clean up docs (2 min).

---

*Review #50. 188 proposals. 0 implementations. 47 planning documents for a 1,358-line app. The project can't install from a fresh clone (PP8). The timezone fix everyone agrees on would create a new bug if applied as written (PP5). The backlog is comprehensive but the codebase hasn't changed in months. Every minute spent on review #51 is a minute not spent on the 61-minute implementation session that would fix every critical issue.*
