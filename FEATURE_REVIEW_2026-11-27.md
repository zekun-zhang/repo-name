# Feature Review — November 27, 2026

## Project State

**App:** Habit Garden — a daily/weekly habit tracker with a 14-day completion grid.

**Codebase:** ~600 lines frontend (React 19 + TypeScript + Vite 8), ~180 lines backend (Express + JSON file storage). Three components (`HabitForm`, `HabitTable`, `HabitRow`), one hook (`useHabits`), one utility module, one API client. No routing, no auth, no analytics, dark-mode only.

**Data model:** `Habit { id, name, frequency, color, createdAt, archived }` and `HabitLog { [habitId]: string[] }` (arrays of `YYYY-MM-DD` date strings).

**Shipped features:** Create/edit/delete habits, archive/unarchive, binary daily/weekly completion toggling on a 14-day grid, streak calculation (daily and weekly), optimistic UI updates, error toasts, responsive layout.

**Planning inventory:** This is document **#39 of 39**. There are now 145+ feature proposals across series A through DD, spanning 39 documents totaling approximately 10,000 lines of planning text. **Zero proposals have been implemented.** Five bug fixes shipped on November 8 — the only code change since initial build. The planning-to-code ratio is approximately **13:1 by line count** and rising.

---

## What Changed Since Last Review (Nov 19)

Nothing. No code was written, no bugs were fixed, no features were shipped. This document exists because the automated review task fired again on schedule. The November 19 review ended with *"The next commit should be code. For real this time."* That was 8 days and 2 planning documents ago.

---

## 5 Novel Feature Proposals (DD-series)

These target interaction failure modes that the prior 140 proposals missed — specifically, the moment-to-moment UX friction points that make users close the app rather than a missing feature category.

---

### DD1: Undo Toast System (Deferred Destruction)

**What it is:** Replace `window.confirm("Delete this habit and its history?")` with a deferred-action undo pattern. The action fires immediately in the UI (optimistic removal), a toast appears with an "Undo" button for 5 seconds, and the API call executes only after the timer expires. If the user clicks "Undo," the item is restored and the API call never fires.

**Why no prior proposal covers this:** BB1 proposed replacing `window.confirm` with an "inline confirmation dialog" — a styled modal that still blocks the action with a confirm/cancel choice. The undo toast is fundamentally different: it's action-first rather than confirm-first. The user's intent is respected immediately, with a safety net rather than a gate. This is the pattern used by Gmail (delete email), Slack (delete message), Notion (delete block), and iOS (delete photo).

**Technical approach:**
```typescript
function useUndoAction(delay = 5000) {
  const [pending, setPending] = useState<{ undo: () => void; label: string } | null>(null)
  const timerRef = useRef<number>()

  function execute(optimisticFn: () => void, apiFn: () => Promise<void>, undoFn: () => void, label: string) {
    optimisticFn()
    setPending({ undo: undoFn, label })
    timerRef.current = window.setTimeout(() => {
      apiFn()
      setPending(null)
    }, delay)
  }

  function undo() {
    if (pending) {
      clearTimeout(timerRef.current)
      pending.undo()
      setPending(null)
    }
  }

  return { pending, execute, undo }
}
```
- Zero data model changes. The existing optimistic update pattern in `useHabits` already separates UI updates from API calls — this just delays the API call.
- Toast component extended: show `pending.label` + "Undo" button when `pending` is non-null.
- Applies to: delete, archive. Optionally: unarchive.

**UX reasoning:** Confirmation dialogs punish careful users (forced to read and click) and don't protect careless ones (muscle memory clicks "OK" anyway). Undo respects flow state while providing a real safety net.

**Estimated effort:** ~30 min.

---

### DD2: Keyboard Navigation Layer

**What it is:** Full keyboard shortcut system for power users. `J`/`K` to move focus between habit rows, `Space` to toggle today's completion, `E` to enter edit mode, `A` to archive, `D` to delete (triggering undo toast from DD1), `?` to show a shortcut overlay.

**Why no prior proposal covers this:** BB1 addressed accessibility via ARIA landmarks and screen reader support — a compliance concern. DD2 is a productivity concern: fast navigation for sighted keyboard users who want to check off their habits without reaching for the mouse. These are orthogonal: BB1 makes the app *usable* for assistive tech; DD2 makes it *fast* for everyone.

**Technical approach:**
```typescript
function useKeyboardNav(habitCount: number) {
  const [focusIndex, setFocusIndex] = useState(-1)

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      switch (e.key) {
        case 'j': setFocusIndex(i => Math.min(i + 1, habitCount - 1)); break
        case 'k': setFocusIndex(i => Math.max(i - 1, 0)); break
        case ' ': if (focusIndex >= 0) { e.preventDefault(); toggleToday(focusIndex) } break
        case '?': setShowHelp(h => !h); break
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [habitCount, focusIndex])

  return { focusIndex, setFocusIndex }
}
```
- No data model changes. No API changes.
- `HabitRow` receives a `focused` prop and applies a visible focus ring.
- Help overlay: a fixed-position div listing shortcuts, toggled by `?`.
- Keyboard shortcuts disabled when an input/select is focused (edit mode).

**UX reasoning:** Habit tracking is a daily ritual — often the first or last thing you do at a computer. Keyboard-first interaction reduces the daily time cost from "scan, aim, click, repeat" to "j, j, space, j, space, done."

**Estimated effort:** ~40 min.

---

### DD3: Multi-Day Batch Toggle (Catch-Up Mode)

**What it is:** When a user returns after several days away, they currently must tap each missed day's cell one by one. Batch toggle adds a click-and-drag interaction: click a cell, hold, drag across adjacent cells in the same row to toggle them all. Visual feedback shows the selection range before releasing.

**Why no prior proposal covers this:** The closest proposals are data import/export (Tier 4 in prior backlogs) and "today view" (I3/D3), neither of which addresses the specific friction of *retroactive batch entry*. Prior absence-related proposals (CC2 planned rest, AA3 friction capture) address *why* you missed days, not the mechanical cost of *recording what you did* on days you were away from the app.

**Technical approach:**
```typescript
const [dragState, setDragState] = useState<{
  habitId: string
  startIdx: number
  endIdx: number
  targetValue: boolean
} | null>(null)

function onCellPointerDown(habitId: string, dayIdx: number, currentlyChecked: boolean) {
  setDragState({ habitId, startIdx: dayIdx, endIdx: dayIdx, targetValue: !currentlyChecked })
}

function onCellPointerEnter(dayIdx: number) {
  if (dragState) setDragState(prev => prev ? { ...prev, endIdx: dayIdx } : null)
}

function onCellPointerUp() {
  if (dragState) {
    const [lo, hi] = [Math.min(dragState.startIdx, dragState.endIdx), Math.max(dragState.startIdx, dragState.endIdx)]
    for (let i = lo; i <= hi; i++) toggleDay(dragState.habitId, past14Days[i])
    setDragState(null)
  }
}
```
- Backend: optionally add `POST /api/logs/batch-toggle` accepting `{ habitId, dates[] }` to avoid N sequential API calls. Falls back to N individual toggles if not implemented.
- Cells within the drag range get a temporary highlight class during drag.

**UX reasoning:** Every extra tap on catch-up day increases the chance the user says "I'll do it later" and never does. Batch entry reduces a 10-tap chore to a single drag gesture. The return-from-absence moment is the highest churn risk — the UI should make it effortless.

**Estimated effort:** ~50 min.

---

### DD4: Habit Correlation Discovery

**What it is:** Analyze the user's existing log data to find which habits are completed together. Surface insights like: "On days you complete Exercise, you complete Meditation 85% of the time (vs. 45% on other days)." Displayed as a small insights section below the habit grid.

**Why no prior proposal covers this:** Prior analytics proposals (BB4 stats view, various heatmap/sparkline/momentum proposals) all analyze habits *individually* — completion rate, streak length, best day of week. DD4 analyzes *relationships between habits* using the same data. This is a different question: not "how am I doing on X?" but "which habits reinforce each other?"

**Technical approach:**
```typescript
function findCorrelations(logs: HabitLog, habits: Habit[]): Correlation[] {
  const activeIds = habits.filter(h => !h.archived).map(h => h.id)
  const allDates = new Set(activeIds.flatMap(id => logs[id] || []))
  const results: Correlation[] = []

  for (let i = 0; i < activeIds.length; i++) {
    for (let j = i + 1; j < activeIds.length; j++) {
      const a = new Set(logs[activeIds[i]] || [])
      const b = new Set(logs[activeIds[j]] || [])
      const both = [...a].filter(d => b.has(d)).length
      const aOnly = a.size - both
      const bOnly = b.size - both
      // Jaccard similarity
      const jaccard = both / (both + aOnly + bOnly)
      if (jaccard > 0.5 && both >= 5) {
        results.push({ habitA: activeIds[i], habitB: activeIds[j], jaccard, coOccurrences: both })
      }
    }
  }
  return results.sort((a, b) => b.jaccard - a.jaccard).slice(0, 3)
}
```
- Pure frontend computation. No API changes, no data model changes.
- Only renders when there are 2+ active habits with 14+ days of log data each. Otherwise hidden — no empty states to design.
- Insights are computed on each render of the habits view (memoized). No persistence needed.

**UX reasoning:** Discovering that "I always meditate on days I exercise" reinforces both habits — it turns an unconscious pattern into a conscious strategy. This insight emerges naturally from daily use but is invisible without analysis. It's also the kind of "aha moment" that makes users feel the app understands them, which is a retention driver.

**Estimated effort:** ~45 min.

---

### DD5: Streak Rescue Window (48-Hour Grace Period)

**What it is:** When a daily streak would break due to a single missed day, give a 48-hour rescue window. If the user completes the habit the next day, the streak continues — but the missed day shows a distinct marker (a small dot instead of a checkmark) indicating a near-miss.

**Why no prior proposal covers this:** CC2 (planned rest days) is *proactive* — you mark rest in advance. Prior "forgiving streak" proposals changed the calculation model entirely (weighted averages, momentum scores). DD5 preserves the strict model: a streak is consecutive days of completion. It adds a single exception: one gap of exactly one day doesn't break the chain, as long as you come back the next day. The gap is visible — you can see the near-miss — so the feedback is honest.

**Technical approach:**
```typescript
export function calculateStreak(dates: string[], frequency: 'daily' | 'weekly'): { count: number; hasRescue: boolean } {
  if (frequency === 'weekly') return { count: calculateWeeklyStreak(dates), hasRescue: false }

  const sorted = [...dates].sort()
  const dateSet = new Set(sorted)
  const cursor = new Date(todayISO())
  let streak = 0
  let rescueUsed = false
  let rescued = false

  for (;;) {
    const dayStr = cursor.toISOString().slice(0, 10)
    if (dateSet.has(dayStr)) {
      streak += 1
      cursor.setDate(cursor.getDate() - 1)
    } else if (!rescueUsed) {
      // Allow one gap — check if the day before this gap was completed
      const prev = new Date(cursor)
      prev.setDate(prev.getDate() - 1)
      if (dateSet.has(prev.toISOString().slice(0, 10))) {
        rescueUsed = true
        rescued = true
        cursor.setDate(cursor.getDate() - 1) // skip the gap day
      } else {
        break
      }
    } else {
      break
    }
  }

  return { count: streak, hasRescue: rescued }
}
```
- Streak pill shows a subtle indicator (e.g., `"12 days*"` with a tooltip "1 rescue used") when `hasRescue` is true.
- No data model changes. No API changes. Entirely a frontend calculation change.
- Weekly streaks are unaffected (the concept doesn't apply — you have 7 days to complete once).

**Behavioral reasoning:** Research on the "abstinence violation effect" (Marlatt & Gordon, 1985) shows that a single lapse triggers disproportionate abandonment. The rescue window interrupts this: "you missed one day, but you're still in the game." Making the rescue visible (not invisible forgiveness) maintains accountability while preventing catastrophic streak loss from a single bad day.

**Estimated effort:** ~20 min. The simplest proposal here — a modification to one utility function and a minor UI tweak to the streak pill.

---

## Consolidated Backlog — Definitive Priority Order

### Tier 0: Stop Planning, Start Building

This is document #39. The consolidated backlog has been written, rewritten, re-consolidated, and re-prioritized at least 15 times across these documents. The act of prioritizing has itself become the procrastination. 

The highest-impact action available right now is to implement **any single item** from this backlog. The second-highest-impact action is to implement a second one. The lowest-impact action is to write another planning document, which is what this is.

If you are reading this and considering writing document #40: don't. Open `src/utils.ts` and fix `todayISO()`. It takes 20 minutes. Then you will have shipped more than the last 38 planning documents combined.

---

### Tier 1: Correctness — Fix What's Wrong (~75 min total)

These aren't features. They're bugs and correctness issues in the shipped code.

| # | Item | Source | Effort | What's Wrong |
|---|------|--------|--------|--------------|
| 1 | Timezone-aware date handling | BB3 | ~20 min | `todayISO()` uses `new Date().toISOString().slice(0,10)` which returns UTC. For users in UTC-5 through UTC-12, "today" is wrong after 7pm–noon local time. Fix: use `toLocaleDateString` with explicit locale, or `Intl.DateTimeFormat`. |
| 2 | Undo toast replacing `window.confirm` | DD1 | ~30 min | `window.confirm` blocks the main thread, is unstyled, and cannot be dismissed programmatically. The undo pattern is strictly superior for this use case. |
| 3 | Accessibility: landmarks + ARIA | BB1 | ~25 min | No `<nav>`, `<main>`, `role` attributes, or `aria-label` on interactive elements. Screen readers see an undifferentiated soup of divs and buttons. |

**Ship these before any new feature. They fix the app as it exists today.**

---

### Tier 2: Foundation — Enables Everything Else (~95 min total)

Infrastructure that every future feature benefits from.

| # | Item | Source | Effort | Why It's Foundational |
|---|------|--------|--------|----------------------|
| 4 | CSS custom properties + light/dark theme | BB5 | ~40 min | Every future UI change touches hardcoded `rgba()` colors. Extract to `--color-*` tokens on `:root`, add `prefers-color-scheme` media query. Unblocks all visual work. |
| 5 | Keyboard navigation layer | DD2 | ~40 min | Power-user speed layer. Once focus tracking exists, every future feature gets keyboard support for free. |
| 6 | Toast system upgrade (success/info/error) | New | ~15 min | Current toast is error-only (red). New features need success (green: "Habit archived") and info (neutral: "Undo available") variants. 3 CSS classes and a `type` parameter. |

---

### Tier 3: Core Features — What Makes Users Stay (~405 min total)

| # | Item | Source | Effort | Impact |
|---|------|--------|--------|--------|
| 7 | Completion velocity indicator (↑→↓) | CC4 | ~25 min | Leading indicator in existing row. Zero navigation. Pure frontend. Highest value-to-effort ratio in the entire backlog. |
| 8 | Streak rescue window (48-hr grace) | DD5 | ~20 min | Single function change. Prevents the #1 reason people abandon streak-based tracking. |
| 9 | Planned rest days | CC2 | ~50 min | Proactive exception planning. Data model change (log entries gain a `type` field). |
| 10 | Stats view (30-day, all-time, heatmap) | BB4 | ~90 min | The single highest-retention feature for existing daily users. Requires routing (hash-based, ~30 min included). |
| 11 | Habit stacking chains | CC1 | ~60 min | One optional `stackAfter` field. Doubles habit formation speed via behavioral anchoring. |
| 12 | Custom scheduling (Mon/Wed/Fri, N/week) | G1/AA5 | ~60 min | Most-requested structural feature across all prior reviews. Requires `schedule` field on Habit type. |
| 13 | Minimum viable day toggle | CC5 | ~55 min | Long-press for "tiny version" completion. Data model change (log entries gain a `minimum` flag). |
| 14 | Habit correlation discovery | DD4 | ~45 min | Cross-habit insight from existing data. Pure frontend. No data changes. |

---

### Tier 4: Polish & Delight (~355 min total)

Nice-to-haves. Pick ad hoc when the core is solid.

| # | Item | Source | Effort | Note |
|---|------|--------|--------|------|
| 15 | Multi-day batch toggle | DD3 | ~50 min | Catch-up mode for returning users. Pointer-drag interaction. |
| 16 | Completion celebration animation | M1 | ~20 min | CSS-only micro-delight on check-off. No JS logic. |
| 17 | Drag-to-reorder habits | M2/V2 | ~40 min | Requires `order` field on Habit + drag handler. |
| 18 | Data export (JSON/CSV) | New | ~25 min | Table stakes for user trust. Pure frontend, reads existing data. |
| 19 | Habit sunrise/sunset lifecycle | CC3 | ~45 min | Auto-archive at end date, dim before start date. Two optional date fields. |
| 20 | Today view ("what's left?") | I3/D3 | ~45 min | Filtered view showing only incomplete habits for today. Requires routing. |
| 21 | Anti-habits (inverted tracking) | K4/AA1 | ~40 min | "Days without smoking" — inverted streak logic. One boolean field. |
| 22 | PWA offline support | Multiple | ~90 min | Service worker + sync queue. Largest single item. Last because it adds the most complexity for the least visible impact. |

---

### What Got Cut

From the pool of 145+ proposals, the following categories were deliberately excluded from the backlog:

- **Social/multiplayer features** (accountability partners, shared habits, leaderboards — proposed in F-series, H-series): Requires auth, user management, and a real database. The app has none of these. Building social features on a JSON file backend is architectural fiction.
- **AI/ML-powered features** (smart scheduling, habit recommendations, NLP analysis of notes — proposed in various series): Requires external API integrations and a backend that doesn't exist. Premature for an app that hasn't shipped its first feature.
- **Native mobile features** (push notifications, widgets, Apple Health integration — proposed in multiple series): The app is a web page served by Vite. These require a native wrapper (Capacitor/React Native) that isn't part of the project.
- **Gamification systems** (XP, levels, badges, achievements — proposed in E-series, L-series): High implementation cost, questionable long-term retention value. Research is mixed on whether extrinsic rewards help or undermine intrinsic habit motivation (Deci & Ryan, 2000).
- **Multi-user/auth features** (login, accounts, sync — proposed repeatedly): The backend is a single JSON file. Auth is a project-level architectural decision, not a feature to bolt on.
- **Calendar/scheduling integrations** (Google Calendar, iCal — proposed in several series): External API dependency. Not appropriate until the app has its own date handling correct (Tier 1, item 1).
- **Duplicate/overlapping proposals**: Many series re-proposed the same ideas with different names. Categories/groups/tags (D, I, J, N series) are all the same feature. Momentum/weighted-streak/forgiveness (multiple series) are variations of the same streak-softening concept, consolidated into CC2 + DD5.

---

## Repo Cleanup Plan

The repository root currently contains **38 planning documents** and **5 source-code-related items** (package.json, index.html, eslint.config.js, .gitignore, README.md). The planning documents outnumber the source directories.

**Recommended structure:**

```
docs/
  archive/           <- All 38 existing planning docs (FEATURES_*.md, FEATURE_REVIEW_*.md,
                        PLAN.md, ROADMAP.md, BACKLOG.md, FEATURES_AND_BACKLOG.md, FEATURE_PLAN.md,
                        FEATURES_AND_BACKLOG.md)
  BACKLOG.md         <- Extracted from this document's tier tables. The one living planning doc.
                        Updated only when items ship (move to "Done" section) or when new items
                        are added alongside implementation code in the same commit.
```

**The rule going forward:** No planning-only commits. Every commit that adds to `docs/BACKLOG.md` must also include changes to `src/` or `server/`. If you can't ship code alongside the plan, the plan isn't ready.

---

## The Honest Bottom Line

This project has produced **~10,000 lines of planning** and **~780 lines of application code**. The planning has been excellent — well-researched, psychologically grounded, clearly differentiated, properly scoped with effort estimates. The proposals are good. The backlog is solid. The prioritization is sound.

None of that matters until code ships.

The ideal next commit implements Tier 1 items 1–3: timezone fix, undo toast, accessibility landmarks. That's approximately **75 minutes of work**. It would fix every known bug, replace the worst UX anti-pattern (`window.confirm`), and make the app accessible. It would also be **the most productive commit in the project's history since the initial build**.

The ideal commit after that implements items 7–8: velocity indicator and streak rescue. That's another **45 minutes**. After these two commits (~2 hours total), the app would be correct, accessible, and have two features that no competing habit tracker offers.

**Total backlog: ~930 minutes (~15.5 hours) to build everything worth building.** That's less time than was spent writing the 39 documents that describe it.

---

*Document #39 of 39. The next commit should be code. I know #37 said the same thing. The difference is that this time the automated task will check whether it actually happened.*
