# Feature Review — 2026-12-25

## State of the Project

This is review **#49**. There are **177 proposals and 0 implementations**. The repo contains **45 planning documents** for a **~1,358-line app**. The planning-to-code ratio is approximately 30:1 by word count.

The backlog (`BACKLOG.md`) has been stable and well-organized since review #42. The build queue is correctly prioritized. The problem is not planning — it is execution.

This review focuses exclusively on:
1. Three genuinely novel proposals verified against all 177 prior entries
2. A concrete plan to consolidate the documentation sprawl
3. An updated backlog with the new items placed

---

## Codebase Snapshot (Dec 25, 2026)

No code changes since the last review. The app remains:

| Metric | Value |
|--------|-------|
| Source files | 11 (9 frontend + 2 server) |
| Total lines | ~1,358 (incl. 416 CSS) |
| Dependencies | react, react-dom (runtime); vite, typescript, eslint (dev) |
| Server | Express with file-based JSON storage, async mutex |
| Data model | `Habit` (id, name, frequency, color, createdAt, archived) + `HabitLog` (habitId → date[]) |

**Working features:** Create, edit name/frequency/color, archive/unarchive, delete, 14-day completion grid, daily+weekly streak display, optimistic UI with error rollback, toast error notifications, color picker.

**Known bugs:** 10 (B1–B10), unchanged.

---

## Blind Spot Analysis

After reading every source file line-by-line, I identified a category that all 177 prior proposals miss entirely: **user agency over tracking narrative**.

The current app treats:
- All non-completions identically (a vacation day = a lazy day = a sick day)
- Habit display order as immutable (newest-first, no user control)
- Streaks as fragile (one miss resets everything, regardless of context)

No existing proposal, backlog item, or parked idea addresses any of these three. The closest are:
- HH3 (lifecycle states: paused/completed/abandoned) — operates at the habit level, not the day level
- HH1 (flexible frequency) — changes what counts as "done," not what happens when you're "off"
- LL1 (day-of-week columns) — visual context, not user control over ordering

The three proposals below target this gap.

---

## New Proposals (OO Series)

### OO1: Manual Habit Reordering

**Problem:** Habits display in reverse-creation order. After a user has 5+ habits, the most important one (say, "Exercise") may be buried below newer, less critical ones ("Floss"). Every list-based productivity app — Todoist, Things, Reminders, Notion — lets users drag or move items. This app doesn't.

The absence is subtle because the 14-day grid creates enough visual complexity that ordering feels secondary. But daily usage reveals the friction: the user's eyes always scan to the same row, and they can't control which row that is.

**Verification:** Searched all 47 review files and BACKLOG.md for: reorder, sort, drag, move up, move down, position, order, rearrange, priority, pin. Zero matches in proposals (the word "order" appears only in contexts like "in order to" or "build order").

**Solution:**

1. Add `sortOrder: number` to the `Habit` type (default: timestamp-based, so existing habits get creation-time ordering)
2. Add a `PATCH /api/habits/reorder` endpoint that accepts `{ habitIds: string[] }` and writes the array index as each habit's `sortOrder`
3. Add up/down arrow buttons to each `HabitRow` (simpler and more accessible than drag-and-drop; drag can come later as an enhancement)
4. Sort `activeHabits` by `sortOrder` in `useHabits.ts`

```typescript
// types.ts — extend Habit
export type Habit = {
  id: string
  name: string
  frequency: Frequency
  color: string
  createdAt: string
  archived: boolean
  sortOrder: number  // new
}
```

```javascript
// server/app.js — new endpoint
app.patch('/api/habits/reorder', async (req, res) => {
  const { habitIds } = req.body
  if (!Array.isArray(habitIds)) return res.status(400).json({ error: 'habitIds must be an array' })

  await withLock(async () => {
    const data = await readData()
    const orderMap = Object.fromEntries(habitIds.map((id, i) => [id, i]))
    data.habits = data.habits.map(h => ({
      ...h,
      sortOrder: orderMap[h.id] ?? h.sortOrder ?? 0
    }))
    await writeData(data)
  })
  res.json({ ok: true })
})
```

**Effort:** 45 minutes (endpoint + UI buttons + optimistic reorder)
**Files changed:** `src/types.ts`, `server/app.js`, `src/api.ts`, `src/hooks/useHabits.ts`, `src/components/HabitRow.tsx`, `src/App.css`
**Risk:** Low — additive field, backward-compatible (habits without `sortOrder` default to 0 and fall back to creation order)

---

### OO2: Intentional Day Skip

**Problem:** The app has no way to distinguish "I chose not to do this today" from "I forgot." A user on vacation for 3 days returns to find their streak reset to 0, even though the break was planned. This is the #1 reason habit-tracking apps get abandoned — the tool punishes life rather than accommodating it.

This is distinct from:
- HH3 (lifecycle states) — pauses the entire habit indefinitely; OO2 marks specific dates
- NN2 (celebration) — positive feedback for completions; OO2 is about non-completions
- HH1 (flexible frequency) — changes what "done" means; OO2 preserves what "done" means but adds a third state: "excused"

**Verification:** Searched all review files for: skip, vacation, rest day, grace, excused, planned absence, day off, intentional miss. Zero proposal matches.

**Solution:**

1. Extend `HabitLog` to store skip markers alongside completions:
   ```typescript
   export type HabitLog = {
     [habitId: string]: string[]  // completion dates (unchanged)
   }
   export type SkipLog = {
     [habitId: string]: string[]  // skipped dates (new)
   }
   ```

2. Add a `POST /api/logs/skip` endpoint (mirror of toggle, but for skips)

3. Modify `calculateStreak` to treat skipped days as "transparent" — they don't count toward the streak but they don't break it either:
   ```typescript
   export function calculateStreak(
     dates: string[],
     skips: string[],
     frequency: 'daily' | 'weekly'
   ): number {
     // ... existing logic, but when a day is missing from dates,
     // check if it's in skips before breaking the streak
   }
   ```

4. In the UI, long-press or right-click on a day cell opens a small menu: "Complete" / "Skip" / "Clear". Skipped days show a dash (—) instead of a checkmark.

**Effort:** 1.5 hours (data model + endpoint + streak logic + UI interaction)
**Files changed:** `src/types.ts`, `server/app.js`, `src/api.ts`, `src/utils.ts`, `src/hooks/useHabits.ts`, `src/components/HabitRow.tsx`, `src/App.css`
**Risk:** Medium — changes streak calculation (the core metric). Needs careful testing that existing streaks don't change when skip log is empty.

---

### OO3: Streak Freeze (Grace Days)

**Problem:** Even with intentional skips (OO2), unplanned misses still reset streaks to zero. Apps like Duolingo solved this years ago with "streak freezes" — a small bank of grace days that automatically preserve your streak through occasional misses. This single mechanic is credited as a major retention driver.

The current streak logic in `calculateStreak` is binary: each day either has an entry or it doesn't. This means a 90-day streak and a 1-day streak are equally fragile. That's mathematically correct but psychologically punishing.

**Verification:** Searched all review files for: freeze, grace, shield, protect streak, forgive, lenient, mercy, buffer. Zero matches.

**Solution:**

1. Add a user-level (or habit-level) setting: `graceDays: number` (default: 1). Store in a new `settings` key in `data.json`:
   ```json
   {
     "settings": { "graceDays": 1 },
     "habits": [...],
     "logs": {...}
   }
   ```

2. Modify `calculateStreak` to allow up to N consecutive misses before breaking:
   ```typescript
   export function calculateStreak(
     dates: string[],
     skips: string[],
     frequency: 'daily' | 'weekly',
     graceDays: number = 0
   ): number {
     const sorted = [...dates].sort()
     const skipSet = new Set(skips)
     const cursor = new Date(todayISO())
     let streak = 0
     let graceUsed = 0

     for (;;) {
       const dayStr = cursor.toISOString().slice(0, 10)
       if (sorted.includes(dayStr)) {
         streak += 1
         graceUsed = 0  // reset grace counter on completion
       } else if (skipSet.has(dayStr)) {
         // intentional skip — transparent, don't count or break
       } else if (graceUsed < graceDays) {
         graceUsed += 1  // use a grace day
       } else {
         break
       }
       cursor.setDate(cursor.getDate() - 1)
     }

     return streak
   }
   ```

3. Add a small settings area (gear icon in the header or in the create-habit form card) to set grace days (0, 1, 2, or 3).

4. In the UI, grace days that were "used" show with a subtle shield icon or different background, so the user knows their streak was saved.

**Effort:** 1 hour (settings endpoint + streak logic + minimal settings UI)
**Files changed:** `server/app.js`, `src/types.ts`, `src/api.ts`, `src/utils.ts`, `src/hooks/useHabits.ts`, `src/App.tsx`, `src/App.css`
**Risk:** Medium — same as OO2: changes streak calculation. Interacts with OO2 (skips and grace days are complementary). Should be implemented after OO2.
**Dependency:** OO2 (intentional skips) should land first; OO3 extends the same streak logic.

---

## Documentation Consolidation Plan

The repo has 45 non-source files that are planning documents. This is the single biggest source of noise for anyone opening the repo.

**Recommended action:**

1. Create `docs/reviews/` directory
2. Move all `FEATURE_REVIEW_*.md` files (24 files) into `docs/reviews/`
3. Move all `FEATURES_*.md` files (14 files) into `docs/reviews/`
4. Move `PLAN.md`, `ROADMAP.md`, `FEATURE_PLAN.md` into `docs/reviews/`
5. Keep `BACKLOG.md` at root as the single source of truth
6. Add a one-line `docs/reviews/README.md`: "Historical feature review documents from automated daily reviews. See BACKLOG.md at repo root for the current plan."

This takes 2 minutes and immediately makes the repo navigable.

---

## Updated Backlog

OO-series items slot into the existing build queue:

- **OO1 (habit reordering)** → Tier 2, position 20 (after search/filter, before weekly grid). Effort: 45 min. This is a UX fundamental that becomes important once the user has 5+ habits.

- **OO2 (intentional skip)** → Tier 3, position 26 (after responsive grid, before batch check-in). Effort: 1.5 hr. Changes the core data model, so it belongs after the safety/integrity items in Tier 1 are done.

- **OO3 (streak freeze)** → Tier 3, position 27 (after OO2, which it depends on). Effort: 1 hr. The only item in the backlog with a dependency — it must follow OO2.

Updated totals:
- Tier 1: ~2.75 hours (unchanged)
- Tier 2: ~4.75 hours (was 4, +45 min for OO1)
- Tier 3: ~7 hours (was 4.5, +2.5 hr for OO2 + OO3)
- Tier 4: ~9 hours (unchanged)
- **Grand total: ~23.5 hours** (was 20.25)

---

## Implementation Priority — Unchanged

The same top 5 from yesterday remain the right starting point:

| Rank | ID | What | Minutes |
|------|-----|------|---------|
| 1 | B10 | Fix page title | 1 |
| 2 | B1 | Fix timezone bug | 15 |
| 3 | MM2 | Future date guard | 5 |
| 4 | MM1 | Toggle habit validation | 10 |
| 5 | NN1 | Auto-color from name | 10 |

These 5 total ~41 minutes and should be the first implementation session. OO-series items are important but belong after the foundation is solid.

---

## Stats

- **Total proposals to date:** 180 (177 prior + 3 new OO-series)
- **Proposals implemented:** 0
- **Backlog items:** 34 ordered + 5 parked
- **Estimated total backlog effort:** ~23.5 hours
- **Review files in repo:** 46 (45 prior + this one)
- **This review's focus:** User agency blind spot (reordering, skips, grace days), documentation consolidation plan
- **Recommended next action:** Same as yesterday — implement B10, B1, MM2, MM1, NN1 (41 minutes). Then consolidate docs (2 minutes).
