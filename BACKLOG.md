# Habit Garden — Backlog

**Last updated:** 2026-12-20
**Single source of truth.** All prior FEATURES_*.md and FEATURE_REVIEW_*.md documents are historical context, not active plans.

---

## Project Status

| Metric | Value |
|--------|-------|
| App code | ~780 lines across 13 source files |
| Working features | Create, edit, archive/unarchive, delete, 14-day grid, streaks, optimistic UI, toast errors |
| Known bugs | 6 (see below) |
| Planning documents | 44 |
| Feature proposals | 159 |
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

---

## Build Queue

Ordered. No tiers, no ambiguity. Each item is independent — no blockers between them.

### Critical fixes & safety (1 hour total)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 1 | Fix timezone bug (B1) | Bug | 15 min |
| 2 | Add aria-labels to day cells (B3) | Bug | 15 min |
| 3 | Write-ahead backup + atomic writes for server data | JJ4 (Dec 20 review) | 15 min |
| 4 | Habit age awareness — dim cells before habit existed, block toggling pre-creation dates | JJ2 (Dec 20 review) | 20 min |

### Quick wins (2.5 hours total, transforms daily usability)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 5 | Search & filter bar above habit table | II1 (Dec 19 review) | 20 min |
| 6 | Date range navigator — arrows to scroll the 14-day window through history | JJ1 (Dec 20 review) | 30 min |
| 7 | Streak personal best — show all-time best alongside current streak | JJ3 (Dec 20 review) | 45 min |
| 8 | Completion audio feedback (Web Audio click on toggle) | II3 (Dec 19 review) | 30 min |
| 9 | Responsive grid — 7-day view on mobile, larger touch targets | JJ5 (Dec 20 review) | 30 min |

### Bigger features (5.5 hours total)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 10 | Batch "check in" for today (one-click complete all remaining) | II4 (Dec 19 review) | 1 hr |
| 11 | Habit difficulty rating (easy/moderate/hard field) | II2 (Dec 19 review) | 45 min |
| 12 | Export/Import data (JSON download + upload restore) | GG2 | 2 hr |
| 13 | Manual habit ordering (sortOrder field, up/down arrows) | FF1 | 1.5 hr |

### Model upgrades (9 hours total, enables all future features)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 14 | Flexible frequency targets (`{period, target}` replaces daily/weekly) | HH1 | 3 hr |
| 15 | Habit lifecycle states (active/paused/completed/abandoned) | HH3 | 2 hr |
| 16 | Completion metadata (quality 1-3, notes per completion) | HH2 | 4 hr |

### Experience polish (4.5 hours total)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 17 | Keyboard navigation (tab through cells, enter to toggle) | GG3 | 3 hr |
| 18 | Light/dark theme toggle with system detection | BB5 | 1.5 hr |

**Total: ~22.5 hours.** Items 1-4 are ~1 hour of safety/correctness fixes. Items 5-9 are ~2.5 hours that immediately improve daily use. Those 7 items combined would be the first real progress this project has made.

---

## Parked

Revisit after items 1-18 ship. Each listed once regardless of how many times proposed.

| Feature | Times proposed | Why parked |
|---------|--------------|-----------|
| Streak forgiveness / rest days | 8 | Needs flexible frequency (item 14) first |
| Undo toast | 4 | Nice UX but not blocking anything |
| Templates / starter packs | 7 | Needs more habits to have patterns worth templating |
| Today-focused quick check-in view | 6 | Batch check-in (item 10) covers the core need |
| Anti-habits / avoidance tracking | 3 | Different data model, revisit after model upgrades |
| Heatmap / calendar view | 5 | Needs completion metadata (item 16) to be useful |
| Habit categories / tags | 4 | Search (item 5) covers finding; categories add complexity |
| PWA / offline support | 1 | Large scope, separate effort |
| Habit stacking / chains | 4 | Complex, low value until there are more habits |
| Momentum decay sparkline | 2 | Pure visualization, do after model is richer |
| Compound progress (cumulative tallies) | 1 | Needs completion metadata (item 16) first |
| Weekly rhythm score | 1 | Needs flexible frequency (item 14) to be meaningful |
| Ghost Mode (overlay 28-day-ago completions) | 1 | Good feature, but date range navigator (item 6) covers historical review more flexibly |

---

## Dropped

Over-engineered for a ~780-line app, or solve problems at a scale that doesn't exist yet.

- Habit Momentum Map (spatial 2D layout)
- Habit DNA (unique pattern visualization)
- Habit Conversation (chat interface)
- Habit Discovery/Suggestion Engine (needs user base)
- Multi-user/shared accountability (fundamentally different app)
- NLP habit input (scope creep)
- Life Balance Radar, Weekly Compass, Effort Autopilot (analytics over binary data)
- Habit Constellations / linked habit graph (requires router, too complex for current app size)

---

*If you're reading this and deciding what to do next: items 1-9 are ~3.5 hours of work and would transform this from a static grid into a usable daily tool. Item 1 (timezone fix) is 15 minutes and fixes a correctness bug in the core loop.*
