# Feature Review — 2026-12-21

## Code Audit Summary

This review is based on reading all 13 source files (~780 LOC) and cross-referencing against the full 159 prior proposals across 44 planning documents. The focus is on **code-level observations** that reveal real usability bugs and underexplored opportunities no prior review has formally proposed.

### Key observations from this audit

1. **`todayISO()` is called once on mount** (`App.tsx:23`) and never re-evaluated. If the user leaves a tab open past midnight, the "today" column, today-pill, and all toggles operate on the wrong date until a full page reload.
2. **Habit color is decorative only** — the user picks a hex color (`HabitForm.tsx`, `HabitRow.tsx:90`) but it appears solely as a 9px bar next to the name (`.habit-color` at `App.css:226–229`). The checked cells all use a hardcoded `linear-gradient(130deg, #4f46e5, #22c55e)` (`App.css:273`), making every habit visually identical in the grid.
3. **Optimistic rollback captures stale snapshots** — `useHabits.ts` captures `prevLogs` at call time (line 75). If two rapid toggles fire for the same habit and both fail, the second rollback restores state from before the first toggle, potentially clobbering a successful first toggle. This is a data-loss race condition.
4. **All checked cells look identical regardless of age** — a completion from 13 days ago has the same visual weight as today's. The grid communicates nothing about temporal momentum or recency.
5. **Empty state offers zero guidance** — `HabitTable.tsx` renders a single line "No habits yet." with no onboarding, no suggestions, no explanation of how the grid works. First-time users face a blank grid with no context.

---

## New Proposals (KK Series)

### KK1: Stale Tab Detection & Date Auto-Refresh
**Problem:** `todayISO()` is evaluated once at mount (`App.tsx:23`). The returned value flows into `past14Days`, the today-pill, and `HabitRow`'s today highlight. If the user opens the app at 11:50pm and checks a habit at 12:01am, the toggle writes to yesterday's date. The today column border highlights the wrong day. The 14-day window is off by one. None of this corrects until a full page reload.

**Solution:** Add a `visibilitychange` event listener in `App.tsx` (or a custom `useToday` hook) that re-evaluates `todayISO()` when the tab regains focus. If the date has changed, update `today` and `past14Days` state, and re-fetch from the server to pick up any changes made on other devices or via the overnight boundary. This also sets the foundation for any future multi-device scenario.

**Why this is new:** No prior proposal addresses the stale-tab problem. The timezone bug (B1) addresses UTC-vs-local but not the separate issue of a frozen date reference. This is a distinct usability bug.

**Effort:** 20 minutes  
**Files changed:** `src/App.tsx`, new `src/hooks/useToday.ts`  
**Risk:** Low — additive change, no data model impact

---

### KK2: Habit-Colored Completion Cells
**Problem:** The user picks a color for each habit, but it appears only as a 9px bar next to the name. Every checked cell in the grid uses the same indigo→green gradient (`App.css:273`), making all habits visually identical when scanning the grid. The color picker feels pointless — why pick a color if you can't see it?

**Solution:** Apply the habit's color to its checked cells. Generate a CSS custom property per row (e.g., `--habit-hue`) derived from the habit's hex color and use it in the `.day-cell-checked` background. The gradient can shift from the habit color to a lighter tint, preserving the existing glow effect while making each habit's row visually distinct. Keep the fixed gradient as a fallback for accessibility (the checkmark still appears).

**Why this is new:** The "habit color in grid" gap was identified in the recent reviews summary as underexplored (item #9), but no prior proposal formally proposed a solution with implementation details. This is the first to specify the CSS custom property approach and address the disconnect between the color picker UI and its actual visual impact.

**Effort:** 25 minutes  
**Files changed:** `src/components/HabitRow.tsx`, `src/App.css`  
**Risk:** Low — visual change only, existing contrast remains via checkmark

---

### KK3: Safe Optimistic Rollback (Race Condition Fix)
**Problem:** In `useHabits.ts`, each mutation captures the entire state before the operation (e.g., `const prevLogs = logs` at line 75). If the user rapidly toggles Monday and Tuesday for the same habit, two API calls fire. If the second fails, its `.catch()` restores `prevLogs` — which is the state from *before the first toggle*, not after it. If the first toggle succeeded on the server, the UI now shows it as untoggled. The user's successful completion vanishes.

**Solution:** Replace snapshot-based rollback with functional undo. Instead of capturing the whole state object, the `.catch()` handler should apply the inverse operation:
```ts
api.toggleLog(habitId, date).catch(() => {
  setLogs(prev => {
    const existing = prev[habitId] ?? []
    const rolledBack = toggleDateInList(existing, date) // re-toggle undoes
    return { ...prev, [habitId]: rolledBack }
  })
  showToast('Failed to update. Please try again.')
})
```
This ensures each rollback undoes only its own toggle, regardless of what other concurrent operations have done.

**Why this is new:** No prior proposal has identified this race condition. The error handling proposals (B4, various) focus on button disabled states to prevent double-clicks, not on the rollback logic itself. This is a genuine data-integrity bug in the existing optimistic UI pattern.

**Effort:** 15 minutes  
**Files changed:** `src/hooks/useHabits.ts`  
**Risk:** Low — same `toggleDateInList` utility already exists, just used in the catch path

---

### KK4: Temporal Momentum Fade on Completion Cells
**Problem:** Every checked cell looks identical — a completion from 13 days ago has the exact same glow, gradient, and shadow as today's (`App.css:273–276`). The grid is a flat field of identical green squares. It communicates binary state (done/not done) but nothing about whether momentum is building or fading. A user who completed everything two weeks ago but nothing recently sees the same visual density as someone on a hot streak.

**Solution:** Pass a `daysAgo` value (0–13) to each day cell and apply decreasing opacity on the glow/shadow. Today's completion: full brightness. 7 days ago: ~75%. 14 days ago: ~50%. The gradient and checkmark remain unchanged for accessibility — only the `box-shadow` intensity and a subtle opacity shift on the background gradient change. This creates a visual "wave" that makes active streaks look vibrant and stale completions recede.

**Why this is new:** This is distinct from the heatmap proposals (5 prior: calendar-view based, showing density across months). This modifies the *existing* 14-day grid with no new view, no new component, and no new data. It's a pure CSS enhancement on the current cells. No prior proposal has addressed temporal weighting within the grid.

**Effort:** 20 minutes  
**Files changed:** `src/components/HabitRow.tsx`, `src/App.css`  
**Risk:** Low — visual-only, the checkmark and color remain legible at 50% shadow

---

### KK5: Progressive Inline Onboarding
**Problem:** A new user sees: header, empty form, "No habits yet. Add your first one above!" — and nothing else. They don't know what a habit should be (a verb? a goal? a checklist item?), how the grid works, what streaks mean, or what frequency to pick. The empty state is a dead end that relies on the user already understanding the app's mental model.

**Solution:** Replace the empty state with a three-step inline onboarding flow (not a modal, not a tutorial page):
1. **Suggestion chips** in the empty state: "Try one: 🏃 Exercise · 📖 Read 10 min · 💧 Drink water · 🧘 Meditate" — clicking one pre-fills the form. A "Create your own" link focuses the name input.
2. **After first habit created:** A brief annotation appears below the grid: "← These columns show your last 14 days. Tap a cell to mark it done." Auto-dismisses after 8 seconds or on first toggle.
3. **After first streak of 2+:** A one-time note near the streak pill: "You're building a streak! This counts consecutive days you've completed this habit." Stored in localStorage so it only shows once.

**Why this is new:** Onboarding was identified as an underexplored gap (item #4 in the recent reviews) but never formally proposed. No prior proposal specifies a progressive inline approach — the closest were "template packs" (7 proposals) which are about preset habit libraries, not guided first-use. This targets the first 60 seconds of a new user's experience with zero new data model changes.

**Effort:** 1 hour  
**Files changed:** `src/components/HabitTable.tsx`, `src/App.css`, minor touch to `src/components/HabitForm.tsx`  
**Risk:** Low — localStorage flag, inline elements, no data model changes

---

## Updated Backlog

Ordered by impact-to-effort ratio, with KK proposals integrated. Time estimates are cumulative.

### Tier 1 — Critical fixes & safety (1.5 hours)
| # | ID | Feature | Est. | Rationale |
|---|-----|---------|------|-----------|
| 1 | B1 | Fix timezone bug (UTC→local) | 15 min | Data corruption — completions on wrong day |
| 2 | KK3 | Safe optimistic rollback | 15 min | Data-loss race condition in existing UI |
| 3 | JJ4 | Write-ahead backup + atomic writes | 15 min | Data loss prevention on crash |
| 4 | KK1 | Stale tab detection & date refresh | 20 min | Wrong-day toggles after midnight |
| 5 | B3 | Add aria-labels to day cells | 15 min | Accessibility baseline |

### Tier 2 — High-impact quick wins (2.5 hours)
| # | ID | Feature | Est. | Rationale |
|---|-----|---------|------|-----------|
| 6 | KK2 | Habit-colored completion cells | 25 min | Makes color picker meaningful, scannable grid |
| 7 | KK4 | Temporal momentum fade | 20 min | Grid communicates recency, not just binary |
| 8 | JJ2 | Habit age awareness | 20 min | Stop showing misleading blank cells pre-creation |
| 9 | II1 | Search & filter bar | 20 min | Essential at 10+ habits |
| 10 | JJ1 | Date range navigator | 30 min | Access to history beyond 14 days |
| 11 | JJ3 | Streak personal best | 45 min | Motivation — "you've done better before" |

### Tier 3 — Meaningful features (4.5 hours)
| # | ID | Feature | Est. | Rationale |
|---|-----|---------|------|-----------|
| 12 | KK5 | Progressive inline onboarding | 1 hr | First-use experience matters most for retention |
| 13 | JJ5 | Responsive grid (7-day mobile) | 30 min | App is unusable on phones currently |
| 14 | II4 | Batch check-in | 1 hr | Power-user daily workflow |
| 15 | GG2 | Export/Import data | 2 hr | Data ownership and backup |

### Tier 4 — Model upgrades (9 hours, defer until Tiers 1–3 complete)
| # | ID | Feature | Est. | Rationale |
|---|-----|---------|------|-----------|
| 16 | HH1 | Flexible frequency targets | 3 hr | "3x/week" is a real need |
| 17 | HH3 | Habit lifecycle states | 2 hr | Paused/completed replaces binary archived |
| 18 | HH2 | Completion metadata (quality + notes) | 4 hr | Track how, not just whether |

### Parked (good ideas, not yet prioritized)
- BB5: Light/dark theme toggle (1.5 hr)
- GG3: Keyboard navigation (3 hr)
- II2: Habit difficulty rating (45 min)
- II3: Completion audio feedback (30 min)
- FF1: Manual habit ordering (1.5 hr)

### Dropped from prior reviews (redundant, overly complex, or repeatedly re-proposed without differentiation)
All prior dropped items remain dropped. See FEATURE_REVIEW_2026-12-20.md for the full dropped list.

---

## Stats
- **Total proposals to date:** 164 (159 prior + 5 new KK-series)
- **Proposals implemented:** 0
- **Backlog items:** 18 ordered + 5 parked
- **Estimated total backlog effort:** ~18 hours
- **This review's focus:** Code-level bugs and visual gaps visible only by reading source
