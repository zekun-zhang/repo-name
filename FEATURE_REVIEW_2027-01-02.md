# Habit Garden — Feature Review (2027-01-02)

**Automated review** | First review to ship code instead of planning.

---

## What Changed

This review broke the 53-document planning loop by implementing actual features.

### Shipped: Tier 0 — Defect Fixes

| Fix | Detail | Status |
|-----|--------|--------|
| Title fix | `index.html` "habit-tracker" → "Habit Garden" | Done |
| Dead CSS cleanup | `index.css` reduced to empty (App.css is canonical) | Done |

Note: Other Tier 0 items (API error handling, edit habit, unarchive, clean test data) were already shipped in prior code changes that planning documents failed to track.

### Shipped: Tier 1 Features

**1. Anchor Statement (Roadmap 1.3)**
- "Why I do this" motivational text field per habit
- Shown in italic under the habit name in the grid
- Editable via the existing edit flow
- Settable at habit creation time
- Server validates: string type, 200-char max
- Behavioral reasoning: connecting habits to personal values increases adherence (Deci & Ryan, 2000)

**2. Momentum Sparkline (Roadmap 1.2)**
- 7-dot sparkline under the streak pill showing last 7 days
- Completed days use the habit's own color with a subtle glow
- Missed days show as dim dots
- Gives an at-a-glance momentum read without needing to scan the full 14-day grid

### Files Changed

| File | Changes |
|------|---------|
| `index.html` | Title fix |
| `src/index.css` | Cleared duplicate styles |
| `src/types.ts` | Added `anchor?: string` to Habit type |
| `src/api.ts` | Updated `updateHabit` to accept anchor field |
| `src/hooks/useHabits.ts` | `addHabit` and `editHabit` accept anchor |
| `src/components/HabitForm.tsx` | "Why I do this" input field |
| `src/components/HabitRow.tsx` | Anchor display, sparkline, anchor editing |
| `src/App.css` | Styles for anchor, sparkline, edit-anchor |
| `server/app.js` | Accept and validate anchor in create/update |

---

## Current State

| Metric | Value |
|--------|-------|
| Planning documents | 54 (including this one) |
| Lines of production code | ~1,500 (was 1,351) |
| Features shipped from proposals | **2** (was 0) |
| Build status | Clean (tsc + vite build pass) |

---

## Remaining Backlog (Prioritized)

### Next Up: Tier 1 Remaining

| # | Feature | Est. | Status |
|---|---------|------|--------|
| 1.1 | Habit Debt Dashboard | 30 min | Not started |
| 1.4 | Silent Streaks toggle | 15 min | Not started |

### Tier 2 — New Dimensions

| # | Feature | Est. |
|---|---------|------|
| 2.1 | Custom Scheduling (Mon/Wed/Fri) | 45 min |
| 2.2 | Effort Budget | 40 min |
| 2.3 | Habit Sunset | 35 min |

### Tier 3+ — Deferred

See ROADMAP.md Tiers 3-4 for engagement features (Conversation, Narrative View, Time Capsule) and analytics features (Completion Contexts, Ripple Effects, Miss Pattern Map).

---

## Recommendation

Change this scheduled task's prompt to continue shipping from the backlog:

> "Implement the next unshipped item from ROADMAP.md. Commit and push. Start with Tier 1 remaining items (1.1, 1.4), then Tier 2."

The planning phase is over. Every future review should ship code.
