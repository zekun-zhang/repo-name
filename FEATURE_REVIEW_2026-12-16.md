# Habit Garden — Feature Review & Build Plan
## December 16, 2026

**Status:** ~1,315 lines of application code | 41 planning documents (~16,000+ lines) | 148+ proposals across 31 series (A–FF) | **0 features shipped beyond initial build**

---

## Honest Assessment

This is document #42. Every prior review — including the Dec 9 one that limited itself to 3 proposals and a strict build queue — acknowledged the planning paralysis and promised "the next commit should be code." None were followed by code.

The existing 148 proposals are thorough. They cover streaks, momentum, friction, anchors, velocity, rhythm, compound progress, weather, retirement ceremonies, anti-habits, health scores, heat maps, sparklines, and more. The behavioral science citations are real. The effort estimates are plausible. The backlog is well-structured.

**What's missing isn't ideas. What's missing is building.**

This document adds 4 proposals that fill genuine gaps the 148 existing ones don't cover, then organizes everything into one clean reference. These are the last proposals before code.

---

## 4 New Proposals (GG-series)

Each targets a capability gap that no prior proposal in the A–FF catalog addresses.

### GG1: Shared Accountability Link (Read-Only)

**The gap:** Every one of the 148 proposals treats the app as a purely solo experience. No proposal introduces any form of social visibility. Research consistently identifies social accountability as the single strongest predictor of habit persistence — stronger than streaks, gamification, or reflection combined. This is the largest untouched category in the entire catalog.

**What it does:**
- Each habit (or the full dashboard) gets a "Share" button that generates a unique read-only URL
- An accountability partner opens the link and sees the user's habit grid — completions, streaks, and momentum — but cannot modify anything
- The link is revocable with one click
- No authentication required: the link IS the access token (like Google Docs "anyone with the link" sharing)

```
Share link: https://habitgarden.app/shared/a7f3b2c1
Your partner sees:
  ✅ Exercise      Streak: 12 days  ↑
  ✅ Reading       Streak: 5 days   →
  ⬜ Meditation    Streak: 0 days   ↓
  Last updated: 2 hours ago
```

**Why 148 proposals missed it:** The app is single-user by architecture (no auth, file-based storage). Every proposal optimized within that constraint. But the constraint itself is the biggest lever — even a read-only view transforms a private habit log into a social commitment device.

**Implementation:** A new `shareToken` field on each habit (or globally). One new GET endpoint that returns a filtered read-only view. No auth system needed.

**Data model:** `Habit.shareToken?: string` or a global `settings.shareToken?: string` in `data.json`

**Effort:** ~40 min. One token-generation utility, one read-only API endpoint, share button UI.

---

### GG2: Completion Streak Calendar (Month View)

**The gap:** The only temporal view is the 14-day grid in HabitRow. No proposal offers a broader time perspective. The 30-day heatmap proposal (backlog #12) adds per-habit density, but no proposal provides a **cross-habit monthly calendar** — a single view that answers "what did my week/month look like overall?"

**What it does:**
- A toggleable month-view calendar below the habit table
- Each day cell shows colored dots for each habit completed that day (using each habit's assigned color)
- Days with all habits completed get a full highlight
- Days with zero completions are dim
- The view is essentially a "GitHub contribution graph" for your habits, but organized as a real calendar

```
December 2026
Mo  Tu  We  Th  Fr  Sa  Su
 1   2   3   4   5   6   7
●●● ●●  ●●● ●●  ●●● ●   ●●
 8   9  10  11  12  13  14
●●● ●●● ●●  ●●● ●●  ●●  ●●●
15  16
●●● ...

● = one habit completed (colored by habit)
```

**Why it's different from prior proposals:**
- The 14-day grid (existing) is per-habit, horizontal, and narrow
- The 30-day heatmap (backlog #12) is per-habit density
- The day-of-week heat signature (DD3) is a statistical summary
- The weekly rhythm score (C4) is a number
- None provide a **calendar layout showing all habits across days** — the view that answers "how was my month?"

**Data model:** None. Pure visualization of existing log data.

**Effort:** ~35 min. A calendar grid component, dot rendering from existing logs, toggle button.

---

### GG3: Quick Daily Check-in Mode

**The gap:** Every interaction requires navigating the full 14-day table view. No proposal offers a streamlined "just for today" mode optimized for the 30-second daily check-in. The Today View (I3, backlog #10) was proposed but as a filtered list — not as a dedicated, minimal check-in flow.

**What it does:**
- A "Check In" button at the top of the app opens a focused overlay/modal
- Shows only today's habits as a simple vertical checklist: name + single toggle
- Large tap targets for mobile use
- Shows habit color and current streak beside each item
- An "All Done" button at the bottom dismisses the view
- Optionally shows the anchor statement (C3) for any habit not yet completed

```
┌─────────────────────────────┐
│  Today — Dec 16             │
│                             │
│  ○  Meditate 10 min    3🔥  │
│  ✓  Exercise 30 min   12🔥  │
│  ○  Read 20 pages      5🔥  │
│  ✓  Drink water         8🔥  │
│                             │
│  [  2 of 4 complete  ]      │
│  [      All Done ✓   ]      │
└─────────────────────────────┘
```

**Why it's different:** The existing table view is a *review* tool (14 days of history, inline editing, archive/delete controls). The check-in mode is an *action* tool (today only, check/uncheck only). They serve different moments: check-in is for 7am with coffee; the table is for Sunday reflection.

**Data model:** None. Uses existing toggle API. Pure UI.

**Effort:** ~25 min. A modal/overlay component, filtered habit list for today, delegating to existing toggle logic.

---

### GG4: Keyboard Shortcuts for Power Users

**The gap:** No proposal addresses keyboard-driven interaction. For users who check in from a desktop browser daily, reaching for the mouse 6–8 times to toggle today's habits is friction. Keyboard shortcuts make the daily check-in nearly instantaneous.

**What it does:**
- `1`–`9` keys toggle today's completion for habits 1–9
- `j`/`k` navigate between habit rows (vim-style)
- `Space` or `Enter` toggles the focused habit for today
- `n` opens the new-habit form
- `?` shows a shortcuts cheat sheet overlay
- A subtle focus ring shows which habit is selected

**Why no prior proposal covers it:** Every proposal focuses on what to show or track. None optimizes *how fast* the daily interaction is. For committed users, the check-in should take 3 seconds, not 30.

**Data model:** None. Pure event handlers.

**Effort:** ~20 min. A `useKeyboard` hook, focus state, cheat sheet overlay.

---

## Consolidated Build Queue

This replaces all prior backlogs. Items are ordered by: (1) daily usability impact, (2) effort, (3) independence (no item depends on another).

### Tier 1 — Build Immediately (Combined: ~100 min)

These 4 items transform the daily experience. Each is independent, under 30 min, and requires no data model changes.

| # | Feature | Source | Effort | Changes |
|---|---------|--------|--------|---------|
| 1 | **Completion Velocity Indicator** | CC4 | ~25 min | Frontend only: `getVelocity()` in utils, arrow icon in HabitRow |
| 2 | **Quick Daily Check-in Mode** | GG3 | ~25 min | Frontend only: new modal component, uses existing toggle API |
| 3 | **Keyboard Shortcuts** | GG4 | ~20 min | Frontend only: event handler hook, focus state |
| 4 | **Habit Weather (Global Mood)** | EE1 | ~20 min | Frontend only: one composite function + header display |

### Tier 2 — Build Next (Combined: ~95 min)

Small data model additions that deepen the experience.

| # | Feature | Source | Effort | Changes |
|---|---------|--------|--------|---------|
| 5 | **Anchor Statement ("why I do this")** | C3 | ~10 min | 1 optional field on Habit |
| 6 | **Manual Habit Ordering** | FF1 | ~25 min | 1 `sortOrder` field on Habit, up/down buttons |
| 7 | **Undo Toast (Reversible Actions)** | FF2 | ~30 min | Frontend only: delayed API calls or compensating calls |
| 8 | **Monthly Calendar View** | GG2 | ~35 min | Frontend only: new calendar grid component |

### Tier 3 — Build After (Combined: ~125 min)

Richer metrics and behavioral features.

| # | Feature | Source | Effort | Changes |
|---|---------|--------|--------|---------|
| 9 | **Per-Habit Health Score** | FF3 | ~30 min | Frontend only: composite scoring function |
| 10 | **Anti-Habits (Quitting Tracker)** | EE2 | ~25 min | 1 enum value on Habit.frequency |
| 11 | **Momentum Decay Sparkline** | C2 | ~25 min | Frontend only: 7-day colored blocks |
| 12 | **Compound Progress Tracker** | C1 | ~30 min | 2 optional fields on Habit (unit, amountPerCompletion) |
| 13 | **Shared Accountability Link** | GG1 | ~40 min | shareToken field, 1 new read-only endpoint |

### Tier 4 — Parked

Everything else from the 148-proposal catalog. Build from tiers 1–3 first. The following have clear value but depend on accumulated data or require larger architectural changes:

| Feature | Source | Reason Parked |
|---------|--------|--------------|
| Today View (filtered list) | I3 | Superseded by GG3 (Quick Check-in) |
| Start Friction Log | C5 | Needs weeks of data to generate patterns |
| Miss Reason Capture | dim 45 | Same — retrospective analysis needs volume |
| Weekly Rhythm Score | C4 | Needs 4+ weeks of data to be meaningful |
| Day-of-Week Heat Signature | DD3 | Same — needs volume |
| Habit Scheduling (day-of-week) | v9 | Larger model change, can use time-of-day (H1) first |
| Life Balance Radar | dim 47 | Needs categories system + enough habits |
| Living Garden Visualization | v8 | High effort, the differentiator — build when basics ship |
| Streak Shields | dim 49 | Gamification layer — add after core metrics exist |
| Data Export/Import | — | Important eventually, not blocking |
| Theme Toggle (light/dark) | — | Nice-to-have, not core |
| PWA / Offline | — | Separate project |

---

## Known Bugs to Fix During Build

These should be fixed opportunistically when touching the relevant files, not as a separate task.

| Bug | File | Fix |
|-----|------|-----|
| Weekly streak miscounts at ISO week boundaries | `src/utils.ts` | Use `getISOWeek()` comparison instead of 7-day subtraction |
| Archive/unarchive endpoints return 200 for non-existent habits | `server/app.js` | Add existence check, return 404 |
| Rapid toggle race condition (stale rollback state) | `src/hooks/useHabits.ts` | Use functional state update or queue pattern |

---

## Repo Cleanup

Move all planning files into `docs/archive/` to keep the root clean. This was recommended in the Dec 9 review and not done.

```
docs/
  archive/
    BACKLOG.md
    FEATURES_AND_BACKLOG.md
    FEATURES_FINAL.md
    FEATURES_NEW.md
    FEATURES_v3.md through FEATURES_v16.md
    FEATURE_PLAN.md
    FEATURE_REVIEW_2026-10-29.md through FEATURE_REVIEW_2026-12-16.md
    PLAN.md
    ROADMAP.md
```

---

## New Proposal Summary

| ID | Feature | Novelty | Gap Filled |
|----|---------|---------|-----------|
| GG1 | Shared Accountability Link | First social/multi-viewer feature in the entire catalog | No proposal touches social accountability |
| GG2 | Monthly Calendar View | Cross-habit temporal overview | No proposal shows all habits on a calendar |
| GG3 | Quick Daily Check-in Mode | Dedicated action-mode UI vs review-mode | No proposal optimizes the 30-second daily flow |
| GG4 | Keyboard Shortcuts | Input method optimization | No proposal addresses interaction speed |

**Total catalog: 152 proposals across 32 series. Shipped: 0.**

The build queue above is 13 items totaling ~320 minutes (~5.3 hours). Items 1–4 total ~100 minutes and would transform the app from "basic tracker" to "daily tool." The first item (Velocity Indicator) has been recommended as #1 by the last 4 reviews and has a complete implementation spec in the Dec 9 document.

**Build CC4 next.**
