# Habit Garden — Feature Review & Reorganized Backlog
## December 11, 2026

**Status:** ~1,315 lines of app code, 41 planning documents, 148+ proposals across 31 series (A–FF), **0 features shipped beyond the base app**.

---

## Honest Assessment

This project has produced **11 lines of planning for every 1 line of code**. The Dec 9 review broke the pattern by limiting to 3 proposals and a strict build queue. This review builds on that discipline.

The 148 prior proposals overwhelmingly focus on **what the app should display** — new metrics, scores, visualizations, psychological dimensions. Almost none address **how the user interacts** with the app. The base UX has real gaps that no amount of behavioral science features can paper over.

This review proposes 5 features targeting **interaction patterns and infrastructure** — the category systematically ignored by 31 prior series.

---

## 5 New Proposals (GG-series): Interaction & Infrastructure

### GG1: Keyboard Navigation & Hotkeys

**The gap:** The app has zero keyboard support. Every action requires a mouse click on small targets (26x26px day cells). No proposal in the entire 148-item catalog addresses input method. All 148 proposals assume mouse/touch as the only input.

**What it does:**
- `j`/`k` moves focus between habit rows (highlighted border)
- `Space` toggles today's cell for the focused habit
- `e` starts edit mode on the focused habit
- `n` focuses the "Create a habit" name field
- `?` shows a keyboard shortcut overlay

**Why 148 proposals missed it:** Every proposal optimizes for *looking at* the app. None optimizes for *operating* it. Keyboard users (developers, power users — the most likely early adopters of a side-project habit tracker) currently have no efficient path through the daily check-in flow.

**Data model:** None. Pure event handlers and focus management.

**Effort:** ~30 min.

---

### GG2: Habit Templates (Quick Start Packs)

**The gap:** New users face a blank canvas. The only guidance is placeholder text ("e.g. Read 10 pages"). No proposal addresses the onboarding moment — the critical first 2 minutes when a user decides whether the app is worth their time.

**What it does:** Below the "Create a habit" form, a row of template chips:

```
Quick start:  [Morning Routine]  [Fitness]  [Learning]  [Mindfulness]
```

Clicking one populates the form (or creates 2-3 habits instantly):
- **Morning Routine:** Meditate (10 min), Journal, Exercise
- **Fitness:** Workout, Stretch, Hydration (8 glasses)
- **Learning:** Read (30 min), Practice skill, Review notes
- **Mindfulness:** Meditate, Gratitude log, Screen-free hour

Templates are starter suggestions — habits are fully editable after creation. The templates disappear once the user has 3+ habits (they've passed the onboarding moment).

**Why 148 proposals missed it:** Proposals focus on users who already have habits and data. Nobody designed for the user who just opened the app for the first time. This is the highest-leverage gap because it determines whether users even reach the point where behavioral science features matter.

**Data model:** None. Hardcoded template definitions; uses existing `addHabit` for creation.

**Effort:** ~20 min.

---

### GG3: Global Year Heatmap (GitHub-style)

**The gap:** The app shows 14 days of history per habit. The longest historical view in any proposal is the 30-day inline heatmap (#12 in the backlog). No proposal provides a bird's-eye view of the user's entire habit journey across all habits over time.

**What it does:** A collapsible section above the habit table showing a GitHub-style contribution calendar — 365 cells, colored by how many habits were completed each day:

```
         Jan    Feb    Mar    Apr    ...    Dec
Mon  ░░░░░▓▓▓▓▓░░▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓     ...
Tue  ░░░░░▓▓▓▓░░░▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓     ...
...
```

Color intensity = (habits completed that day) / (active habits that day). This gives a single glanceable answer to "How has my overall discipline been this year?" — a question the current 14-day grid can't answer and that no per-habit metric addresses.

**Why it's different from existing proposals:**
- Inline 30-Day Heatmap (#12) is per-habit, 30 days. This is global, 365 days.
- Day-of-Week Heat Signature (DD3) analyzes patterns by weekday. This is a chronological calendar, not an analytical aggregation.
- The year heatmap is motivational (seeing a wall of green) and diagnostic (seeing seasonal patterns, vacation gaps, the week you got sick).

**Data model:** None. Computed from existing `logs` object.

**Effort:** ~40 min. The cell grid is 52x7 divs with computed background colors.

---

### GG4: Multi-select & Bulk Actions

**The gap:** Every action in the app operates on a single habit. With 5+ habits, common operations become tedious: archiving 3 old habits requires 3 separate clicks and 3 confirmation dialogs. No proposal addresses multi-item operations.

**What it does:**
- A checkbox appears on each habit row when hovering (or always visible in "manage mode")
- Selecting 2+ habits reveals a floating action bar: "Archive (3)" / "Delete (3)"
- Keyboard: `Shift+j`/`Shift+k` to extend selection, `Backspace` to bulk archive

This is table-stakes UX for any list-based application. Email clients, file managers, and todo apps all have it. The habit tracker doesn't.

**Why 148 proposals missed it:** Bulk operations aren't a "feature" with a behavioral science citation — they're plumbing. But plumbing determines whether the app feels like a tool or a toy.

**Data model:** None. Frontend selection state + existing archive/delete APIs called in a loop.

**Effort:** ~35 min.

---

### GG5: Offline Resilience (Service Worker Cache)

**The gap:** The app requires the Express server to be running. If the server is down, the network is slow, or the user opens the app on a different device, they see "Failed to load habits." No proposal addresses this — PWA was parked as "large effort, separate project." But basic offline read is achievable without a full PWA conversion.

**What it does:**
- The browser caches the last successful API response in `localStorage`
- On load, the app renders immediately from cache, then syncs with the server in the background
- If the server is unreachable, the cached view is shown with a subtle "Offline — changes will sync when reconnected" banner
- Toggles made while offline are queued in `localStorage` and replayed when the connection returns

This is not a full PWA. It's ~40 lines of cache-first logic in `useHabits.ts` that makes the app usable without a live server connection.

**Why it's different from "PWA / Offline" (parked):** A full PWA requires a service worker, manifest, install flow, background sync API — that's the "large effort" that was correctly parked. Local cache + queue is a 90% solution with 10% of the effort. The user can open the app, see their habits, check in, and have changes sync later.

**Data model:** `localStorage` keys for cached response and pending queue. No server changes.

**Effort:** ~40 min.

---

## Reorganized Backlog

The Dec 9 review created a 10-item build queue. This review reorganizes it into 3 clear tiers with the GG-series integrated. The rule: **each tier must be fully built before the next tier starts.** No cherry-picking.

### Tier 1: Break the Zero (est. ~80 min)

Build these 3 features to prove the project can ship. They're the smallest, most impactful items from the full catalog. No new data model fields. No server changes. Pure frontend.

| # | Feature | Source | Effort | What It Proves |
|---|---------|--------|--------|----------------|
| 1 | Completion Velocity Indicator | CC4 | ~25 min | The project can ship a feature. Code exists in Dec 9 spec. |
| 2 | Habit Weather (global ambient) | EE1 | ~20 min | A second feature ships. One function + 5 lines of JSX. |
| 3 | Keyboard Navigation | **GG1** | ~30 min | The app becomes usable by power users. |

**Exit criteria:** Three new features visible in the running app. Commit each individually.

### Tier 2: Daily Experience (est. ~135 min)

Features that change how the app feels on a daily basis. Mix of frontend-only and small backend additions.

| # | Feature | Source | Effort | Why This Position |
|---|---------|--------|--------|-------------------|
| 4 | Anchor Statement ("why I do this") | C3 | ~10 min | One field, outsized emotional impact. |
| 5 | Habit Templates (onboarding) | **GG2** | ~20 min | First-time user experience. |
| 6 | Manual Habit Ordering | FF1 | ~25 min | Basic UX gap — users need this by day 2. |
| 7 | Momentum Decay Sparkline | C2 | ~25 min | Ambient trend vis, no new data needed. |
| 8 | Undo Toast | FF2 | ~30 min | Safety net for accidental taps. |
| 9 | Offline Resilience (cache-first) | **GG5** | ~40 min | App works without live server. |

**Exit criteria:** Habits have anchor text. New users see templates. Habits can be reordered. Accidental actions are reversible. App loads from cache.

### Tier 3: Depth & Insight (est. ~175 min)

Features that reward long-term usage with richer data views.

| # | Feature | Source | Effort | Why This Position |
|---|---------|--------|--------|-------------------|
| 10 | Per-Habit Health Score | FF3 | ~30 min | Resilient metric that survives missed days. |
| 11 | Today View (focused check-in) | I3 | ~15 min | "What's left today?" screen. |
| 12 | Weekly Rhythm Score | C4 | ~30 min | Forgiving consistency metric. |
| 13 | Day-of-Week Heat Signature | DD3 | ~35 min | Actionable day-pattern insights. |
| 14 | Global Year Heatmap | **GG3** | ~40 min | Bird's-eye view of the whole journey. |
| 15 | Multi-select & Bulk Actions | **GG4** | ~35 min | Habit management at scale. |

**Exit criteria:** Each habit shows health score. Year heatmap shows global view. Bulk operations work.

### Parked (revisit after Tier 3 ships)

Everything else from the 148-proposal catalog. Specifically:
- Anti-Habits (EE2), Retirement Ceremony (EE4), Compound Progress (C1), Friction Log (C5)
- Miss Reason, Earned Streak Shields, Life Balance Radar, Weekly Compass
- Living Garden View, Habit Stacking, PWA, Data Export, Theme Toggle
- All proposals from series D through BB that aren't in the queue above

---

## Why These 5 (GG1–GG5) and Not Others

| Proposal | Category | Why It's Novel |
|----------|----------|----------------|
| GG1: Keyboard Navigation | Input method | 148 proposals assume mouse/touch. Zero address keyboard. |
| GG2: Habit Templates | Onboarding | 148 proposals assume existing users. Zero address first-time experience. |
| GG3: Year Heatmap | Long-range view | Longest existing view: 30 days. No proposal shows the full year. |
| GG4: Multi-select | Batch operations | Every operation is single-item. No proposal addresses scaling. |
| GG5: Offline Resilience | Infrastructure | App breaks without server. No proposal provides degraded-mode UX. |

The common thread: these are **interaction and infrastructure** improvements, not new data dimensions. The 148 prior proposals added psychological depth. The GG-series adds practical usability.

---

## Repo Organization Recommendation

The 41 planning documents (40 `.md` files excluding `README.md`) represent ~15,000+ lines of planning text — 11x the app code. Following the Dec 9 recommendation:

1. Create `docs/archive/` and move all `FEATURES_*.md`, `FEATURE_REVIEW_*.md`, `FEATURE_PLAN.md`, `PLAN.md`, `ROADMAP.md`, and `BACKLOG.md` into it
2. Keep only `README.md` and this file (`FEATURE_REVIEW_2026-12-11.md`) in the project root
3. Rename this file to `BACKLOG.md` after the archive move — it becomes the single source of truth

This makes the repo root show **code first, planning second**.

---

*Proposals: GG1–GG5 (5 new). Total catalog: 153 proposals across 32 series. Shipped: 0. This document's ask: build CC4 (Velocity Indicator) right now — the spec is in the Dec 9 review, copy-paste ready.*
