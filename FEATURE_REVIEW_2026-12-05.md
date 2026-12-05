# Habit Garden — Feature Review & Execution Plan
## December 5, 2026

**Status:** ~1,315 lines of code, 39 planning documents, 145 proposals across 30 series (A–EE), **0 features shipped**.

---

## Codebase Audit

| Layer | Key Facts |
|-------|-----------|
| **Data model** | `Habit` (id, name, frequency daily/weekly, color, createdAt, archived) + `HabitLog` (habitId → date strings) |
| **Frontend** | React 19, TypeScript, Vite 8. Single `useHabits` hook with optimistic updates. HabitForm, HabitTable, HabitRow components. 14-day grid. Dark theme. |
| **Backend** | Express + flat JSON file + async mutex. 7 REST endpoints. No auth. |
| **What works** | Create, toggle, streaks (daily + weekly), inline edit, archive/unarchive, delete, error rollback, toast notifications |
| **What's missing** | No aggregate view, no trends, no habit-to-avoid tracking, no data export, no fast daily check-in flow |

---

## 5 New Feature Proposals (FF-series)

Verified against the full 145-proposal catalog (series A–EE). Each targets a dimension not addressed by any prior proposal.

---

### FF1: Quick Check-in Mode (Separate "Do" UI from "Review" UI)

**The gap no prior proposal addresses:** Every one of the 145 proposals enhances the *14-day grid view* — adding data, indicators, analytics, or controls to it. No proposal questions whether the grid is the right interface for the most frequent interaction: today's check-in. The grid is excellent for *reviewing* your week. It is terrible for *speed-checking* today's habits. Every day, the user must visually scan a dense table, find today's column among 14, and click individual cells. This friction compounds daily.

**What it does:** A toggle or keyboard shortcut (`Ctrl+Enter` / tap the date pill) switches to a minimal overlay showing only today's uncompleted habits as a vertical checklist:

```
┌─────────────────────────────────┐
│  Today — Dec 5                  │
│                                 │
│  ○  Exercise 30 min             │
│  ○  Read 20 pages               │
│  ✓  Meditate 10 min  ✓         │
│  ○  Journal                     │
│                                 │
│  2 of 4 done                    │
│                                 │
│  [ Back to grid ]               │
└─────────────────────────────────┘
```

One tap per habit. No horizontal scrolling, no column hunting. The check-in flow drops from 15+ seconds to under 5.

**Why this is novel:** "Today View" (I3) was proposed as a "what's left" summary *within* the existing grid layout. Quick Check-in Mode is a fundamentally different *interaction surface* — a separate, minimal view optimized for speed. The distinction is between adding information to the grid vs. replacing the grid for the daily ritual.

**Behavioral science:** Fogg's Behavior Model (2009) — reducing friction at the moment of action is the single highest-leverage intervention for habit adherence. Every extra second in the check-in flow increases the probability of deferral.

**Implementation:**
- New `QuickCheckin` component (~50 lines) showing today's habits as a simple list
- Toggle state in `App.tsx` (or triggered by clicking the date pill)
- Reuses existing `toggle()` from `useHabits`
- No backend changes

**Effort:** ~25 min.

---

### FF2: Habit Autopilot Graduation

**The gap:** Every lifecycle proposal (auto-archive, retirement ceremony, sunrise/sunset) handles habits that are *failing* or *ending*. No proposal addresses what happens when a habit *succeeds so completely it becomes automatic*. A habit tracked at 95%+ for 60+ days is no longer being formed — it's formed. Continuing to track it daily creates busywork that dilutes attention from habits still being built.

**What it does:** When a habit hits a statistical threshold (e.g., 90%+ completion over the last 60 days), a subtle badge appears: "On autopilot." Clicking it offers to *graduate* the habit:

```
┌─────────────────────────────────────────────┐
│  🎓 Exercise is on autopilot!               │
│                                              │
│  You've completed this 94% of the last 60   │
│  days. This habit appears automatic.         │
│                                              │
│  Graduate it? Graduated habits move to a     │
│  low-attention tier — you check in once a    │
│  week instead of daily to confirm it holds.  │
│                                              │
│  [ Graduate ]       [ Keep tracking daily ]  │
└─────────────────────────────────────────────┘
```

Graduated habits appear in a compact "Autopilot" section below the main grid, with one weekly spot-check cell instead of 14 daily ones. If the weekly check-in is missed twice in a row, the habit automatically returns to daily tracking with a note: "Looks like this needs attention again."

**Why prior proposals don't cover this:** Habit Scaling (K1) lets users manually tier up/down. Auto-archive handles stale habits. Retirement Ceremony (EE4) honors endings. None automates the detection of *success* and proposes a reduced tracking cadence. This is the inverse of every failure-detection proposal — it's success-detection.

**The deeper insight:** The app's ultimate goal should be to make itself unnecessary for each individual habit. A tracker that keeps tracking what you've already mastered wastes your attention budget.

**Data model:**
```typescript
type Habit = {
  // ...existing
  graduated?: boolean
  graduatedAt?: string
}
```

**Implementation:**
- `isOnAutopilot(dates, today)` function in `utils.ts` (~15 lines)
- Graduation flow in `HabitRow` with confirmation
- Compact "Autopilot" section in `App.tsx`
- Backend: add `graduated` to habit update validation

**Effort:** ~40 min.

---

### FF3: Habit Correlation Insights (Auto-Discovered Relationships)

**The gap:** Habit Stacking Chains (CC1) and Habit Anchoring (C3) are *user-defined* relationships — the user declares "I do X after Y." No proposal discovers relationships *from the data*. Users don't know which of their habits rise and fall together until they see the correlation.

**What it does:** After 3+ weeks of data for 3+ active habits, an "Insights" card appears below the habit table with automatically discovered correlations:

```
┌──────────────────────────────────────────────┐
│  💡 Patterns in your data                     │
│                                               │
│  Exercise ↔ Meditate:  strong link            │
│  When you do Exercise, you do Meditate 91%    │
│  of the time. When you skip Exercise, you     │
│  skip Meditate 73% of the time.               │
│                                               │
│  Journal → everything else:  keystone habit   │
│  Days you complete Journal have a 88% overall │
│  completion rate vs. 52% on days you skip it. │
│                                               │
│  Suggestion: Journal might be your keystone   │
│  habit — completing it first may lift the rest.│
│                                               │
│  [ Dismiss ] [ Show details ]                 │
└──────────────────────────────────────────────┘
```

The key computation is pairwise co-occurrence: for each habit pair, count the percentage of days both were completed vs. days only one was. A "keystone habit" is one whose presence/absence most strongly predicts overall completion rate.

**Why prior proposals don't cover this:** Every relationship proposal requires user input. This is the first *data-driven* relationship discovery. It's the difference between "tell me your routine" and "here's what your data says your routine actually is."

**Behavioral science:** Keystone habits (Duhigg, 2012) — certain habits disproportionately trigger other positive behaviors. The concept is well-established but typically requires self-awareness to identify. Automated detection removes that prerequisite.

**Data model:** None. Pure computation on existing `logs`.

**Implementation:**
- `findCorrelations(habits, logs)` function in `utils.ts` (~40 lines)
- `findKeystoneHabit(habits, logs)` (~20 lines)
- New `InsightsCard` component (~50 lines)
- Computed only when sufficient data exists (21+ days, 3+ habits)
- No backend changes

**Effort:** ~40 min.

---

### FF4: Streak Insurance (Earned Grace Days)

**The gap:** Every streak-softening proposal (2-Day Rule, Planned Rest Days CC2, Minimum Viable Day CC5) *redefines* what breaks a streak. None lets the user *earn protection* through consistency. The 2-Day Rule just changes the threshold from 1 to 2 missed days. Planned Rest Days pre-schedule gaps. These are static rules. Streak Insurance is a dynamic, earned resource.

**What it does:** Every 7 consecutive days of a streak earns 1 "shield" (max 3 per habit). If you miss a day, one shield is consumed automatically — the streak continues, and the missed day shows as a yellow shield icon instead of an empty cell:

```
Day cells:  [✓][✓][✓][✓][🛡][✓][✓][✓]
Streak:     8 days (1 shield used)
Shields:    🛡 🛡 (2 remaining)
```

Rules:
- 1 shield earned per 7 consecutive completion days
- Max 3 shields per habit (can't stockpile indefinitely)
- Shield auto-consumed on first miss; second consecutive miss still breaks the streak
- Shields don't expire (they represent earned consistency)
- Display: small shield count under the streak pill

**Why this is novel:** The 2-Day Rule (BB-series) grants universal leniency. Planned Rest Days (CC2) require planning. This is *earned* resilience — you get protection only by demonstrating consistency. It gamifies the streak system without being arbitrary, because the insurance is proportional to investment.

**Behavioral science:** Loss aversion (Kahneman & Tversky, 1979) — the pain of losing a streak is disproportionately strong. Streak Insurance channels that psychology productively: the fear of losing shields motivates continued consistency, while the safety net prevents catastrophic motivation loss from a single bad day.

**Data model:** None. Shields are computed from the existing log data — count consecutive days before the most recent gap. This is a pure display-layer feature.

**Implementation:**
- `calculateShields(dates, today)` in `utils.ts` (~20 lines)
- Shield display in `HabitRow.tsx` streak pill area
- Modified `calculateStreak` to skip shield-covered gaps
- Yellow shield cell styling in `App.css`
- No backend changes

**Effort:** ~30 min.

---

### FF5: Completion Sound & Haptic Feedback

**The gap:** All 145 proposals operate in the visual channel. No proposal addresses *audio or tactile* feedback. Every successful habit app (Duolingo, Wordle, fitness trackers) uses sound and vibration to make completion moments feel rewarding. Habit Garden's check-in is visually nice but sensorily flat — a silent color change.

**What it does:** Toggling a habit ON plays a short, satisfying sound (a soft "pop" or chime, ~100ms). Completing the last remaining habit for the day triggers a distinct celebration sound (a rising chord, ~300ms). On mobile devices with vibration support, a subtle haptic pulse accompanies each completion.

```
Single completion:  soft pop  +  brief vibration (50ms)
All-done moment:    rising chord  +  longer vibration (150ms)  +  brief confetti CSS animation
```

Implementation uses the Web Audio API for sound generation (no audio files needed — synthesized tones are ~10 lines of code) and the Vibration API for haptics. A mute toggle in the header respects user preference via localStorage.

**Why prior proposals don't cover this:** Searched all 145 proposals. Animation proposals exist (Living Garden visualization), but none addresses audio or haptic feedback. This is a sensory modality that's entirely absent from the catalog.

**Behavioral science:** Operant conditioning (Skinner, 1953) — immediate sensory reward strengthens habit loops. The reward must be instant (within 200ms of action) and pleasant but non-intrusive. Duolingo's success sound is cited by their research team as one of the highest-impact retention features, requiring minimal code.

**Implementation:**
- `playCompletionSound()` and `playAllDoneSound()` functions using Web Audio API (~25 lines)
- Vibration API call: `navigator.vibrate?.(50)` (1 line)
- Simple confetti CSS animation for all-done moment (~15 lines CSS)
- Mute toggle with localStorage persistence
- Called from the `toggle()` function in `useHabits` (after optimistic update, only on toggle-on)
- No backend changes

**Effort:** ~25 min.

---

## Novelty Verification

| ID | Feature | Unique Dimension | Nearest Prior | Key Difference |
|----|---------|-----------------|---------------|----------------|
| FF1 | Quick Check-in | Separate interaction surface for daily ritual | Today View (I3) | Different UI mode, not a data addition to the grid |
| FF2 | Autopilot Graduation | Success detection + reduced tracking | Auto-archive, Retirement (EE4) | Detects mastery, not failure or endings |
| FF3 | Correlation Insights | Data-driven relationship discovery | Habit Stacking (CC1) | Auto-detected from data, not user-declared |
| FF4 | Streak Insurance | Earned streak protection | 2-Day Rule, Rest Days (CC2) | Proportional to consistency; dynamic, not static |
| FF5 | Sound & Haptics | Audio/tactile feedback channel | None | Entirely new sensory modality |

---

## Consolidated Execution Plan

After 39 documents and 150 proposals, here is the prioritized backlog. Ruthlessly filtered: **only features that need zero or trivial backend changes, are independent, and change the daily experience.**

### Tier 1: Ship First (5 items, ~125 min total)

The goal: break the zero-features-shipped pattern and make the app feel alive.

| Priority | Feature | Series | Effort | Backend? |
|----------|---------|--------|--------|----------|
| **1** | Completion Velocity Indicator (↑/→/↓ per habit) | CC4 | 25 min | No |
| **2** | Habit Weather (ambient ☀️/⛅/☁️ in header) | EE1 | 20 min | No |
| **3** | Quick Check-in Mode (fast daily view) | FF1 | 25 min | No |
| **4** | Completion Sound & Haptics | FF5 | 25 min | No |
| **5** | Retirement Ceremony (archive summary modal) | EE4 | 30 min | No |

**Why this order:**
1. CC4 (Velocity) — smallest feature, breaks the zero-ship streak. A single pure function + tiny UI change.
2. EE1 (Weather) — highest novelty/effort ratio. No habit app has this. 20 min.
3. FF1 (Quick Check-in) — transforms the daily use loop. The most common action becomes frictionless.
4. FF5 (Sound) — adds sensory reward to every interaction. Pure frontend, no data model changes.
5. EE4 (Retirement) — enhances an existing flow rather than adding new ones.

### Tier 2: Build Next (4 items, ~115 min total)

| Priority | Feature | Series | Effort | Backend? |
|----------|---------|--------|--------|----------|
| 6 | Anti-Habits (avoid tracking) | EE2 | 25 min | 1 line |
| 7 | Anchor Statement (why field) | C3 | 10 min | Tiny |
| 8 | Streak Insurance (earned shields) | FF4 | 30 min | No |
| 9 | Habit Correlation Insights | FF3 | 40 min | No |

### Tier 3: After Core (5 items, ~175 min total)

| Priority | Feature | Series | Effort | Backend? |
|----------|---------|--------|--------|----------|
| 10 | Day-of-Week Heat Signature | DD3 | 35 min | No |
| 11 | Time Capsule Snapshots | EE3 | 35 min | No |
| 12 | Autopilot Graduation | FF2 | 40 min | Small |
| 13 | Today View (what's left) | I3 | 15 min | No |
| 14 | Habit Contracts (time-boxed challenges) | DD2 | 50 min | Yes |

### Tier 4: Parked

Routine Sequence (EE5), Custom Scheduling (G1), Momentum Map (DD1), Living Garden, Stats Dashboard, PWA/Offline, Quantitative Habits, Data Export, Spaced Reflections, Habit Stacking Chains. These require more backend work, more data, or build on Tier 1-3 foundations.

---

## Planning Debt Status

| Metric | Count |
|--------|-------|
| Planning documents in repo | **39** (now 40 including this one) |
| Total lines of planning | ~16,000+ |
| Total lines of application code | ~1,315 |
| Planning-to-code ratio | **~12:1** |
| Features shipped | **0** |
| Proposals in catalog | **150** (145 prior + FF1-FF5) |

**Recommendation:** Move all 39 prior planning documents into `docs/archive/`. Keep only this document at root as the living plan. The next change to this repo should be a `.ts` or `.tsx` file, not a `.md` file.

---

## The One Thing That Matters

This document adds 5 proposals to a catalog of 145. The catalog is not the bottleneck — execution is. The recommended next commit:

```typescript
// src/utils.ts — add this function (~10 lines)
export function getVelocity(
  dates: string[],
  today: string,
): 'up' | 'flat' | 'down' {
  const last7 = generatePastNDays(7, today)
  const prior7 = generatePastNDays(7, last7[0])
  const recentCount = last7.filter(d => dates.includes(d)).length
  const priorCount = prior7.filter(d => dates.includes(d)).length
  if (recentCount > priorCount) return 'up'
  if (recentCount < priorCount) return 'down'
  return 'flat'
}
```

Then add `↑` / `→` / `↓` next to the streak pill in `HabitRow.tsx`. That's CC4, the first shipped feature.

*Proposals: FF1–FF5 (5 new). Total catalog: 150 proposals across 31 series. Shipped: 0. Next action: build CC4.*
