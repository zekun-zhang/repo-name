# Habit Garden — Feature Review & Build Plan
## December 10, 2026

**Codebase:** ~1,150 lines of application code (React + Express + JSON file store).
**Planning docs:** 55 files. **Features shipped from plans:** 0.

---

## Reality Check

This is planning document #56. The ratio is now **~13 lines of planning per line of code**. The Dec 9 review diagnosed this clearly: the project doesn't lack ideas — it has 148+ proposals across 31 series. It lacks execution.

This document does NOT add more proposals to choose from. It does two things:

1. **4 novel proposals** that target dimensions genuinely absent from every prior series (A–FF). Each fills a gap no prior proposal addresses.
2. **A single consolidated build plan** that replaces all prior roadmaps, with implementation specs included inline — no separate "spec" step needed.

---

## 4 New Proposals (GG-series)

### GG1: Habit Stacking (Dependency Links)

**The blind spot:** All 148 prior proposals treat habits as independent, isolated items. In reality, habits form chains: "After I make coffee, I meditate." "After I meditate, I journal." James Clear's *Atomic Habits* identifies habit stacking as the single most effective technique for building new habits — anchoring a new behavior to an existing one.

**What it does:** Each habit can optionally reference a "trigger habit" (another habit in the list). The UI shows a small link icon and the trigger habit's name below the habit name: `↳ after Morning coffee`. When both the trigger and dependent habit are completed on the same day, a small chain icon appears. Breaking the chain (completing the dependent but not the trigger) shows a disconnected link, prompting the user to notice their anchor is slipping.

**Why it matters:** This is the only proposal in the catalog that models *relationships between habits*. Every other proposal adds metadata to individual habits (scores, notes, colors, categories). Stacking is fundamentally structural — it changes how the user *thinks* about their habits, not just how they track them.

**Data model:** `Habit.triggerId?: string` (the id of another habit). One new optional field.

**Effort:** ~30 min. Add field to create/edit forms (a dropdown of existing habits), render the link in HabitRow, add the chain/broken-chain indicator.

---

### GG2: Keyboard Quick-Log

**The blind spot:** The entire app is mouse/tap-only. There are zero keyboard shortcuts. Every interaction requires precise cursor targeting of 26×26px day cells. For a daily-use app, this is a significant friction multiplier — users who keep this open on their desktop have no fast path.

**What it does:** 
- **Number keys (1–9):** Toggle today's completion for the Nth habit in the list. Press `1` = toggle first habit today. Instant.
- **`?` key:** Shows a small shortcut overlay listing the bindings.
- Works only when no input is focused (so it doesn't interfere with typing).

**Why it matters:** No proposal in any series addresses keyboard interaction. This is the kind of feature power users discover and never stop using. It transforms the app from "open, find the cell, click, close" to "open, press 1-2-3, close."

**Data model:** None. Pure event listeners.

**Effort:** ~20 min. One `useEffect` with a `keydown` listener, a small overlay component.

---

### GG3: Data Export & Import

**The blind spot:** The app stores all data in a single server-side JSON file. There is no way for users to back up, migrate, or inspect their data. No prior proposal addresses data portability or sovereignty.

**What it does:**
- **Export:** A button in the header that downloads `habit-garden-backup-YYYY-MM-DD.json` containing the full `{habits, logs}` object.
- **Import:** A file input that reads a JSON file, validates its shape, and merges or replaces the current data (user chooses).

**Why it matters:** Data loss destroys trust. A user who's tracked 6 months of habits and loses them won't come back. Export/import is table-stakes for any personal data app, and no proposal mentions it.

**Data model:** None new. Uses existing data shape. Two new API endpoints: `GET /api/export` and `POST /api/import`.

**Effort:** ~25 min.

---

### GG4: Completion Heatmap (GitHub-Style Year View)

**The blind spot:** The app shows a 14-day window. Users with weeks or months of data have no way to see their overall trajectory. DD3 (Day-of-Week Heat Signature) shows *which weekdays* are strong/weak. This is different: it shows *every day of the year* as a heatmap, with color intensity based on the percentage of active habits completed that day.

**What it does:** A collapsible section below the habit table showing a GitHub-style contribution graph. Each cell = one day. Color goes from empty (0%) through light (25–50%) to full (100%). Hovering shows the date and "4/5 habits completed."

**Why it matters:** The 14-day grid is too narrow for perspective. The streak pill is too fragile (resets to 0 on one miss). The heatmap shows the user's *real, cumulative effort* over time — including that the one missed day in a sea of green is insignificant. This is the visual antidote to streak anxiety that FF3 (Health Score) addresses numerically.

**Data model:** None. Computed from existing logs.

**Effort:** ~40 min. Mostly layout/CSS for the grid. The data computation is trivial.

---

## Consolidated Build Queue

This replaces ALL prior roadmaps, tier lists, and "pick from" menus. It's a numbered sequence. Build them in order.

### Tier 1: Ship This Week (~80 min)

These are small, high-impact, frontend-only. No excuses.

| # | Feature | Source | Min | Why |
|---|---------|--------|-----|-----|
| 1 | **Velocity Indicator** | CC4 | 25 | Arrow (↑→↓) next to streak showing 7-day trend vs prior 7 days. Recommended as #1 by the last 4 reviews. The ice-breaker. |
| 2 | **Keyboard Quick-Log** | GG2 | 20 | Power-user speed. Number keys toggle today's habits. |
| 3 | **Anchor Statement** | C3 | 10 | One "why" text field per habit. `Habit.anchor?: string`. Outsized emotional value for 10 min of work. |

**Velocity Indicator implementation** (from Dec 9 spec, confirmed correct):

`src/utils.ts` — add:
```ts
export function getVelocity(dates: string[], today: string): 'up' | 'flat' | 'down' {
  const last7 = generatePastNDays(7, today)
  const prior7Start = new Date(today)
  prior7Start.setDate(prior7Start.getDate() - 7)
  const prior7 = generatePastNDays(7, prior7Start.toISOString().slice(0, 10))
  const recentCount = last7.filter(d => dates.includes(d)).length
  const priorCount = prior7.filter(d => dates.includes(d)).length
  if (recentCount > priorCount) return 'up'
  if (recentCount < priorCount) return 'down'
  return 'flat'
}
```

`src/components/HabitRow.tsx` — next to streak pill:
```tsx
const velocity = getVelocity(dates, today)
const arrow = velocity === 'up' ? '↑' : velocity === 'down' ? '↓' : '→'
// <span className={`velocity velocity-${velocity}`}>{arrow}</span>
```

`src/App.css`:
```css
.velocity { font-weight: 600; margin-left: 6px; }
.velocity-up { color: #22c55e; }
.velocity-flat { color: #94a3b8; }
.velocity-down { color: #f59e0b; }
```

**Keyboard Quick-Log implementation:**

`src/hooks/useKeyboardShortcuts.ts` — new file:
```ts
import { useEffect } from 'react'

export function useKeyboardShortcuts(
  habitIds: string[],
  today: string,
  onToggle: (habitId: string, date: string) => void,
) {
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement
          || e.target instanceof HTMLTextAreaElement) return
      const n = parseInt(e.key, 10)
      if (n >= 1 && n <= 9 && n <= habitIds.length) {
        onToggle(habitIds[n - 1], today)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [habitIds, today, onToggle])
}
```

`src/App.tsx` — add the hook call:
```tsx
useKeyboardShortcuts(
  habits.map(h => h.id),
  today,
  toggle,
)
```

### Tier 2: Ship This Month (~90 min)

| # | Feature | Source | Min | Why |
|---|---------|--------|-----|-----|
| 4 | **Manual Habit Ordering** | FF1 | 25 | Users need this by day 2. `Habit.sortOrder?: number`. Up/down buttons. |
| 5 | **Data Export/Import** | GG3 | 25 | Data trust. Download/upload JSON. |
| 6 | **Undo Toast** | FF2 | 30 | Safety net for accidental taps. Gmail-style "Undo" in toast. |
| 7 | **Anti-Habits** | EE2 | 10 | Add `'avoid'` to the Frequency type. Track days you *didn't* do something. One enum value. |

### Tier 3: Next Quarter (~120 min)

| # | Feature | Source | Min | Why |
|---|---------|--------|-----|-----|
| 8 | **Per-Habit Health Score** | FF3 | 30 | Composite 0–100 score that survives missed days. |
| 9 | **Completion Heatmap** | GG4 | 40 | GitHub-style year view. Visual proof of cumulative effort. |
| 10 | **Habit Stacking** | GG1 | 30 | Dependency links between habits. Structural, not decorative. |
| 11 | **Day-of-Week Heat Signature** | DD3 | 35 | "You never exercise on Wednesdays" — actionable pattern insight. |

### Parked

Everything else from the 148-proposal catalog. The 11 items above are the entire active backlog. Nothing else gets built until these ship.

---

## Repo Hygiene

The repo has 55 `.md` planning files. Recommendation: move all `FEATURE_*.md`, `FEATURES_*.md`, `ROADMAP.md`, and `FEATURE_PLAN.md` into `docs/archive/` after committing this file. Keep only `README.md` and this file at root.

---

## What's Different About This Document

| Prior reviews | This review |
|---|---|
| "Pick 2–3 from this tier" | Numbered queue, build in order |
| 5–6 proposals per review | 4 proposals, each targeting a genuinely unaddressed dimension |
| Implementation specs in separate sections | Specs inline in the build queue |
| Proposals optimize for conceptual novelty | Proposals optimize for practical gaps (keyboard, data portability, relationships, overview) |
| Each review acknowledges planning debt, then adds to it | This review is the last planning document. The next commit should be code. |

---

*Proposals: GG1–GG4 (4 new). Total catalog: 152 proposals across 32 series. Shipped: 0. Build queue: 11 items. Next action: implement Velocity Indicator (item #1, ~25 min).*
