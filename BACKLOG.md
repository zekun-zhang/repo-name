# Habit Garden — Backlog

**Last updated:** 2026-11-27
**Status:** 0 of 22 items shipped. 38 prior planning docs archived to `docs/archive/`.

---

## Tier 1: Correctness (Do First)

| # | Item | Effort | Why |
|---|------|--------|-----|
| 1 | Timezone-aware date handling | ~20 min | `todayISO()` uses UTC — wrong for 23 of 24 timezones |
| 2 | Undo toast system (replace `window.confirm`) | ~30 min | Confirm dialogs block the thread and can't be styled |
| 3 | Accessibility landmarks + ARIA labels | ~25 min | Screen readers can't navigate the app |

## Tier 2: Foundation (Enables Everything Else)

| # | Item | Effort | Why |
|---|------|--------|-----|
| 4 | CSS custom properties + light/dark theme | ~40 min | Every future UI change touches hardcoded colors |
| 5 | Keyboard navigation (J/K/Space/E/A/D) | ~40 min | App is mouse-only; power users and a11y both need this |
| 6 | Toast system upgrade (success + error + info) | ~15 min | Current toast is error-only; features need success/info |

## Tier 3: Core Features (User Retention)

| # | Item | Effort | Why |
|---|------|--------|-----|
| 7 | Completion velocity indicator (↑→↓) | ~25 min | Leading indicator of trajectory, zero extra views |
| 8 | Streak rescue window (48h grace) | ~20 min | Prevents all-or-nothing abandonment after one miss |
| 9 | Planned rest days | ~50 min | Proactive exception planning preserves streaks |
| 10 | Stats view (30-day, all-time, heatmap) | ~90 min | Highest-retention feature for existing users |
| 11 | Habit stacking chains | ~60 min | 2-3x faster habit formation via behavioral anchoring |
| 12 | Custom scheduling (Mon/Wed/Fri, N/week) | ~60 min | Most-requested data model extension |
| 13 | Minimum viable day toggle | ~55 min | "Tiny Habits" escape hatch preserves identity |
| 14 | Habit correlation discovery | ~45 min | Surfaces relationships between habits from log data |

## Tier 4: Polish & Delight (When Core Is Solid)

| # | Item | Effort | Why |
|---|------|--------|-----|
| 15 | Multi-day batch toggle (catch-up mode) | ~50 min | Returning-after-absence UX is tedious today |
| 16 | Completion celebration animation | ~20 min | CSS-only micro-delight on check-off |
| 17 | Drag-to-reorder habits | ~40 min | Requires `order` field + drag handler |
| 18 | Data export (JSON/CSV) | ~25 min | Table stakes for user trust |
| 19 | Habit sunrise/sunset (auto-lifecycle) | ~45 min | Challenges and seasonal habits auto-manage |
| 20 | Today view ("what's left?") | ~45 min | Requires routing first (or modal approach) |
| 21 | Anti-habits (inverted tracking) | ~40 min | "Days without X" — inverted streak logic |
| 22 | PWA offline support | ~90 min | Service worker + sync queue — largest single item |

---

## Execution Plan

**Week 1:** Items 1–6 (~2.8h). App becomes correct, accessible, themeable, keyboard-navigable.
**Week 2:** Items 7–9 (~1.6h). Velocity, streak rescue, planned rest transform it from grid to tool.
**Week 3:** Items 10–14 (~4.6h). Stats, stacking, scheduling, correlations — the retention features.
**Ongoing:** Items 15–22 picked ad hoc.

**Total estimated:** ~13.4 hours for the full backlog. ~2.8 hours to clear Tier 1+2.

---

## Rules

1. No new planning documents until at least 3 items ship.
2. Every planning commit must be followed by an implementation commit before the next planning commit.
3. This file is the single source of truth. Update it as items ship.
