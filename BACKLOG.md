# Habit Garden — Backlog

**Last updated:** 2026-12-25
**Single source of truth.** All prior FEATURES_*.md and FEATURE_REVIEW_*.md documents are historical context, not active plans.

---

## Project Status

| Metric | Value |
|--------|-------|
| App code | ~1,358 lines across 13 source files (incl. CSS) |
| Working features | Create, edit, archive/unarchive, delete, 14-day grid, streaks, optimistic UI, toast errors |
| Known bugs | 10 (see below) |
| Planning documents | 48 |
| Feature proposals | 180 |
| Proposals implemented | 0 |

---

## Known Bugs

Fix these before building features.

| # | Bug | Severity | File | Fix |
|---|-----|----------|------|-----|
| B1 | `todayISO()` uses UTC, not local time — midnight completions land on wrong day | **High** | `src/utils.ts:9` | Replace `toISOString()` with local date formatting |
| B2 | Archive/unarchive endpoints accept nonexistent habit IDs, return 200 | Low | `server/app.js` | Add existence check, return 404 |
| B3 | Day cells have no `aria-label` — screen readers see empty buttons | Medium | `src/components/HabitRow.tsx` | Add `aria-label={`${habit.name} ${date}`}` |
| B4 | No disabled states during API calls — double-click fires duplicate requests | Medium | `src/hooks/useHabits.ts` | Add per-action loading flags |
| B5 | Unused `src/assets/hero.png` committed | Low | `src/assets/` | Delete file |
| B6 | Coverage output directories committed to repo | Low | `server/cov-out/`, `server/coverage/` | Add to .gitignore, remove |
| B7 | Optimistic rollback captures stale state snapshots — rapid toggles can lose data | **High** | `src/hooks/useHabits.ts:75` | Use functional undo (re-toggle) instead of snapshot restore |
| B8 | `showToast` timer leak — stacking timeouts cause early toast dismissal | Medium | `src/hooks/useHabits.ts:13-16` | Store timeout ref, cancel previous on new toast |
| B9 | Toggle endpoint accepts nonexistent habit IDs — creates orphan log entries | Medium | `server/app.js:119` | Add habit existence check before writing log |
| B10 | Browser tab title says "Vite + React + TS" instead of "Habit Garden" | Low | `index.html:5` | Change `<title>` to "Habit Garden" |

---

## Build Queue

Ordered by impact-to-effort ratio. Each item is independent — no blockers between them.

### Tier 1 — Critical fixes & safety (2.75 hours)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 1 | Fix timezone bug (UTC→local) | B1 | 15 min |
| 2 | Fix optimistic rollback race condition | KK3 (Dec 21 review) | 15 min |
| 3 | Silent data wipe prevention — distinguish missing file from corruption | LL3 (Dec 22 review) | 10 min |
| 4 | Write-ahead backup + atomic writes for server data | JJ4 | 15 min |
| 5 | Stale tab detection — re-evaluate today on `visibilitychange` | KK1 (Dec 21 review) | 20 min |
| 6 | Add aria-labels to day cells | B3 | 15 min |
| 7 | Toast timer fix + success feedback | LL5 (Dec 22 review) | 20 min |
| 8 | Toggle endpoint habit validation — prevent orphan log entries | MM1 (Dec 23 review) | 10 min |
| 9 | Future date guard on toggle endpoint | MM2 (Dec 23 review) | 5 min |
| 10 | Data schema versioning — add version field, migration framework | MM4 (Dec 23 review) | 15 min |
| 11 | Data integrity health-check endpoint (read-only diagnostics) | NN3 (Dec 24 review) | 20 min |

### Tier 2 — High-impact quick wins (4 hours)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 12 | Day-of-week column identifiers + weekend shading | LL1 (Dec 22 review) | 15 min |
| 13 | Habit-colored completion cells — use habit's color in checked day cells | KK2 (Dec 21 review) | 25 min |
| 14 | Deterministic auto-color from habit name (meaningful defaults) | NN1 (Dec 24 review) | 10 min |
| 15 | Completion rate metric — percentage alongside streak | LL4 (Dec 22 review) | 25 min |
| 16 | Completion celebration banner on full daily check-in | NN2 (Dec 24 review) | 15 min |
| 17 | Temporal momentum fade — older completions gradually dim | KK4 (Dec 21 review) | 20 min |
| 18 | Habit age awareness — dim cells before habit existed, block pre-creation toggling | JJ2 | 20 min |
| 19 | Search & filter bar above habit table | II1 | 20 min |
| 20 | Manual habit reordering — up/down arrows, sortOrder field | OO1 (Dec 25 review) | 45 min |
| 21 | Weekly habit grid view — show week columns for weekly habits | LL2 (Dec 22 review) | 45 min |
| 22 | Date range navigator — arrows to scroll the 14-day window through history | JJ1 | 30 min |
| 23 | Streak personal best — show all-time best alongside current streak | JJ3 | 45 min |
| 24 | Rapid toggle debounce — prevent server/client divergence on fast clicks | MM5 (Dec 23 review) | 20 min |
| 25 | Cross-tab sync via BroadcastChannel | MM3 (Dec 23 review) | 20 min |

### Tier 3 — Meaningful features (7 hours)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 26 | Progressive inline onboarding — guided first-run with suggestion chips | KK5 (Dec 21 review) | 1 hr |
| 27 | Responsive grid — 7-day view on mobile, larger touch targets | JJ5 | 30 min |
| 28 | Intentional day skip — mark days as "skipped" to preserve streaks | OO2 (Dec 25 review) | 1.5 hr |
| 29 | Streak freeze / grace days — N misses before streak breaks (requires OO2) | OO3 (Dec 25 review) | 1 hr |
| 30 | Batch "check in" for today (one-click complete all remaining) | II4 | 1 hr |
| 31 | Export/Import data (JSON download + upload restore) | GG2 | 2 hr |

### Tier 4 — Model upgrades (9 hours, defer until Tiers 1–3 complete)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 32 | Flexible frequency targets (`{period, target}` replaces daily/weekly) | HH1 | 3 hr |
| 33 | Habit lifecycle states (active/paused/completed/abandoned) | HH3 | 2 hr |
| 34 | Completion metadata (quality 1-3, notes per completion) | HH2 | 4 hr |

### Parked (good ideas, not yet prioritized)

- BB5: Light/dark theme toggle (1.5 hr)
- GG3: Keyboard navigation (3 hr)
- II2: Habit difficulty rating (45 min)
- II3: Completion audio feedback (30 min)
- FF1: Manual habit ordering (1.5 hr)

**Total queued: ~21.25 hours.** Tier 1 is ~2.75 hours of correctness/safety fixes. Tiers 1+2 combined are ~6.75 hours that transform the app from a monochrome binary grid into a rhythm-aware, temporally-rich, forgiving tracker.

---

## Parked

Revisit after items 1-31 ship. Each listed once regardless of how many times proposed.

| Feature | Times proposed | Why parked |
|---------|--------------|-----------|
| Streak forgiveness / rest days | 8 | Needs flexible frequency (item 26) first |
| Undo toast | 4 | Nice UX but not blocking anything |
| Templates / starter packs | 7 | Needs more habits to have patterns worth templating |
| Today-focused quick check-in view | 6 | Batch check-in (item 24) covers the core need |
| Anti-habits / avoidance tracking | 3 | Different data model, revisit after model upgrades |
| Heatmap / calendar view | 5 | Needs completion metadata (item 28) to be useful |
| Habit categories / tags | 4 | Search (item 16) covers finding; categories add complexity |
| PWA / offline support | 1 | Large scope, separate effort |
| Habit stacking / chains | 4 | Complex, low value until there are more habits |
| Momentum decay sparkline | 2 | Temporal fade (item 14) covers this more elegantly |
| Compound progress (cumulative tallies) | 1 | Needs completion metadata (item 28) first |
| Weekly rhythm score | 1 | Needs flexible frequency (item 26) to be meaningful |
| Ghost Mode (overlay 28-day-ago completions) | 1 | Date range navigator (item 18) covers historical review more flexibly |
| React error boundary | 1 | Good practice but app hasn't crashed in production |
| Auto color palette rotation | 1 | Nice default, but color picker already exists |

---

## Dropped

Over-engineered for a ~1,358-line app, or solve problems at a scale that doesn't exist yet.

- Habit Momentum Map (spatial 2D layout)
- Habit DNA (unique pattern visualization)
- Habit Conversation (chat interface)
- Habit Discovery/Suggestion Engine (needs user base)
- Multi-user/shared accountability (fundamentally different app)
- NLP habit input (scope creep)
- Life Balance Radar, Weekly Compass, Effort Autopilot (analytics over binary data)
- Habit Constellations / linked habit graph (requires router, too complex for current app size)

---

*If you're reading this and deciding what to do next: items 1-11 are ~2.75 hours of safety fixes that prevent real data loss, fix existing bugs, and lay the foundation for future schema changes. Items 12-16 are ~1.5 hours that make the grid rhythm-aware, add distinct habit colors, and celebrate daily completions. Those 16 items combined would be the most impactful first sprint this project could run. **Stop planning. Start building.***
