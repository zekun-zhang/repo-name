# Feature Review — 2026-12-19

## Status: Planning Document #43 — 154 Proposals, 0 Implemented

This review exists because a scheduled task fired. The last 42 reviews collectively proposed 151 features; none shipped. Five bug fixes shipped (commit cced449). The BACKLOG.md hasn't been updated since October 9 and still lists "edit habit" and "unarchive" as TODO despite both being implemented months ago.

This review does three things the prior 42 did not:
1. Proposes features from **genuinely untouched blind spots** — areas no prior proposal has ever addressed
2. **Replaces** the stale BACKLOG.md with a current, honest, single-source-of-truth document
3. Keeps proposals small enough to implement in a single session

---

## Blind Spot Analysis

After cataloging all 151 proposals, 15 genuine blind spots were identified — entire categories of functionality that no proposal has ever touched. The most heavily-proposed concepts (streak forgiveness: 8 times, templates: 7 times, today view: 6 times) are excluded. These proposals target gaps, not echoes.

---

## New Feature Proposals: II Series — Untouched Territory

### II1: Instant Search & Filter

**Blind spot addressed:** #15 — No proposal has ever added search or filter.

**Problem:** With 10+ habits, the flat list becomes hard to scan. The only "organization" is active vs. archived. Users can't find a specific habit without visually scanning every row.

**What:** A filter input field above the habit table. As the user types, habits whose name doesn't match are hidden. Instant, client-side, no debounce needed.

**Implementation:**
- Add `filterText` state to `useHabits` (or a local state in `HabitTable`)
- Filter `activeHabits` through `name.toLowerCase().includes(filterText.toLowerCase())`
- A single `<input>` with a search icon, rendered above the `<table>` in `HabitTable.tsx`
- Clear button (×) when filter is non-empty
- Show "No habits match" empty state when filter yields 0 results
- Also filters archived habits section

**What it does NOT do:** No fuzzy matching, no saved filters, no categories. Just a text box that hides non-matching rows.

**Lines of code:** ~25 (15 component, 10 filter logic).
**Effort:** 20 minutes.

---

### II2: Habit Difficulty Rating

**Blind spot addressed:** #11 — No proposal has ever let users rate how hard a habit is upfront.

**Problem:** "Meditate 5 minutes" and "Run a marathon training plan" look identical in the grid. The user has no way to signal effort level to themselves. When reviewing their day, they can't tell if they did three easy things or three hard things.

**What:** An optional `difficulty` field on habits: `'easy' | 'moderate' | 'hard'`. Displayed as a small colored dot or icon next to the habit name. Defaults to `'moderate'` if not set.

**Data model change:**
```typescript
type Difficulty = 'easy' | 'moderate' | 'hard'

type Habit = {
  id: string
  name: string
  frequency: Frequency
  color: string
  createdAt: string
  archived: boolean
  difficulty?: Difficulty  // new, optional for backward compat
}
```

**UI:**
- Three-button toggle in `HabitForm` (🟢 Easy / 🟡 Moderate / 🔴 Hard)
- Small indicator dot after the habit name in `HabitRow` (green/yellow/red, 6px circle)
- Editable in the edit popover alongside name/frequency/color

**Server:** Add `difficulty` to `validateHabit` as optional, one of the three values. No migration needed — missing field means `'moderate'`.

**Future value:** Once difficulty exists in the data, features like "daily effort score", "don't stack hard habits", and "difficulty-weighted streaks" become trivially computable. This is a cheap data-model investment.

**Lines of code:** ~40 (10 types, 15 form, 10 row display, 5 validation).
**Effort:** 45 minutes.

---

### II3: Completion Audio Feedback

**Blind spot addressed:** #12 — No proposal has ever used sound or haptic feedback.

**Problem:** Toggling a habit complete has no sensory reward. The cell changes color silently. Habit science emphasizes that immediate, satisfying feedback ("the click") strengthens habit loops. The current toggle is visually subtle — the color fill on a small cell is easy to miss.

**What:** A short, satisfying audio click when marking a habit complete. No sound on un-marking (toggling off). Uses the Web Audio API — no audio files needed.

**Implementation:**
```typescript
function playCompletionClick() {
  const ctx = new AudioContext()
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.frequency.value = 880  // A5 note
  gain.gain.value = 0.1
  osc.start()
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08)
  osc.stop(ctx.currentTime + 0.08)
}
```

- Called in the `toggle` function in `useHabits.ts`, only when the date is being added (not removed)
- Respects user preference: a `localStorage` flag `habitGarden:soundEnabled` (default true)
- A small speaker icon toggle in the header to mute/unmute

**Why Web Audio API:** Zero network requests, no audio files to load, works offline, <10 lines of code, sub-millisecond latency.

**Lines of code:** ~30 (10 audio util, 10 integration, 10 mute toggle UI).
**Effort:** 30 minutes.

---

### II4: Batch "Check In" for Today

**Blind spot addressed:** #14 — Only P1 (batch check-in) has ever touched batch operations, and it was never elaborated or implemented.

**Problem:** A user with 8 daily habits must tap 8 individual cells to log their day. Each tap is a separate API call. For users who do most habits together (morning routine, evening routine), this is tedious.

**What:** A "Check all for today" button at the top of the habit table that marks all active, incomplete-for-today daily habits as complete in one action. For weekly habits, it marks today as complete if the weekly target hasn't been met.

**Implementation:**
- A single button: "✓ Complete remaining (N)" where N is the count of unchecked daily habits for today
- On click, fires `toggle(habitId, today)` for each unchecked habit
- Wraps the calls in `Promise.all` for a single optimistic UI update
- Button is disabled (hidden) when all habits are already checked for today
- Server: a new batch endpoint `POST /api/logs/batch-toggle` accepting `{ habitIds: string[], date: string }` to avoid N separate API calls

**Server endpoint:**
```javascript
app.post('/api/logs/batch-toggle', async (req, res) => {
  const { habitIds, date } = req.body
  // validate date format, validate all habitIds exist
  // for each habitId: add date if not present (never remove in batch)
  // single file write
})
```

**Lines of code:** ~60 (20 endpoint, 15 hook method, 25 button UI).
**Effort:** 1 hour.

---

## What These Four Proposals Share

| Property | II1 | II2 | II3 | II4 |
|----------|-----|-----|-----|-----|
| Genuinely novel (never proposed) | ✓ | ✓ | ✓ | ✓ |
| Under 1 hour to implement | ✓ | ✓ | ✓ | ✓ |
| No data migration required | ✓ | ✓ | ✓ | ✓ |
| Improves daily use experience | ✓ | ✓ | ✓ | ✓ |
| Requires model change | — | additive | — | — |

Total effort for all four: ~2.5 hours.

---

## Consolidated Build Queue (Replacing BACKLOG.md)

This replaces the stale BACKLOG.md. Items 1-2 are known bugs. Items 3-6 are from this review. Items 7-14 are the best of 151 prior proposals, deduplicated and prioritized. Everything else is parked.

| # | Item | Source | Effort | Status |
|---|------|--------|--------|--------|
| 1 | Fix timezone bug — `todayISO()` uses UTC not local | Bug B1 | 15 min | **Not started** |
| 2 | Add aria-labels to day cells | Bug B3 | 15 min | **Not started** |
| 3 | II1: Search & filter bar | This review | 20 min | **Not started** |
| 4 | II3: Completion audio feedback | This review | 30 min | **Not started** |
| 5 | II4: Batch "check in" for today | This review | 1 hr | **Not started** |
| 6 | II2: Habit difficulty rating | This review | 45 min | **Not started** |
| 7 | Export/Import data (JSON download + upload restore) | GG2 | 2 hr | **Not started** |
| 8 | HH1: Flexible frequency targets | HH series | 3 hr | **Not started** |
| 9 | HH3: Habit lifecycle states | HH series | 2 hr | **Not started** |
| 10 | HH2: Completion metadata (quality + notes) | HH series | 4 hr | **Not started** |
| 11 | Manual habit ordering (drag or up/down arrows) | FF1 | 1.5 hr | **Not started** |
| 12 | Keyboard navigation (tab through cells, enter to toggle) | GG3 | 3 hr | **Not started** |
| 13 | Ghost Mode (overlay 28-day-ago completions) | GG1 | 1 hr | **Not started** |
| 14 | Light/dark theme toggle | BB5 | 1.5 hr | **Not started** |

**Total: ~21 hours.** Items 1-6 total 3 hours and would transform daily usability.

### Parked (revisit after items 1-14 ship)

These are the best of the remaining proposals, consolidated from 151 entries. Each is listed once regardless of how many times it was proposed:

- Streak forgiveness / rest days (Y1, CC2, V3, R1, N2, N5, K5, H4)
- Undo toast for reversible actions (FF2, V1, S3)
- Templates / starter packs (G5, L1, M1, Q1, W4)
- Today-focused quick check-in view (I3, D3, Y3, R2)
- Anti-habits / avoidance tracking (EE2, G3, AA1)
- Completion notes / micro-journaling (BB2, N4, U4) — subsumed by HH2
- Heatmap / calendar view (D1, N3, T2, X1)
- Habit categories / tags (A2, G4)
- PWA / offline support (GG5)
- Habit stacking / chains (CC1, Y2, N1)

### Dropped (not worth implementing)

Proposals that are over-engineered for a ~780-line app, duplicate something in the queue, or solve problems that don't exist at current scale:

- Habit Momentum Map (DD1) — spatial 2D layout for <20 habits is overkill
- Habit DNA (K3) — visualization without data model richness
- Habit Conversation (J4) — chat interface for a habit tracker
- Habit Discovery/Suggestion Engine — needs a user base that doesn't exist
- Multi-user/shared accountability — fundamentally different app
- All proposals requiring AI/NLP — scope creep for a flat-file JSON app
- Life Balance Radar, Weekly Compass, Effort Autopilot — analytics over binary data

---

## Known Bugs (Carried Forward)

| # | Bug | Severity | First Identified |
|---|-----|----------|-----------------|
| B1 | `todayISO()` uses `toISOString()` (UTC), not local time | **High** | GG review, Dec 17 |
| B2 | Archive/unarchive accept nonexistent habit IDs, return 200 | Low | GG review, Dec 17 |
| B3 | Day cells have no `aria-label` — screen readers see empty buttons | Medium | GG review, Dec 17 |
| B4 | No disabled states during API calls — double-click fires duplicates | Medium | GG review, Dec 17 |
| B5 | Unused `src/assets/hero.png` committed | Low | GG review, Dec 17 |
| B6 | Coverage output directories committed to repo | Low | GG review, Dec 17 |

---

## Honest Assessment

This project has produced 760 lines of working code and ~350,000 characters of planning documents. The ratio is roughly 460 characters of planning per line of code. The planning is thorough, well-reasoned, and completely disconnected from implementation.

The II-series proposals above are designed to be implementable in a single coding session. If the next scheduled task run implements items 1-6 from the build queue instead of producing review #44, the app will have search, audio feedback, batch check-in, difficulty ratings, and two fewer bugs — all in roughly 3 hours.

The BACKLOG.md has been replaced with the queue above. It reflects what's actually implemented, what the known bugs are, and what order to build in.

---

*Generated by scheduled task "daily feature review", 2026-12-19 18:08 UTC.*
*Review #43. Proposals to date: 154 (151 prior + II1-II4). Implemented: 0.*
