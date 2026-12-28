# Habit Garden — Backlog

**Last updated:** 2026-12-28
**Single source of truth.** All prior FEATURES_*.md and FEATURE_REVIEW_*.md documents are historical context, not active plans.

---

## Project Status

| Metric | Value |
|--------|-------|
| App code | ~1,358 lines across 13 source files (incl. CSS) |
| Working features | Create, edit, archive/unarchive, delete, 14-day grid, streaks, optimistic UI, toast errors |
| Known bugs | 10 (see below) |
| Planning documents | 51 |
| Feature proposals | 196 |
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

### Tier 1 — Critical fixes & safety (3.15 hours)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 1 | Add missing server deps (express, cors) to package.json + test script | PP8 (Dec 26 review) | 5 min |
| 2 | Fix timezone bug (UTC→local) in `todayISO()` AND streak calc — must be atomic | B1 + PP5 (Dec 26 review) | 15 min |
| 3 | Fix optimistic rollback race condition | KK3 (Dec 21 review) | 15 min |
| 4 | Silent data wipe prevention — distinguish missing file from corruption | LL3 (Dec 22 review) | 10 min |
| 5 | Write-ahead backup + atomic writes for server data | JJ4 | 15 min |
| 6 | Midnight rollover — auto-advance day without reload | PP1 (Dec 26 review) | 15 min |
| 7 | Stale tab detection — re-evaluate today on `visibilitychange` | KK1 (Dec 21 review) | 20 min |
| 8 | Add aria-labels to day cells | B3 | 15 min |
| 9 | Toast timer fix + success feedback | LL5 (Dec 22 review) | 20 min |
| 10 | Toggle endpoint habit validation — prevent orphan log entries | MM1 (Dec 23 review) | 10 min |
| 11 | Future date guard on toggle endpoint | MM2 (Dec 23 review) | 5 min |
| 12 | Duplicate habit ID prevention on creation endpoint | PP6 (Dec 26 review) | 5 min |
| 13 | Data schema versioning — add version field, migration framework | MM4 (Dec 23 review) | 15 min |
| 14 | Data integrity health-check endpoint (read-only diagnostics) | NN3 (Dec 24 review) | 20 min |
| 15 | Connection health indicator — colored dot + optional disable on disconnect | QQ5 (Dec 27 review) | 20 min |

### Tier 2 — High-impact quick wins (7.2 hours)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 16 | Delete archived habits directly (add Delete button to archived list) | PP7 (Dec 26 review) | 5 min |
| 17 | Dynamic browser tab progress badge — "(3/5) Habit Garden" in document.title | QQ2 (Dec 27 review) | 10 min |
| 18 | Today's completion progress bar in header — numeric + visual | QQ3 (Dec 27 review) | 20 min |
| 19 | Day-of-week column identifiers + weekend shading | LL1 (Dec 22 review) | 15 min |
| 20 | Habit-colored completion cells — use habit's color in checked day cells | KK2 (Dec 21 review) | 25 min |
| 21 | Deterministic auto-color from habit name (meaningful defaults) | NN1 (Dec 24 review) | 10 min |
| 22 | Completion rate metric — percentage alongside streak | LL4 (Dec 22 review) | 25 min |
| 23 | Zero-streak gap display — show "3d gap" instead of bare "0 days" | PP4 (Dec 26 review) | 15 min |
| 24 | Completion celebration banner on full daily check-in | NN2 (Dec 24 review) | 15 min |
| 25 | Perfect day history counter — lifetime count of all-habits-done days | QQ4 (Dec 27 review) | 25 min |
| 26 | Confirm-before-uncheck — pending removal state on accidental un-toggle | PP2 (Dec 26 review) | 25 min |
| 27 | Habit motivation/description field — optional "why" per habit | QQ1 (Dec 27 review) | 25 min |
| 28 | Temporal momentum fade — older completions gradually dim | KK4 (Dec 21 review) | 20 min |
| 29 | Habit age awareness — dim cells before habit existed, block pre-creation toggling | JJ2 | 20 min |
| 30 | Empty-state suggestions — clickable habit chips for first-run users | PP3 (Dec 26 review) | 20 min |
| 31 | Search & filter bar above habit table | II1 | 20 min |
| 32 | Manual habit reordering — up/down arrows, sortOrder field | OO1 (Dec 25 review) | 45 min |
| 33 | Weekly habit grid view — show week columns for weekly habits | LL2 (Dec 22 review) | 45 min |
| 34 | Date range navigator — arrows to scroll the 14-day window through history | JJ1 | 30 min |
| 35 | Streak personal best — show all-time best alongside current streak | JJ3 | 45 min |
| 36 | Rapid toggle debounce — prevent server/client divergence on fast clicks | MM5 (Dec 23 review) | 20 min |
| 37 | Cross-tab sync via BroadcastChannel | MM3 (Dec 23 review) | 20 min |
| 38 | Completion velocity arrows (↑↗→↘↓) — 7-day vs prior 7-day trend indicator | RR1 (Dec 28 review) | 10 min |
| 39 | Keyboard quick-check — press 1-9 to toggle Nth habit for today | RR3 (Dec 28 review) | 15 min |

### Tier 3 — Meaningful features (7.4 hours)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 40 | Progressive inline onboarding — guided first-run with suggestion chips | KK5 (Dec 21 review) | 1 hr |
| 41 | Responsive grid — 7-day view on mobile, larger touch targets | JJ5 | 30 min |
| 42 | Intentional day skip — mark days as "skipped" to preserve streaks | OO2 (Dec 25 review) | 1.5 hr |
| 43 | Streak freeze / grace days — N misses before streak breaks (requires OO2) | OO3 (Dec 25 review) | 1 hr |
| 44 | Habit graduation — celebrate + retire habits with 60+ day streaks | RR2 (Dec 28 review) | 25 min |
| 45 | Batch "check in" for today (one-click complete all remaining) | II4 | 1 hr |
| 46 | Export/Import data (JSON download + upload restore) | GG2 | 2 hr |

### Tier 4 — Model upgrades (9 hours, defer until Tiers 1–3 complete)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 47 | Flexible frequency targets (`{period, target}` replaces daily/weekly) | HH1 | 3 hr |
| 48 | Habit lifecycle states (active/paused/completed/abandoned) | HH3 | 2 hr |
| 49 | Completion metadata (quality 1-3, notes per completion) | HH2 | 4 hr |

### Parked (good ideas, not yet prioritized)

- BB5: Light/dark theme toggle (1.5 hr)
- GG3: Keyboard navigation (3 hr)
- II2: Habit difficulty rating (45 min)
- II3: Completion audio feedback (30 min)
- FF1: Manual habit ordering (1.5 hr)

**Total queued: ~27.6 hours.** Tier 1 is ~3.15 hours of correctness/safety fixes. Tiers 1+2 combined are ~11.2 hours that transform the app from a monochrome binary grid into a rhythm-aware, temporally-rich, forgiving tracker with ambient progress awareness.

---

## Parked

Revisit after items 1-43 ship. Each listed once regardless of how many times proposed.

| Feature | Times proposed | Why parked |
|---------|--------------|-----------|
| Streak forgiveness / rest days | 8 | Needs flexible frequency (item 44) first |
| Undo toast | 4 | Nice UX but not blocking anything |
| Templates / starter packs | 7 | Needs more habits to have patterns worth templating |
| Today-focused quick check-in view | 6 | Batch check-in (item 42) covers the core need |
| Anti-habits / avoidance tracking | 3 | Different data model, revisit after model upgrades |
| Heatmap / calendar view | 5 | Needs completion metadata (item 46) to be useful |
| Habit categories / tags | 4 | Search (item 31) covers finding; categories add complexity |
| PWA / offline support | 1 | Large scope, separate effort |
| Habit stacking / chains | 4 | Complex, low value until there are more habits |
| Momentum decay sparkline | 2 | Temporal fade (item 28) covers this more elegantly |
| Compound progress (cumulative tallies) | 1 | Needs completion metadata (item 46) first |
| Weekly rhythm score | 1 | Needs flexible frequency (item 44) to be meaningful |
| Ghost Mode (overlay 28-day-ago completions) | 1 | Date range navigator (item 34) covers historical review more flexibly |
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

*If you're reading this and deciding what to do next: items 1-15 are ~3.6 hours of safety fixes that prevent real data loss, fix existing bugs, and lay the foundation for future schema changes. Items 16-25 are ~2.8 hours that add archived deletion, tab progress badge, header progress bar, habit colors, streak gap display, celebration, and perfect day counter. Those 25 items combined would be the most impactful first sprint this project could run. **CRITICAL:** B1 (timezone fix) must include PP5 (same fix in streak calc) or the fix creates a new bug. **Stop planning. Start building.***
