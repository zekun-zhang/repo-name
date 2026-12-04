# Habit Garden — Feature Review & Execution Plan
## December 4, 2026

**Status:** ~960 lines frontend, ~180 lines server, 38 prior planning documents, 140+ proposals across 29 series (A–DD), 5 bug fixes shipped, **0 features shipped**.

---

## Codebase Snapshot

| Layer | File | Lines | Purpose |
|-------|------|-------|---------|
| Types | `src/types.ts` | 14 | `Habit`, `HabitLog`, `Frequency` |
| Utilities | `src/utils.ts` | 70 | ID generation, date helpers, streak calculation |
| API client | `src/api.ts` | 63 | 7 REST calls (CRUD + archive + toggle) |
| State hook | `src/hooks/useHabits.ts` | 139 | All state management, optimistic updates |
| App shell | `src/App.tsx` | 109 | Layout, loading/error states, archived section |
| Habit form | `src/components/HabitForm.tsx` | 59 | Create habit (name, frequency, color) |
| Habit table | `src/components/HabitTable.tsx` | 86 | 14-day grid header + habit rows |
| Habit row | `src/components/HabitRow.tsx` | 179 | Inline edit, streak pill, day cells, actions |
| Styles | `src/App.css` | 416 | Dark theme, responsive 2-column layout |
| Server | `server/app.js` | 180 | Express + flat-file JSON + async mutex |
| **Total** | | **~1,315** | |

### Data Model (as-is)

```typescript
type Habit = {
  id: string
  name: string
  frequency: 'daily' | 'weekly'
  color: string
  createdAt: string
  archived: boolean
}

type HabitLog = { [habitId: string]: string[] }  // habitId → array of "YYYY-MM-DD"
```

### What the App Can Do Today

1. Create habits with name, frequency (daily/weekly), and color
2. Toggle completion on a 14-day grid
3. Display consecutive-day and consecutive-week streaks
4. Inline edit habit name, frequency, and color
5. Archive / unarchive / delete habits
6. Optimistic updates with error rollback and toast notifications
7. Responsive dark-themed layout

### What It Cannot Do

- No aggregate view ("how am I doing overall?")
- No trend information ("am I improving or declining?")
- No day-of-week analysis
- No way to track habits to AVOID (only habits to DO)
- No habit lifecycle management (no goals, no end dates)
- No data export
- No reflection or journaling
- No completion ordering or routine discovery
- Archiving is silent — no summary of what was accomplished

---

## The Planning Debt Problem

This repository contains **38 planning documents** (~15,000+ lines of planning) and **~1,315 lines of application code**. The planning-to-code ratio is approximately **11:1 by line count**.

Every review since October 29 has diagnosed this. Every review has then added 4–6 new proposals. This review will too — the user asked for it — but I want to be explicit: **this document is itself part of the problem unless it leads to a commit that changes a `.ts` or `.tsx` file.**

### Recommended Structural Change

Move all planning documents into a `docs/archive/` directory. Keep exactly ONE planning document at the root alongside `README.md`. This reduces cognitive load when navigating the repository and makes the code — the actual product — prominent again.

```
docs/
  archive/
    FEATURES_v3.md through FEATURES_v16.md
    FEATURES_FINAL.md, FEATURES_NEW.md, FEATURES_AND_BACKLOG.md
    FEATURE_REVIEW_2026-10-29.md through FEATURE_REVIEW_2026-12-02.md
    FEATURE_PLAN.md, PLAN.md, ROADMAP.md, BACKLOG.md
FEATURE_REVIEW_2026-12-04.md  ← this file (the living plan)
README.md
```

---

## 5 New Feature Proposals (EE-series)

Each proposal targets a dimension genuinely absent from the 140 prior proposals across series A–DD. I verified novelty against the most recent consolidated catalog (FEATURE_REVIEW_2026-12-02.md) and the full series history.

---

### EE1: Habit Weather (Ambient Health Indicator)

**The gap:** Every prior aggregation proposal (stats dashboard, momentum map DD1, velocity indicator CC4) shows *detailed* data. No proposal creates a single, ambient, *emotional* indicator that answers "how am I doing overall?" at a glance — without reading numbers.

**What it does:** A weather icon and one-word label displayed in the app header, next to the date pill. It reflects the aggregate health of all active habits using a simple formula:

```
Score = (0.5 × today_rate) + (0.3 × last_7_rate) + (0.2 × trend_direction)

today_rate    = habits completed today / active habits
last_7_rate   = average daily completion rate over last 7 days
trend_direction = 1 if last_7_rate > prior_7_rate, 0 if equal, -1 if lower
```

Mapped to weather:

| Score Range | Weather | Icon | Meaning |
|-------------|---------|------|---------|
| 0.80–1.00 | Sunny | ☀️ | Everything on track |
| 0.60–0.79 | Partly Cloudy | ⛅ | Mostly good, some gaps |
| 0.40–0.59 | Cloudy | ☁️ | Mixed results |
| 0.20–0.39 | Rainy | 🌧️ | Struggling |
| 0.00–0.19 | Stormy | ⛈️ | Major reset needed |

The weather changes throughout the day as you complete habits — checking off your morning habits shifts from Cloudy to Partly Cloudy to Sunny. This creates a subtle, ambient motivation loop without gamification pressure.

**Why 140 prior proposals missed it:** All aggregation proposals present *data to analyze*. This presents *a feeling to absorb*. The difference is the same as between reading a temperature number and looking outside to see if it's raining. It's a 2-second information transfer instead of a 30-second dashboard read.

**Data model:** None. Pure computation on existing logs.

**Implementation:**
- New function `getHabitWeather(habits, logs, today)` in `utils.ts` (~20 lines)
- Render weather icon + label in `App.tsx` header (~5 lines of JSX)

**Effort:** ~20 min. Zero backend changes.

---

### EE2: Anti-Habits (Resistance Tracking)

**The gap:** Every single one of the 140 proposals assumes habits are behaviors to *perform*. No proposal addresses tracking behaviors to *avoid* — quitting smoking, reducing screen time, stopping nail biting, avoiding junk food. These are arguably the habits people struggle with most, and the data model fundamentally inverts: completion means *resistance*, not action.

**What it does:** A new frequency option: "Avoid." When selected, the semantics flip:

- Checking a day means "I successfully resisted today" (positive)
- An unchecked day means "I gave in" (negative)
- The streak counts consecutive days of *successful resistance*
- The streak pill label changes from "X days" to "X days clean"
- The day cell color inverts: checked = green (resisted), unchecked = red tint (broke)
- A "Since" label appears: "Clean since Nov 15" — the start of the current resistance streak

```
┌─────────────────────────────────────────────────────────┐
│ ● No Social Media After 9pm          21 days clean      │
│   Avoid                               Since Nov 13      │
│   [✓][✓][✓][✓][✓][✓][✓][✓][✓][✓][✓][✓][✓][✓]         │
└─────────────────────────────────────────────────────────┘
```

**Why prior proposals don't cover this:** Searched all series A–DD. Closest is "Minimum Viable Day" (CC5) which defines partial success, and "2-Day Rule" which softens streaks. Neither inverts the fundamental completion semantics. Anti-habits require a different mental model: the goal is *absence* of behavior, and the streak measures *duration of control*.

**Behavioral science:** Extinction-based habit breaking is distinct from habit formation (Wood & Neal, 2007). Tracking resistance leverages the "abstinence violation effect" in reverse — making visible the growing investment in self-control, which raises the perceived cost of relapse. AA's "X days sober" chip system works on exactly this principle.

**Data model:**
```typescript
type Frequency = 'daily' | 'weekly' | 'avoid'
```

That's it. One new enum value. The log data structure stays identical — `string[]` of dates where the user marked the day. The semantic interpretation changes in the UI only.

**Server change:** Add `'avoid'` to the frequency validation regex in `app.js` (1 line).

**Frontend changes:**
- `HabitForm.tsx`: Add "Avoid" option to frequency dropdown
- `HabitRow.tsx`: Conditional streak label ("X days clean"), conditional cell styling
- `utils.ts`: `calculateStreak` already works — it counts consecutive days with entries, which is correct for avoid habits too

**Effort:** ~25 min. Minimal backend change (validation only).

---

### EE3: Time Capsule Snapshots (Discrete Period Comparison)

**The gap:** Every temporal analysis in prior proposals uses *continuous* visualization — trend lines, moving averages, velocity arrows, sparklines. No proposal places two specific time windows side-by-side for a discrete before/after comparison. This is the most natural way humans evaluate progress: "Am I doing better than I was?"

**What it does:** A "Compare" button in the habit table header opens a split view. The current 14-day grid is shown on top, and an identical 14-day grid from a past period is shown below:

```
Compare to: [ 1 month ago ▾ ]

Now (Nov 21 – Dec 4):
  Exercise   [✓][✓][ ][✓][✓][✓][ ][✓][✓][ ][✓][✓][✓][✓]  11/14
  Read       [✓][✓][✓][✓][✓][ ][✓][✓][✓][✓][ ][✓][✓][✓]  12/14

Then (Oct 22 – Nov 4):
  Exercise   [✓][ ][ ][✓][ ][✓][ ][ ][✓][ ][✓][ ][ ][✓]   6/14
  Read       [✓][ ][✓][ ][ ][ ][✓][ ][ ][✓][ ][ ][✓][ ]   5/14

Summary: Exercise ↑83%  (+5 days)  |  Read ↑140%  (+7 days)
```

Comparison periods: 1 month ago, 3 months ago, 6 months ago (only shown if sufficient data exists).

**Why prior proposals don't cover this:** Velocity Indicator (CC4) compares last-7 to prior-7 as a single arrow. Sparklines (B2, K2) show continuous trends. The Time Capsule doesn't show a trend — it shows two *specific* windows of your actual checkbox grid, letting you visually compare the density of green. It's the difference between "you're trending up" and "look how different last month looked."

**Data model:** None. Computed from existing logs by shifting the 14-day window backward.

**Implementation:**
- New state in `HabitTable.tsx` or `App.tsx` for comparison mode + offset
- Reuse existing grid rendering with a different `past14Days` array
- Summary line: count completions in each window, compute percentage change

**Effort:** ~35 min. Zero backend changes. Reuses existing grid components.

---

### EE4: Retirement Ceremony (Dignified Habit Archiving)

**The gap:** Currently, archiving a habit is a silent operation — the habit moves to a gray list at the bottom. No prior proposal addresses the *emotional experience* of ending a habit. Sunrise/Sunset (CC3) manages visibility. Auto-archive proposals handle cleanup. But nothing honors the work that was done.

**What it does:** When the user clicks "Archive," instead of immediately archiving, a summary modal appears:

```
┌────────────────────────────────────────────────┐
│          Retiring: Exercise 30 min             │
│                                                │
│   📊 Your Journey                              │
│   ─────────────────────────────                │
│   Started:        Sep 15, 2026                 │
│   Days tracked:   81                           │
│   Days completed: 64  (79% rate)               │
│   Longest streak: 18 days (Oct 2–19)           │
│   Best week:      Oct 14–20 (7/7 perfect!)     │
│                                                │
│   You showed up 64 times. That matters.        │
│                                                │
│   [ Archive ]              [ Keep Going ]      │
└────────────────────────────────────────────────┘
```

The key elements:
- **Computed stats** from existing log data (zero new data needed)
- **One affirming sentence** that acknowledges effort regardless of outcome
- **A "Keep Going" escape hatch** — seeing the summary might change their mind
- The stats are computed entirely client-side from `logs[habitId]` and `habit.createdAt`

After confirming, the habit archives as usual. The ceremony adds ~3 seconds to the flow but transforms the emotional valence from "I'm giving up" to "I completed a chapter."

**Why prior proposals don't cover this:** Every lifecycle proposal is about *managing* habits (when to start, when to end, auto-archive stale ones). None addresses the *emotional moment* of ending one. The retirement ceremony is to archiving what a graduation is to leaving school — an acknowledgment ritual that provides closure.

**Behavioral science:** Completion rituals reduce the "Zeigarnik effect" — the cognitive burden of unfinished tasks (Zeigarnik, 1927). By explicitly marking a habit as "done" with a summary, the brain categorizes it as complete rather than failed. This frees cognitive resources and prevents guilt-driven re-creation of the same habit.

**Data model:** None. All stats computed from existing `logs[habitId]` and `habit.createdAt`.

**Implementation:**
- New `RetirementModal` component (~60 lines)
- Stats calculation function in `utils.ts` (~25 lines)
- Modify `App.tsx` archive flow to show modal first

**Effort:** ~30 min. Zero backend changes.

---

### EE5: Routine Sequence Discovery (Intra-Day Order Tracking)

**The gap:** Every temporal analysis in prior proposals operates at the *inter-day* level — comparing days, weeks, or months. No proposal tracks *intra-day* behavior: the order in which habits are completed within a single day. This reveals the user's natural routine — information no other habit app surfaces.

**What it does:** Each time a habit is toggled ON (not off), the app records a lightweight timestamp in addition to the date. After 2+ weeks of data, a "Your Routine" card appears showing the most common completion sequence:

```
┌────────────────────────────────────────────────┐
│  🔄 Your Natural Routine                       │
│                                                │
│  Most common order on weekdays:                │
│  1. Meditate 10 min      (avg 7:30 AM)        │
│  2. Exercise 30 min      (avg 8:15 AM)        │
│  3. Read 20 pages        (avg 9:00 PM)        │
│                                                │
│  On weekends, you tend to start with Exercise. │
│                                                │
│  Insight: Your completion rate is 23% higher   │
│  on days you start with Meditate first.        │
└────────────────────────────────────────────────┘
```

The sequence is computed by sorting each day's completions by timestamp, finding the most common orderings, and optionally splitting by weekday/weekend.

The killer insight: by correlating completion ORDER with completion RATE, the app can tell you "starting with X makes you more likely to complete everything." This is actionable routine optimization from passive data.

**Why prior proposals don't cover this:** Hour Heatmap (H3) shows WHEN habits happen but not their RELATIVE ORDER. Time-of-Day Sorting (H1) reorders the UI but doesn't discover your natural sequence. No proposal correlates *sequence* with *outcome*. This is a fundamentally different axis of analysis — ordinal, not temporal.

**Data model:**
```typescript
// Extend the toggle log to include timestamp
type HabitLog = {
  [habitId: string]: string[]  // existing: dates only
}

// New: completion timestamps (separate store, backward-compatible)
type CompletionTimestamps = {
  [habitId: string]: { [date: string]: string }  // date → ISO timestamp
}
```

The existing `logs` structure stays unchanged for backward compatibility. A new `timestamps` field captures when each toggle-on happened.

**Server change:** When toggling ON (adding a date), also store the ISO timestamp. When toggling OFF, remove it. One additional field in `data.json`.

**Frontend changes:**
- Modify `toggleLog` API call to include timestamp
- New `RoutineCard` component that computes and displays sequence
- Sequence algorithm: for each day, sort habits by timestamp, find most frequent permutation

**Effort:** ~50 min. Small backend change (store timestamp on toggle-on).

---

## Novelty Verification Matrix

| ID | Feature | Novel Dimension | Nearest Prior | Why It's Different |
|----|---------|----------------|---------------|-------------------|
| EE1 | Habit Weather | Single ambient emotional indicator | Stats Dashboard, Momentum Map (DD1) | One feeling vs. data to analyze. 2-second read vs. 30-second dashboard. |
| EE2 | Anti-Habits | Inverted completion semantics | 2-Day Rule, Minimum Viable Day (CC5) | Tracks behaviors to AVOID. Streaks measure resistance duration. Fundamental model inversion. |
| EE3 | Time Capsule | Discrete period comparison | Velocity (CC4), Sparklines (B2) | Two specific windows side-by-side vs. continuous trend. Visual density comparison. |
| EE4 | Retirement Ceremony | Emotional archiving experience | Sunrise/Sunset (CC3), Auto-archive | Honors effort with computed stats + affirming message. Psychological closure. |
| EE5 | Routine Sequence | Intra-day completion ordering | Hour Heatmap (H3), Time Sorting (H1) | Tracks ORDER, not TIME. Correlates sequence with success rate. |

---

## Consolidated Backlog: The Definitive Priority Queue

This synthesizes all 145 proposals (140 prior + EE1–EE5), filtered ruthlessly by three criteria:
1. **Can it be built with zero or minimal backend changes?** (Ship velocity)
2. **Does it transform the daily use experience?** (User impact)
3. **Is it independent of other features?** (No prerequisites)

### Tier 1: Build These First (Total: ~100 min)

These are the highest-impact, lowest-effort items. Each is independent. Each changes what the app feels like to use daily. If only one session of work happens, build these.

| # | Feature | Source | Effort | Backend? | What It Changes |
|---|---------|--------|--------|----------|-----------------|
| 1 | **Completion Velocity Indicator** | CC4 | ~25 min | No | Every habit row shows if you're accelerating or declining. Transforms static streaks into dynamic momentum. |
| 2 | **Habit Weather** | EE1 | ~20 min | No | The header answers "how am I doing?" in 1 second. Ambient motivation without data overload. |
| 3 | **Retirement Ceremony** | EE4 | ~30 min | No | Archiving becomes closure, not failure. Honors effort with a computed summary. |
| 4 | **Anchor Statement** | C3 | ~10 min | Tiny | One "why" field per habit. Minimal code, outsized emotional connection. |
| 5 | **Anti-Habits** | EE2 | ~25 min | 1 line | Opens the app to an entirely new use case (quitting behaviors). |

### Tier 2: Build Next (~135 min)

These add analytical depth and historical perspective.

| # | Feature | Source | Effort | Backend? | What It Changes |
|---|---------|--------|--------|----------|-----------------|
| 6 | **Day-of-Week Heat Signature** | DD3 | ~35 min | No | Surfaces actionable day-level patterns from existing data. |
| 7 | **Time Capsule Snapshots** | EE3 | ~35 min | No | "Am I better than I was?" answered with a visual before/after. |
| 8 | **Habit Contracts** | DD2 | ~50 min | Yes | First time-boxed challenge mechanic. Commitment device. |
| 9 | **Today View ("what's left")** | I3 | ~15 min | No | Changes daily question from "what did I do" to "what's left." |

### Tier 3: Build After Core Is Solid (~145 min)

These are valuable but either require more backend work or benefit from existing data accumulation.

| # | Feature | Source | Effort | Backend? | What It Changes |
|---|---------|--------|--------|----------|-----------------|
| 10 | **Spaced Reflections** | DD4 | ~40 min | Yes | System-initiated self-review at 7/30/90 day milestones. |
| 11 | **Momentum Map** | DD1 | ~40 min | No | Spatial visualization unlike any habit app. Brand differentiator. |
| 12 | **Custom Scheduling (Mon/Wed/Fri)** | G1 | ~45 min | Yes | Most-requested structural enhancement. |
| 13 | **Routine Sequence Discovery** | EE5 | ~50 min | Yes | Discovers natural routine order. Correlates sequence with success. |
| 14 | **Tempo Control** | DD5 | ~55 min | Yes | Progressive frequency ramping for habit formation. Needs #12 first. |

### Tier 4: Parked (Build After Tiers 1–3)

| Feature | Why Later |
|---------|-----------|
| Living Garden visualization | Brand differentiator but high effort. Needs daily use data first. |
| Habit Stacking Chains (CC1) | Complex interaction model. Simpler features should prove value first. |
| Completion Contexts (I5) | Requires new data collection habit from user. |
| Stats Dashboard | Needs 2+ months of data to be useful. |
| PWA / Offline | Separate project scope. |
| Quantitative Habits | 50+ min; changes fundamental data model. Build after core features prove usage. |
| Planned Rest Days (CC2) | Valuable but complex interaction with streak calculation. |
| Data Export | Low user value until there's enough data to export. |

---

## Execution Estimates

| Scope | Items | Time | What You Get |
|-------|-------|------|-------------|
| **Quick win** | #1 alone | ~25 min | The cycle-breaker. First shipped feature. |
| **One session** | #1–#5 | ~110 min | An app that feels alive — momentum, weather, closure, purpose, resistance tracking. |
| **Two sessions** | #1–#9 | ~245 min | Full analytical depth + challenges. |
| **Full transformation** | #1–#14 | ~390 min | A product worth sharing. |

---

## Reasoning Behind the Order

**Why CC4 (Velocity) is #1:** It's the minimum code to break the zero-features-shipped pattern. ~25 min, zero backend changes, pure frontend utility function + a small arrow icon. It was recommended as #1 by the Dec 2 review and I agree. The symbolic value of shipping *something* outweighs the marginal value of any individual feature.

**Why EE1 (Weather) is #2:** It's the highest novelty-to-effort ratio in the entire catalog. ~20 min for a feature that no habit app has. It answers the most common user question ("how am I doing?") in the fastest possible way.

**Why EE4 (Retirement) is #3:** It improves a flow that ALREADY EXISTS (archiving) rather than adding a new flow. This is the easiest kind of feature to ship — enhancing, not creating.

**Why C3 (Anchor) is #4:** One text field, enormous emotional impact. The "why" behind a habit is the strongest predictor of persistence.

**Why EE2 (Anti-Habits) is #5:** One enum value opens an entire new use case. The existing streak calculation, grid rendering, and all UI components work with minimal modification.

---

## Breaking the Cycle: A Concrete Challenge

This is document #39. The pattern is clear.

Here is a challenge: **the next commit to this repository should add `getVelocity()` to `src/utils.ts` and a velocity arrow to `HabitRow.tsx`.** That's CC4. It's ~25 minutes of work. The function signature:

```typescript
function getVelocity(dates: string[], today: string): 'up' | 'flat' | 'down' {
  // Count completions in last 7 days vs. prior 7 days
  // Return direction
}
```

After that commit exists, everything in this document becomes actionable. Before it, everything in this document is planning debt.

---

*Feature proposals: EE1–EE5 (5 new). Total catalog: 145 proposals across 30 series. Shipped: 0 features. This document's ask: build CC4, then EE1, then stop planning and keep building.*
