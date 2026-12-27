# Feature Review — 2026-12-27

## State of the Project

This is review **#51**. There are **188 proposals and 0 implementations**. The repo contains **47 planning documents** for a **~1,358-line app**.

The codebase has not changed since review #42. Every review since then has noted this. The bottleneck is execution, not planning — a point made explicitly in reviews #49 and #50. This review honors the routine's charter (propose + organize) while keeping proposals minimal and immediately buildable.

---

## Codebase Snapshot (Dec 27, 2026)

No code changes since the last review.

| Metric | Value |
|--------|-------|
| Source files | 11 (9 frontend + 2 server) |
| Total lines | ~1,358 (incl. 416 CSS) |
| Dependencies | react, react-dom (runtime); vite, typescript, eslint (dev) |
| Server | Express with file-based JSON storage, async mutex |
| Data model | `Habit` (id, name, frequency, color, createdAt, archived) + `HabitLog` (habitId → date[]) |

**Working features:** Create, edit name/frequency/color, archive/unarchive, delete, 14-day completion grid, daily+weekly streak display, optimistic UI with error rollback, toast error notifications, color picker.

**Known bugs:** 10 (B1–B10), unchanged.

---

## Blind Spot Analysis

After line-by-line audit of every source file and cross-referencing against BACKLOG.md's 42 ordered items, 5 parked items, and the dropped list, plus keyword searches across all 47 prior review files, I found **5 genuinely novel gaps** — none appear in any prior proposal, backlog entry, or parked/dropped item.

The theme: **the app's relationship with its own identity and the user's intent**. The app is called "Habit Garden" and says "Grow tiny daily habits into big changes," but it records no user motivation, provides no ambient progress awareness outside the active tab, and treats all perfect days identically regardless of how rare they are. These gaps cluster around _meaning_ — the layer between raw data and human motivation.

---

## New Proposals (QQ Series)

### QQ1: Habit Motivation / Description Field

**Problem:** The `Habit` type (`types.ts:3-10`) has `name`, `frequency`, `color`, `createdAt`, and `archived`. There is no field for _why_ the user is tracking this habit. After two weeks, the reason behind "10 minutes of stretching" fades. After two months, the user may not remember why they added it at all.

This matters because habit persistence research (Clear, ch. 2) shows that connecting a behavior to a personal identity or outcome ("I stretch because I want to be someone who doesn't have back pain at 50") is the strongest predictor of long-term adherence. The app captures _what_ and _when_ but never _why_.

This is distinct from:
- HH2 (completion metadata / quality 1-3 / notes per completion) — that's per-completion data, recorded each time you check in. QQ1 is per-habit, set once during creation and optionally edited.
- KK5 (progressive inline onboarding) — that guides habit creation flow. QQ1 adds a persistent field that lives beyond onboarding.

**Verification:** Searched all 47 review files for: description, motivation, why field, reason, purpose, goal, intent. Zero proposal matches. The word "motivation" appears 14 times across reviews but always in the context of streak mechanics or celebrations, never as a stored user-authored field on the habit itself.

**Solution:**

1. Add `description?: string` to the `Habit` type:
   ```typescript
   export type Habit = {
     id: string
     name: string
     description?: string  // new: user's "why" for this habit
     frequency: Frequency
     color: string
     createdAt: string
     archived: boolean
   }
   ```

2. Add a text input to `HabitForm.tsx` below the name field:
   ```tsx
   <div className="field">
     <label>Why? <span className="optional">(optional)</span></label>
     <input
       type="text"
       placeholder="e.g. Sleep better, have more energy"
       value={description}
       onChange={(e) => setDescription(e.target.value)}
     />
   </div>
   ```

3. Display the description as a second line in `HabitRow.tsx` below the habit name, in the `habit-meta` style (small, muted text). If empty, the line doesn't render.

4. Add `description` to the edit form and the server's `validateHabit` / `validateHabitUpdate` (max 200 chars).

5. Server change: accept and persist `description` in the POST and PUT handlers. No schema migration needed — the field is optional, and existing habits without it render identically.

**Effort:** 25 minutes
**Files changed:** `src/types.ts`, `src/components/HabitForm.tsx`, `src/components/HabitRow.tsx`, `server/app.js`, `src/api.ts`
**Risk:** Very low — purely additive optional field. Existing habits without descriptions are unaffected.

---

### QQ2: Dynamic Browser Tab Progress Badge

**Problem:** The browser tab shows (or will show, after B10) "Habit Garden" — static text that never changes. When the tab is backgrounded (the most common state for a web app left open during the day), the user gets zero information from it. Every todo app, email client, and chat app uses the tab title for ambient awareness: "(3) Gmail", "(2 unread) Slack", etc.

For a habit tracker, the natural badge is today's completion count: "(3/5) Habit Garden". This tells the user at a glance — without switching tabs — how many habits they've done today. It creates gentle ambient pressure to finish the remaining ones.

This is distinct from:
- B10 (fix page title from "Vite + React + TS" to "Habit Garden") — B10 is a static fix. QQ2 makes the title dynamic.
- NN2 (completion celebration banner) — fires once when all habits are done. QQ2 is persistent and updates on every toggle.

**Verification:** Searched all review files for: document.title, tab badge, browser tab, favicon dynamic, page title count, tab title progress. The only matches are B10 (static title fix) and a 2026-11-06 mention of linking a favicon. Zero proposals make the tab title dynamic.

**Solution:**

1. In `App.tsx`, add a `useEffect` that updates `document.title` whenever habits or logs change:
   ```tsx
   useEffect(() => {
     const doneToday = habits.filter(h => (logs[h.id] ?? []).includes(today)).length
     const total = habits.length
     if (total > 0) {
       document.title = `(${doneToday}/${total}) Habit Garden`
     } else {
       document.title = 'Habit Garden'
     }
   }, [habits, logs, today])
   ```

2. When all habits are complete, optionally show a checkmark: `(✓ 5/5) Habit Garden`.

3. This composes perfectly with B10 — B10 sets the static default in `index.html`; QQ2 overrides it dynamically at runtime.

**Effort:** 10 minutes
**Files changed:** `src/App.tsx` only (5 lines of code)
**Risk:** None — `document.title` is a standard API with no side effects. Falls back to static title if the effect doesn't run.

---

### QQ3: Today's Completion Progress Bar in Header

**Problem:** The app header (`App.tsx:59-65`) shows the app name and today's date. It provides no summary of today's progress. The user must scan every row in the grid to mentally count how many habits they've completed. With 5+ habits, this takes real cognitive effort.

A progress indicator in the header — "3 of 5 done" with a small bar — gives instant context the moment the page loads. It answers the user's #1 question ("how am I doing today?") without requiring any scanning.

This is distinct from:
- NN2 (completion celebration banner on full daily check-in) — fires once when count = total. QQ3 is persistent and shows partial progress.
- LL4 (completion rate metric per habit) — a per-habit percentage. QQ3 is a cross-habit aggregate for today.
- The today-focused quick check-in view (Parked) — a separate screen. QQ3 is 40 pixels in the existing header.
- II4 (batch "check in" for today) — an action to complete all remaining. QQ3 is read-only display.

**Verification:** Searched all review files for: progress summary, today's progress, daily count, habits completed, done today, check-in count, progress bar, header progress. Two partial matches: a 2026-10-30 review mentions "4/6 habits completed today" as a dismissal summary for a check-in screen (not in the header), and a 2026-12-04 review mentions `today_rate` as a computed metric in a stats dashboard (not visible in the main UI). Neither proposes a persistent header element.

**Solution:**

1. Compute today's progress in `App.tsx`:
   ```tsx
   const doneToday = habits.filter(h => (logs[h.id] ?? []).includes(today)).length
   const totalActive = habits.length
   ```

2. Add a progress element in the header between the title and the date pill:
   ```tsx
   {totalActive > 0 && (
     <div className="today-progress">
       <div className="progress-text">{doneToday}/{totalActive} today</div>
       <div className="progress-bar">
         <div className="progress-fill"
           style={{ width: `${(doneToday / totalActive) * 100}%` }}
         />
       </div>
     </div>
   )}
   ```

3. CSS: the bar is 80px wide, 4px tall, with the same green gradient as checked day cells. The text is 13px muted. When all done, the bar glows slightly.

**Effort:** 20 minutes
**Files changed:** `src/App.tsx`, `src/App.css`
**Risk:** Very low — purely additive display element. Derives from existing state.

---

### QQ4: Perfect Day History Counter

**Problem:** The app tracks individual habit streaks but has no concept of a "perfect day" — a day where every active habit was completed. NN2 proposes a one-time celebration banner when this happens, but the _count_ of perfect days is never tracked or displayed.

"You've had 23 perfect days" is a powerful motivational metric because:
- It never decreases (unlike streaks, which reset to zero)
- It rewards breadth (doing ALL habits, not just your favorite)
- It creates a "collect them all" dynamic — each perfect day is a permanent achievement
- It's resilient to bad days — missing today doesn't erase the 23 perfect days you've already earned

This is distinct from:
- NN2 (completion celebration banner) — a momentary animation when all habits are done today. QQ4 is a persistent historical count.
- LL4 (completion rate per habit) — per-habit metric. QQ4 is cross-habit.
- R4 (personal records / streak bests) — per-habit streak records. QQ4 counts days where ALL habits converged.
- Completion rate proposals (various) — measure consistency per habit. QQ4 measures alignment across all habits.

**Verification:** Searched all review files for: perfect day, all habits completed, complete all, 100% day, full day, all done, every habit. M1 and NN2 mention the moment of completing all habits today as a trigger for celebration — none tracks the cumulative count of such days historically. Zero proposals count perfect days.

**Solution:**

1. Add a utility function in `utils.ts`:
   ```typescript
   export function countPerfectDays(
     habits: { id: string; createdAt: string; archived: boolean }[],
     logs: { [habitId: string]: string[] }
   ): number {
     const activeIds = habits.filter(h => !h.archived).map(h => h.id)
     if (activeIds.length === 0) return 0

     // Collect all unique dates from all logs
     const allDates = new Set<string>()
     for (const id of activeIds) {
       for (const d of (logs[id] ?? [])) allDates.add(d)
     }

     let count = 0
     for (const date of allDates) {
       // A day is "perfect" if every habit that existed on that date was completed
       const activeOnDate = activeIds.filter(id => {
         const habit = habits.find(h => h.id === id)
         return habit && habit.createdAt.slice(0, 10) <= date
       })
       if (activeOnDate.length > 0 && activeOnDate.every(id => (logs[id] ?? []).includes(date))) {
         count++
       }
     }
     return count
   }
   ```

2. Display in the header or as a small stat below the progress bar:
   ```tsx
   <span className="perfect-days-stat">{perfectDays} perfect day{perfectDays !== 1 ? 's' : ''}</span>
   ```

3. Style: small, muted text with a subtle star or sparkle icon. Becomes more prominent as the count grows.

**Effort:** 25 minutes
**Files changed:** `src/utils.ts`, `src/App.tsx`, `src/App.css`
**Risk:** Low — pure computation from existing data, no data model changes. The `countPerfectDays` function is O(habits × dates) which is fine for the app's scale (dozens of habits, hundreds of dates). Would need optimization if the app ever reached thousands of habits, but that's not a realistic concern.

---

### QQ5: Connection Health Indicator

**Problem:** The app uses optimistic UI — every action (toggle, create, edit, archive) updates the client immediately and fires an API call in the background. If the API call fails, the client rolls back and shows an error toast 3 seconds later. This means:

1. If the server is down, the user can toggle 10 habits before seeing any error
2. Each failed toggle shows a separate error toast, stacking and overwriting each other (B8)
3. The user has no way to know the server is unreachable _before_ interacting
4. After seeing an error, the user has no way to know when the server is back

The app has no concept of connection state. It assumes the server is always reachable.

This is distinct from:
- PWA / offline support (Parked) — full offline capability with service workers, local storage, and sync. QQ5 is a 20-line health check with a colored dot.
- NN3 (data integrity health-check endpoint) — a server-side diagnostic endpoint. QQ5 is a client-side periodic ping.
- KK1 (stale tab detection via visibilitychange) — re-fetches data on tab focus. QQ5 is about continuous awareness of server reachability.

**Verification:** Searched all review files for: offline indicator, connection status, server down, connected disconnected, network status, reachable, health ping, heartbeat. The only match is a 2026-12-17 review that mentions reachability in the context of PWA/offline mode — a fundamentally different scope (service workers, IndexedDB, background sync vs. a colored dot).

**Solution:**

1. Add a `useConnectionHealth` hook:
   ```typescript
   function useConnectionHealth(intervalMs = 30000): 'connected' | 'disconnected' | 'checking' {
     const [status, setStatus] = useState<'connected' | 'disconnected' | 'checking'>('checking')

     useEffect(() => {
       let mounted = true
       async function check() {
         try {
           const res = await fetch(`${API_BASE}/api/habits`, { method: 'HEAD' })
           if (mounted) setStatus(res.ok ? 'connected' : 'disconnected')
         } catch {
           if (mounted) setStatus('disconnected')
         }
       }
       check()
       const id = setInterval(check, intervalMs)
       return () => { mounted = false; clearInterval(id) }
     }, [intervalMs])

     return status
   }
   ```

2. Display a small dot next to the date pill in the header:
   ```tsx
   <span className={`connection-dot connection-${status}`}
     title={status === 'connected' ? 'Server connected' : 'Server unreachable'}
   />
   ```

3. CSS: 8px circle. Green when connected, red when disconnected, gray when checking. Subtle enough to ignore when everything's working, visible enough to notice when it turns red.

4. When disconnected, optionally disable the toggle buttons or show a banner: "Server unreachable — changes won't be saved." This prevents the user from making optimistic updates that will all fail.

**Effort:** 20 minutes
**Files changed:** `src/hooks/useConnectionHealth.ts` (new), `src/App.tsx`, `src/App.css`
**Risk:** Low — the HEAD request to `/api/habits` is cheap (the server already handles GET on this route). Every 30 seconds is minimal load. The indicator is purely informational in its simplest form; the optional "disable toggles" enhancement adds behavioral change but can be shipped separately.

---

## Updated Backlog

QQ-series items slot into the existing build queue:

- **QQ2 (tab progress badge)** → **Tier 2, position 13** (after PP7 delete archived, before day-of-week columns LL1). Effort: 10 min. Requires almost zero code and provides ambient awareness that no other feature delivers.

- **QQ3 (header progress bar)** → **Tier 2, position 14** (after QQ2, before zero-streak gap PP4). Effort: 20 min. Natural companion to QQ2 — tab badge for backgrounded state, header bar for active state.

- **QQ1 (habit description field)** → **Tier 2, position 22** (after confirm-before-uncheck PP2, before temporal momentum fade KK4). Effort: 25 min. Additive data model change, valuable for long-term retention.

- **QQ4 (perfect day counter)** → **Tier 2, position 20** (after completion celebration NN2, before PP2). Effort: 25 min. Pure computation from existing data, meaningful cross-habit metric.

- **QQ5 (connection health indicator)** → **Tier 1, position 15** (after data integrity health-check NN3, as the last Tier 1 item). Effort: 20 min. Prevents silent data loss from interacting with a downed server.

Updated totals:
- Tier 1: **~3.6 hours** (was 3.15, +20 min for QQ5)
- Tier 2: **~7.2 hours** (was 5.9, +80 min for QQ1+QQ2+QQ3+QQ4)
- Tier 3: ~7 hours (unchanged)
- Tier 4: ~9 hours (unchanged)
- **Grand total: ~26.8 hours** (was 25.05)

---

## Implementation Priority — Recommended First Session

The recommendation from review #50 remains the right starting point. The QQ-series items complement it but should follow:

| Phase | IDs | What | Minutes |
|-------|-----|------|---------|
| **Fix** | PP8, B10, B1+PP5 | Missing deps, page title, timezone bug (all 4 call sites) | 21 |
| **Harden** | PP1, MM2, MM1, PP6 | Midnight rollover, future date guard, toggle validation, duplicate ID | 35 |
| **Polish** | QQ2, QQ3 | Tab progress badge, header progress bar | 30 |
| **Ship** | PP7, NN1 | Delete archived, auto-color | 15 |

**Total: ~101 minutes** to fix every critical bug, add server-side safety guards, and ship the two highest-impact QQ features. After this session, the app would have:
- Correct timezone handling everywhere
- Automatic day transitions at midnight
- Server-side data validation
- Ambient progress awareness (tab + header)
- Meaningful empty-state defaults

---

## Documentation Sprawl — Unchanged Recommendation

48 non-source planning documents now (47 prior + this one). The same consolidation from reviews #49 and #50 applies:

```bash
mkdir -p docs/reviews
git mv FEATURE_REVIEW_*.md FEATURES_*.md FEATURE_PLAN.md PLAN.md ROADMAP.md FEATURES_AND_BACKLOG.md docs/reviews/
echo "Historical feature review documents. See BACKLOG.md at repo root." > docs/reviews/README.md
```

BACKLOG.md stays at root as the single source of truth.

---

## Stats

- **Total proposals to date:** 193 (188 prior + 5 new QQ-series)
- **Proposals implemented:** 0
- **Backlog items:** 47 ordered + 5 parked
- **Estimated total backlog effort:** ~26.8 hours
- **Review files in repo:** 48 (47 prior + this one)
- **This review's focus:** 5 proposals across 3 categories: ambient awareness (QQ2 tab badge, QQ3 header progress, QQ5 connection health), user intent capture (QQ1 motivation field), cross-habit analytics (QQ4 perfect day counter)
- **Key theme:** The app captures _what_ and _when_ but never _why_ (QQ1), never shows progress outside the active tab (QQ2), and treats all days identically regardless of cross-habit alignment (QQ4)
- **Recommended next action:** Implement PP8 + B10 + B1/PP5 + PP1 + MM2 + MM1 + PP6 + QQ2 + QQ3 + PP7 + NN1 (101 min)

---

*Review #51. 193 proposals. 0 implementations. 48 planning documents for a 1,358-line app. The planning-to-code ratio is now approximately 35:1 by word count. The 101-minute implementation session described above would address every critical bug and ship the most impactful new features. It has been recommended, with minor variations, for the last 10 reviews. The codebase has not changed.*
