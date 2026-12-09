# Habit Garden — Feature Review & Build Plan
## December 9, 2026

**Status:** ~1,315 lines of application code, 40 planning documents (~15,000+ lines), 145+ proposals across 30 series (A–EE), **0 features shipped**.

---

## Diagnosis

This project has produced 11 lines of planning for every 1 line of code. Each review acknowledges this. Each review adds 5 more proposals. This is document #41.

The proposals are excellent — well-reasoned, grounded in behavioral science, properly scoped. The problem isn't proposal quality. The problem is that every document presents a menu of 5+ options, creating choice paralysis. This document does three things differently:

1. **3 proposals, not 5.** Breaking the inflation pattern.
2. **Under 200 lines.** Breaking the 400–800 line document pattern.
3. **Exact build order.** Not "pick 2–3 from this tier" — a numbered queue.

---

## 3 New Proposals (FF-series)

These target practical UX gaps that 145 prior proposals overlooked because they optimized for conceptual novelty over daily usability.

### FF1: Manual Habit Ordering

**The gap:** Every proposal adds new data dimensions, visualizations, or psychological mechanics. None addresses the fact that **users cannot rearrange their habit list.** Habits are fixed in reverse-creation order. A user who creates "Evening read" before "Morning meditation" sees them in the wrong order every day, forever.

**What it does:** Each habit gets a `sortOrder` integer. Up/down arrow buttons on each row (or drag handles) let users manually reorder. The list respects this order instead of creation date.

**Why 145 proposals missed it:** It's boring. No behavioral science citation. No novel interaction pattern. But it's something actual users would need on day 2 of using the app, and no proposal addresses it.

**Data model:** `Habit.sortOrder?: number` (default: index at creation time). One new server field.

**Effort:** ~25 min.

---

### FF2: Undo Toast (Reversible Actions)

**The gap:** Every action in the app is immediate and irreversible at the UI level. Toggle a day cell by accident? No recovery. Archive a habit? Hope you meant it. The optimistic update pattern fires the API call instantly. The only "undo" is the automatic rollback on API failure — which never fires under normal conditions.

**What it does:** After any destructive or significant action (toggle, archive, delete), a toast appears: "Habit archived. **Undo**" that persists for 5 seconds. Clicking "Undo" reverses the action before or after the API call completes. This is the Gmail/Slack undo pattern — standard UX that the app lacks.

**Why 145 proposals missed it:** Same as FF1 — it's infrastructure, not a feature with behavioral science backing. But accidental taps on mobile-sized day cells are a real usability hazard, and undo is the standard mitigation.

**Data model:** None. Pure frontend state management (delay API call or issue a compensating call).

**Effort:** ~30 min.

---

### FF3: Per-Habit Health Score (Composite Metric)

**The gap:** The streak pill shows one dimension: consecutive completions. Break a 50-day streak by missing one day, and it reads "0 days" — demoralizing and misleading. Habit Weather (EE1) proposes a *global* ambient indicator. No proposal provides a *per-habit* composite health metric that survives a single missed day.

**What it does:** A small colored bar or badge next to each habit showing a 0–100 score computed from:
- Completion rate, last 30 days (40% weight)
- Current streak relative to best streak (20% weight)
- Trend: last 7 days vs. prior 7 days (20% weight)
- Consistency: standard deviation of weekly rates (20% weight)

The score tells the real story: "Your streak is 0 (missed yesterday) but your Health is 84 (strong month overall)." This directly counters the #1 psychological failure mode of streak-based trackers — the all-or-nothing collapse after a single miss.

**Why it's different:** Velocity Indicator (CC4) shows trend direction only (↑/→/↓). Weather (EE1) is global, not per-habit. Health Score combines four dimensions into one per-habit number that's resilient to single-day misses.

**Data model:** None. Pure computation on existing logs.

**Effort:** ~30 min.

---

## The Build Queue

Not tiers to "pick from." A numbered sequence. Build #1 first. Then #2. Then #3. Skip nothing.

| # | Feature | Source | Effort | Backend? | Why This Position |
|---|---------|--------|--------|----------|-------------------|
| 1 | **Completion Velocity Indicator** | CC4 | ~25 min | No | Recommended as #1 by the last 3 reviews. Break the zero-features-shipped cycle. |
| 2 | **Habit Weather** | EE1 | ~20 min | No | Highest novelty-to-effort ratio. One function + 5 lines of JSX. |
| 3 | **Anchor Statement** | C3 | ~10 min | 1 field | One "why" text field per habit. 10 min for outsized emotional impact. |
| 4 | **Manual Habit Ordering** | FF1 | ~25 min | 1 field | Basic UX gap. Users need this by day 2. |
| 5 | **Anti-Habits** | EE2 | ~25 min | 1 line | One enum value opens quitting-behavior tracking. |
| 6 | **Retirement Ceremony** | EE4 | ~30 min | No | Enhances existing archive flow. No new flows. |
| 7 | **Undo Toast** | FF2 | ~30 min | No | Safety net for accidental actions. Standard UX pattern. |
| 8 | **Per-Habit Health Score** | FF3 | ~30 min | No | Resilient metric that survives missed days. |
| 9 | **Day-of-Week Heat Signature** | DD3 | ~35 min | No | Actionable insight from existing data. |
| 10 | **Today View** | I3 | ~15 min | No | "What's left?" instead of "what did I do?" |

**Items 1–3:** ~55 min. The minimum to break the cycle and differentiate the app.
**Items 1–5:** ~105 min. A meaningfully better product.
**Items 1–10:** ~245 min (~4 hours). A complete transformation.

### Parked

Everything else from the 145-proposal catalog. Build from the queue above first. Revisit after items 1–10 ship.

---

## Implementation Spec for #1 (Velocity Indicator)

So the next session can start coding immediately instead of re-reading proposals:

**File: `src/utils.ts`** — Add:
```typescript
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

**File: `src/components/HabitRow.tsx`** — Next to the streak pill, add:
```tsx
const velocity = getVelocity(dates, today)
const arrow = velocity === 'up' ? '↑' : velocity === 'down' ? '↓' : '→'
const arrowClass = `velocity-${velocity}`
// Render: <span className={arrowClass}>{arrow}</span>
```

**File: `src/App.css`** — Add:
```css
.velocity-up { color: #22c55e; }
.velocity-flat { color: #94a3b8; }
.velocity-down { color: #f59e0b; }
```

That's the entire feature. ~25 minutes. **Build this next.**

---

## Repo Cleanup Recommendation

Move all 40 planning `.md` files (except `README.md` and this file) into `docs/archive/`. The codebase should be code-first, not planning-first.

---

*Proposals: FF1–FF3 (3 new). Total catalog: 148 proposals across 31 series. Shipped: 0. This document's ask: build CC4 now.*
