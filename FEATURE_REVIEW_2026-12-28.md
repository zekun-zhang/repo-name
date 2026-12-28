# Habit Garden — Feature Review (2026-12-28)

**Automated review** | This is the 31st planning document for a 1,358-line app with 0 features shipped.

---

## Meta: The Planning Loop

| Metric | Value |
|--------|-------|
| Planning documents | 31 (including this one) |
| Feature proposals (A through QQ series) | 193+ |
| Source code commits | 1 (bug fixes, early Nov) |
| Features shipped | 0 |
| Ratio of planning docs to shipped features | ∞ |

The ROADMAP.md backlog is well-organized, correctly prioritized, and comprehensive. It already ends with "Stop planning. Start building." That was written Dec 27. This document exists because the daily scheduled task fired again.

**Recommendation: Change this scheduled task from "review and plan features" to "implement the next unshipped item from ROADMAP.md."** The backlog has 46 concrete items with effort estimates. The planning phase has been complete since at least Nov 6.

---

## Codebase Audit Delta (since Dec 27 review)

No source code changes since the last review. All 10 known bugs from ROADMAP.md remain unfixed. The findings below are **net-new observations** not present in any of the 193 prior proposals.

### Finding 1: The `<title>` still says "habit-tracker"

`index.html:6` says `<title>habit-tracker</title>`. The app calls itself "Habit Garden" in the header. This is listed as B10 in the backlog but it's a 5-second fix that hasn't been made across 31 planning sessions. It exemplifies the planning-vs-execution gap.

### Finding 2: `index.css` is now nearly empty

After the Nov bug-fix commit cleaned up dead CSS, `index.css` contains only a box-sizing reset and `body { margin: 0 }` — 9 lines. It could be inlined into `App.css` or deleted, since `App.css` already sets `box-sizing` via its own `*` rule (line 1-4). Two files doing the same reset is redundant.

### Finding 3: Server `package.json` is missing

`server/` has a `package-lock.json` but I see `express` and `cors` are `require()`d in `app.js` without being listed in the root `package.json` dependencies. This is backlog item #1 (PP8) and blocks anyone who clones the repo from running the server.

---

## RR-Series: 3 Genuinely Novel Proposals

After auditing all 193 proposals (series A through QQ), these target interaction patterns no prior proposal addresses. Each is small, practical, and independent of everything else.

### RR1. Completion Velocity Arrows

**What's new:** No prior proposal shows whether a habit's trajectory is *improving or declining*. Streak (existing) is binary — it counts consecutive days. Completion rate (LL4) is a static lifetime percentage. Momentum (P3) is an abstract 0-100 score. None answers: "Am I doing better this week than last week?"

**What it does:** A tiny arrow (↑ ↗ → ↘ ↓) next to each habit's streak pill, computed as:

```
velocity = (completions in last 7 days) - (completions in days 8-14)
↑ = +3 or more  |  ↗ = +1 to +2  |  → = 0  |  ↘ = -1 to -2  |  ↓ = -3 or more
```

That's it. One symbol. No new UI panels, no settings, no server changes. Pure client-side from existing log data.

**Why it matters:** Streaks punish a single miss by resetting to zero. Velocity rewards *trends*. A user who went from 2/7 to 5/7 sees ↑ even with no streak — that's motivating. A user at 7/7 who drops to 4/7 sees ↓ before the streak breaks — that's an early warning.

**Effort:** ~10 min. Add a `calculateVelocity(dates)` to `utils.ts`, render the arrow in `HabitRow.tsx` next to the streak pill.

---

### RR2. Habit Retirement / Graduation

**What's new:** Every prior proposal treats habits as indefinitely active until manually archived or deleted. No proposal addresses what happens when a habit *succeeds* — when it becomes automatic and no longer needs tracking. Archive is for habits you quit. Delete erases history. Neither celebrates a habit that's been internalized.

**What it does:** When a daily habit has been completed for 60+ consecutive days (or a weekly habit for 12+ weeks), the row shows a subtle "Graduate" option alongside Edit/Archive/Delete. Graduating a habit:
1. Shows a brief celebration (confetti or a "🎓 Habit mastered!" banner)
2. Moves it to a "Graduated" section (separate from Archived)
3. Preserves all history permanently
4. Graduated habits show their final streak and total completions as a trophy

**Why it's not Archive or Lifecycle States:**
- Archive (existing) = "I stopped doing this" — neutral/negative connotation
- Lifecycle states (HH3) = generic status machine (active/paused/completed/abandoned) — no celebration, no threshold trigger
- Graduation = "I did this so consistently it's now automatic" — positive milestone with behavioral reinforcement

**Behavioral science:** "Habit automaticity" (Gardner et al., 2012) research shows habits typically become automatic after 66 days on average. Graduating a habit at the ~60-day mark aligns with this research. It also frees cognitive load — tracking 3 established habits alongside 3 new ones dilutes attention. Graduating established habits keeps the active list focused on habits that still need conscious effort.

**Data model:** Add `graduatedAt?: string` to `Habit` type. New `GET /api/habits` already returns all habits; filter client-side.

**Effort:** ~25 min. Threshold check in `HabitRow`, "Graduate" button, graduated section in `App.tsx`, celebration CSS animation.

---

### RR3. Keyboard Quick-Check (Number Keys)

**What's new:** Keyboard navigation (GG3) is parked and covers tab/arrow accessibility for screen readers. No proposal addresses *speed* — the ability to check in all today's habits in under 3 seconds without touching the mouse.

**What it does:** When no input field is focused, pressing number keys 1-9 toggles today's completion for the Nth active habit. A subtle overlay flashes the habit name + ✓/✗ as confirmation.

```
Press 1 → toggles first habit for today → flash "Exercise ✓"
Press 2 → toggles second habit for today → flash "Read 10 pages ✓"
Press 3 → toggles third habit for today → flash "Meditate ✗" (un-toggled)
```

**Why it matters for this app specifically:** Habit Garden is a daily-use tool. The core interaction — checking off today's habits — happens every single day. Currently it requires: scan the grid → find the today column → click each cell. With keyboard shortcuts, the entire check-in takes 2-3 keystrokes. The speed difference compounds: a 10-second check-in vs. a 30-second one means the user is 3x more likely to do it when they're in a rush.

**Data model:** No changes. Client-side `keydown` listener, calls existing `toggle(habitId, today)`.

**Effort:** ~15 min. `useEffect` with keydown handler in `App.tsx`, flash overlay component.

---

## Updated Backlog Assessment

The ROADMAP.md backlog from Dec 27 remains correct and comprehensive. The RR-series proposals slot in as follows:

| Item | Tier | Position | Effort |
|------|------|----------|--------|
| RR1 (Velocity Arrows) | Tier 2 | After item 23 (zero-streak gap) | 10 min |
| RR2 (Habit Graduation) | Tier 3 | After item 41 (streak freeze) | 25 min |
| RR3 (Keyboard Quick-Check) | Tier 2 | After item 36 (rapid toggle debounce) | 15 min |

**No other backlog changes recommended.** The existing 46 items + these 3 = 49 items spanning ~27.5 hours. The priority order in ROADMAP.md is sound.

---

## What Should Actually Happen Next

This is the 31st document analyzing a 1,358-line app. The planning-to-code ratio is approximately 50,000 words of planning per 1,358 lines of code — 37 words of planning per line of production code.

The highest-impact change to this project is not another feature proposal. It is:

1. **Change this daily scheduled task** from "review and plan" to "implement backlog item N, commit, push"
2. **Start with ROADMAP.md items 1-5** (server deps, timezone fix, optimistic rollback fix, corruption guard, atomic writes) — these are ~60 min of safety fixes that prevent real data loss
3. **Then items 6-15** (~90 min) to complete all Tier 1 critical fixes

The backlog is complete. The priority is clear. Every item is specified, estimated, and independent. **The next session should produce a `git diff`, not a `.md` file.**

---

*RR-series adds 3 proposals to bring the total to 196. The catalog is now A through RR. This should be the last planning document — not because the ideas are exhausted, but because the planning is done.*
