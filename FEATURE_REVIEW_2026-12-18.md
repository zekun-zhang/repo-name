# Feature Review — 2026-12-18

## Reality Check

This is planning document **#42**. The project has **148+ unimplemented proposals** across 31 feature series. The app remains exactly what it was at first commit: a 14-day grid with streaks, archive, and color. Yesterday's review (GG-series) already said "stop planning, start building." This review exists because a scheduled task fired, not because more planning was needed.

**What this review does differently:** Instead of proposing more UI features, it identifies **3 structural limitations in the data model** that constrain every future feature. These aren't "nice to haves" — they're the reason the app can't grow beyond a toy. It then gives a single, ordered build queue with no tiers, no categories, no ambiguity.

---

## Structural Gap Analysis

The current data model (`src/types.ts`):

```typescript
type Habit = { id, name, frequency: 'daily' | 'weekly', color, createdAt, archived }
type HabitLog = { [habitId: string]: string[] }  // array of date strings
```

Three constraints in this model block nearly every interesting feature:

| Constraint | What it blocks |
|-----------|---------------|
| **Binary frequency** (`daily` or `weekly`) | "Exercise 4x/week", "Call mom 2x/month", rest days, flexible targets |
| **Binary completion** (date present or absent in array) | Quality tracking, partial credit, effort levels, "did it but poorly" |
| **Completion = bare date string** | Notes, context, time-of-day, session duration — any metadata about *how* a habit was done |

Every analytics, gamification, or behavioral feature proposed in 31 prior series eventually needs richer data than "did it / didn't" on a "daily / weekly" schedule. Fixing the model first means future features have something real to compute over.

---

## New Feature Proposals: HH Series

### HH1: Flexible Frequency Targets

**What:** Replace the binary `'daily' | 'weekly'` frequency with a target object: `{ period: 'day' | 'week' | 'month', target: number }`. Examples: "Exercise 4x/week", "Meditate daily" (7x/week), "Call parents 2x/month".

**Why this is structural, not cosmetic:** The current model forces every habit into one of two buckets. Real human habits don't work this way. "Exercise" isn't daily — trying to make it daily sets users up for false streak-breaks. "Weekly" means "at least 1x/week" which is too loose for most goals. The mismatch between the model and reality causes users to either over-commit (daily) or under-commit (weekly), both of which kill motivation.

**What it unblocks:**
- Accurate streak calculation ("hit your target 4 of last 5 weeks" vs binary "did/didn't")
- Rest days become intentional, not failures
- Monthly habits (budgeting, deep cleaning, doctor visits)
- The streak pill becomes "4/4 this week" instead of just "3 days" — far more meaningful

**Data model change:**
```typescript
type Frequency =
  | { period: 'day'; target: 1 }           // daily (backward compat)
  | { period: 'week'; target: number }      // e.g. 4x/week
  | { period: 'month'; target: number }     // e.g. 2x/month
```

**Migration:** Existing habits with `frequency: 'daily'` become `{ period: 'day', target: 1 }`. `'weekly'` becomes `{ period: 'week', target: 1 }`. A migration script runs once on server startup if it detects the old format.

**UI change:** The frequency `<select>` becomes two fields: a period dropdown and a target number input. The streak pill shows progress against the target: "3/4 this week" with a progress ring.

**Breaking changes:** `calculateStreak` in `utils.ts` needs a full rewrite. The `Frequency` type export changes shape. The server validation in `validateHabit` needs updating.

**Effort:** Medium. ~60 lines model/migration, ~40 lines streak logic, ~30 lines UI, ~20 lines server validation.

---

### HH2: Completion Metadata — From Checkbox to Logbook

**What:** Change the log data structure from an array of date strings to an array of completion objects:

```typescript
type CompletionEntry = {
  date: string            // YYYY-MM-DD
  note?: string           // optional, max 140 chars
  quality?: 1 | 2 | 3    // 1=minimal, 2=solid, 3=exceeded
}

type HabitLog = { [habitId: string]: CompletionEntry[] }
```

**Why this matters:** A habit tracker that only records "did it" discards 90% of the information. "Exercised" doesn't distinguish a 5-minute walk from a 2-hour run. Over months, the flat grid of checkmarks tells you nothing about your *relationship* with the habit — whether it's getting easier, harder, more enjoyable, or more forced.

**Why no prior proposal covers this:** Prior proposals add analytics *on top of* binary data (heatmaps, scores, sparklines, velocity arrows). They compute over the same thin signal. This proposal enriches the signal itself. A heatmap over quality-annotated data is 10x more useful than a heatmap over checkboxes.

**Interaction design:**
- **Tap once** on a day cell: marks it complete (quality=2, no note). Identical to current behavior.
- **Tap a completed cell**: opens a small popover with a 3-level quality selector (three dots of increasing size) and an optional note field. Changes are saved on blur.
- **Visual encoding**: the day cell's fill opacity or gradient intensity reflects quality. Level 1 = 40% opacity, Level 2 = 70%, Level 3 = 100% with a subtle glow. Users see their effort variation at a glance without needing a chart.

**Migration:** Existing log arrays `["2026-12-01", "2026-12-03"]` become `[{date: "2026-12-01", quality: 2}, {date: "2026-12-03", quality: 2}]`. Run once on startup.

**Backend change:** The toggle endpoint becomes smarter — toggling an empty cell creates a default entry, toggling a completed cell removes it, and a new `PATCH /api/logs/:habitId/:date` updates quality/note on an existing entry.

**Effort:** Medium-Large. ~50 lines migration, ~40 lines API, ~80 lines popover UI, ~30 lines visual encoding CSS.

---

### HH3: Habit Lifecycle States

**What:** Replace the boolean `archived` field with an explicit lifecycle state:

```typescript
type HabitState = 'active' | 'paused' | 'completed' | 'abandoned'
```

- **Active**: normal tracking.
- **Paused**: temporarily suspended (vacation, illness, focus shift). Not counted toward streaks during the pause. Visually dimmed but stays in the main list.
- **Completed**: the habit achieved its goal ("Take antibiotic for 14 days", "Read 'War and Peace'"). Moves to a "Completed" section with the final streak/stats preserved as a trophy.
- **Abandoned**: the user gave up. Moved to archive. Honest labeling, not hidden.

**Why the current model is wrong:** `archived: boolean` conflates four different states. A user who finishes a 30-day challenge and a user who quits after 3 days both end up in the same "Archived" bucket. The app can't distinguish success from failure, intention from abandonment. This makes the archive meaningless and robs users of the satisfaction of completing a time-bound habit.

**What it enables:**
- Optional end-date per habit (sunset date). When reached, the app prompts: "You've hit your target! Mark as completed?"
- "Paused" habits don't silently break streaks during vacation — the user explicitly pauses, the gap is excluded from streak math
- A "Completed" section becomes a trophy case of finished habits, which is far more motivating than an archive of mixed successes and failures
- Prior proposal EE4 ("Retirement ceremony") becomes trivial to implement once lifecycle states exist

**Data model change:**
```typescript
type Habit = {
  id: string
  name: string
  frequency: Frequency
  color: string
  createdAt: string
  state: HabitState           // replaces `archived: boolean`
  targetEndDate?: string      // optional YYYY-MM-DD
  stateChangedAt?: string     // when state last changed
}
```

**Migration:** `archived: true` becomes `state: 'abandoned'` (conservative — user can reclassify). `archived: false` becomes `state: 'active'`.

**Backend change:** Replace `/archive` and `/unarchive` endpoints with a single `PATCH /api/habits/:id/state` that accepts the new state. Add validation for valid transitions (e.g., can't go from `completed` to `active` without going through `paused` or reopening).

**Effort:** Medium. ~40 lines model/migration, ~30 lines API, ~60 lines UI (state badges, completed section, pause button).

---

## What NOT to Propose

This review intentionally does not propose:

- **UI-only features** (themes, animations, drag-and-drop) — the model needs fixing first
- **Analytics/visualization** (heatmaps, charts, scores) — these become 10x more useful after HH2 adds quality data
- **Social/sharing features** — single-user app, solve that problem when you have users
- **PWA/offline** (GG5) — important but doesn't change what the app *is*, just where it runs
- **More behavioral psychology features** — 31 series have proposed enough

---

## Consolidated Build Queue

One list. No tiers. No "nice to have." Do them in this order or don't do them.

| # | Item | Type | Effort | Depends on |
|---|------|------|--------|-----------|
| 1 | **Fix timezone bug** (B1 from GG review) | Bug | 15 min | — |
| 2 | **Add aria-labels to day cells** (B3) | Bug | 15 min | — |
| 3 | **Export/Import data** (GG2) | Feature | 2 hr | — |
| 4 | **HH1: Flexible frequency targets** | Model | 3 hr | — |
| 5 | **HH3: Habit lifecycle states** | Model | 2 hr | — |
| 6 | **HH2: Completion metadata** | Model | 4 hr | — |
| 7 | **Ghost Mode** (GG1) | Feature | 1 hr | — |
| 8 | **Keyboard navigation** (GG3) | Feature | 3 hr | — |

**Total estimated effort: ~15 hours of implementation.**

Items 1-3 are defensive (fix bugs, protect data). Items 4-6 are structural (upgrade the model). Items 7-8 are experiential (make daily use better). This order means each layer builds on a solid foundation beneath it.

**Everything else from the 148 proposals** can be evaluated after items 1-6 ship, because the richer data model will change which features are worth building.

---

## Existing Code Issues Carried Forward

From the GG review (Dec 17), still unfixed:

| # | Issue | Severity |
|---|-------|----------|
| B1 | `todayISO()` uses UTC, not local time — midnight completions land on wrong day | **High** |
| B2 | Archive/unarchive endpoints accept nonexistent IDs silently | Low |
| B3 | Day cells lack `aria-label` for screen readers | Medium |
| B4 | No disabled states during API calls — double-click fires duplicates | Medium |
| B5 | Unused `src/assets/hero.png` | Low |
| B6 | Coverage output directories committed to repo | Low |

---

## Decision for the Next Session

The scheduled task that generated this review should be **reconfigured to implement, not plan**. Suggested replacement prompt:

> "Fix the timezone bug in src/utils.ts (todayISO uses UTC instead of local time), add aria-labels to day cells in HabitRow.tsx, and add export/import endpoints to the server. Run the test suite after each change."

That prompt would ship items 1-3 from the build queue in a single session, which is more progress than 42 planning documents have achieved.

---

*Generated by scheduled task "daily feature review", 2026-12-18 18:08 UTC.*
*Review #42. Proposals to date: 151 (148 prior + 3 new). Implemented: 0.*
