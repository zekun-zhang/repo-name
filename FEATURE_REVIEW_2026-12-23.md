# Feature Review — 2026-12-23

## The State of This Project

This is review **#47**. There are **169 proposals and 0 implementations**. The ratio of planning words to running code is now approximately **580:1**. Every review since #38 has said "stop reviewing, start building." This one will say the same thing — and then do something about it.

Before proposing anything new, here is a frank assessment: **this scheduled task should be reconfigured to implement code, not write reviews.** The backlog is complete. The priorities are clear. The top 7 items are safety fixes totaling ~1.75 hours. Another review adds marginal planning value at best and actively delays the product at worst.

That said — since the task asks for it — here is a genuine code audit and a small set of proposals targeting blind spots that 169 prior proposals actually missed.

---

## Code Audit Summary

Read all 13 source files (~1,358 lines including CSS), the server, and cross-referenced against 46 prior planning documents. This audit focused specifically on **API-level correctness** and **multi-session behavior** — two categories every prior review skipped in favor of UI/UX proposals.

### Finding 1: Toggle endpoint accepts nonexistent habit IDs

`server/app.js:119-139` — `POST /api/logs/toggle` validates that `habitId` is a string and `date` matches `YYYY-MM-DD`, but never checks whether the habit actually exists in `data.habits`. A toggle for a deleted or never-created habit silently creates an orphan log entry that persists forever.

This is worse than B2 (archive/unarchive accepting bad IDs, which at least is a no-op). Toggle *writes data* for a nonexistent entity.

### Finding 2: No guard against future dates

`server/app.js:119-139` — The date regex validates format but not temporal validity. A client can toggle `2027-12-25` or `2099-01-01`. The grid only shows past 14 days, so the completion is invisible in the UI but stored permanently in the logs. A buggy client or stale-tab timezone edge case could create silent future-date entries that haunt streak calculations.

### Finding 3: `todayISO()` is called multiple times without consistency guarantee

`src/App.tsx:23-24` calls `todayISO()` and `generatePastNDays(14, today)` once on render. But `useHabits.ts:49` creates `createdAt: new Date().toISOString()` independently. If a habit is created at 11:59:59 PM, `todayISO()` and `createdAt` can disagree about what "today" is by up to 1 second. Combined with B1 (UTC vs local), this creates a window where a new habit's creation date is tomorrow in local time.

### Finding 4: Multi-tab data drift

The app fetches data once on mount (`useHabits.ts:18-29`) and never again. If the user has two tabs open and toggles a habit in Tab A, Tab B shows stale data. If the user then toggles the same habit in Tab B, the server processes it correctly (un-toggles it, since it's already marked), but Tab B's optimistic UI shows it as checked — the opposite of reality. The user sees a checked cell that the server says is unchecked.

KK1 (stale tab detection) handles the midnight boundary but not same-session data drift between tabs.

### Finding 5: No React error boundary

The entire app renders inside a single `<App>` component with no error boundary. If any component throws during render (a corrupted habit object with an unexpected type, a null `dates` array, a bad `color` value), the entire app white-screens with no recovery path. The user sees nothing — no error message, no retry button, just blank. React's default behavior for unhandled render errors is to unmount the entire tree.

### Finding 6: Browser tab still says "Vite + React + TS"

`index.html:5` — `<title>Vite + React + TS</title>`. The app is called "Habit Garden" but the browser tab, bookmarks, and task switcher all show the Vite template default. This is a 5-second fix that was never identified across 46 reviews.

### Finding 7: Every new habit defaults to the same color

`HabitForm.tsx:12` — `const [color, setColor] = useState('#6366f1')`. Every habit starts indigo. The color picker exists but most users won't touch it. After 5 habits, the grid is a wall of identical indigo checkmarks. The `color` field exists specifically to differentiate habits visually, but the default undermines it.

### Finding 8: No data format version

`server/data.json` has no version marker. The backlog includes 3 model-upgrade features (HH1, HH2, HH3) that all add fields to habits or logs. Without a schema version, the server can't distinguish "v1 data" from "v2 data" and can't run migrations. Each feature will need its own ad-hoc defensive-defaults logic, and there's no way to know which migrations have already run.

---

## New Proposals (MM Series)

### MM1: Toggle Endpoint Habit Validation + Orphan Prevention

**Problem:** `POST /api/logs/toggle` creates log entries for habit IDs that don't exist. This happens when:
- A delete request and a toggle request race (user deletes a habit while another tab toggles it)
- A buggy client sends a stale habit ID
- Manual data.json editing leaves orphan references

The toggle endpoint validates `habitId` as a string and `date` as a date format, then writes `data.logs[habitId]` without checking `data.habits`. The orphan entry persists forever and inflates data.json.

**Solution:**
```javascript
// In POST /api/logs/toggle handler, inside withLock:
const data = await readData()
const habitExists = data.habits.some(h => h.id === habitId)
if (!habitExists) {
  return res.status(404).json({ error: 'habit not found' })
}
// ... proceed with toggle
```

**Why this is new:** B2 covers archive/unarchive accepting bad IDs (a no-op). No prior proposal addresses toggle writing orphan data. This is the only write endpoint that creates persistent garbage for nonexistent entities.

**Effort:** 10 minutes
**Files changed:** `server/app.js`
**Risk:** Very low — adds a check inside an existing lock; the read is already happening

---

### MM2: Future Date Guard

**Problem:** The toggle endpoint accepts any valid-format date, including dates in the future. The grid shows only past 14 days, so a future completion is invisible in the UI but stored in logs. It affects streak calculations: `calculateStreak` walks backward from today, so a future date is harmless there — but `calculateWeeklyStreak` groups by ISO week, so a future date in the current week counts toward this week's completion.

More practically: the stale-tab scenario (KK1). A user opens the app Monday at 11:50 PM. By the time they toggle at 12:05 AM Tuesday, `todayISO()` returns Tuesday but the grid still shows Monday's column in the "today" position. The user clicks what they think is "today" but `past14Days` hasn't refreshed. This is an unlikely but real edge case that becomes impossible if the server rejects future dates.

**Solution:**
```javascript
// In POST /api/logs/toggle, after date format validation:
const today = new Date().toISOString().slice(0, 10)
if (date > today) {
  return res.status(400).json({ error: 'cannot log future dates' })
}
```

**Why this is new:** No prior proposal addresses temporal bounds on completions. KK1 (stale tab detection) handles the client-side date refresh; this is the server-side complement that prevents invalid data from entering storage regardless of client behavior.

**Effort:** 5 minutes
**Files changed:** `server/app.js`
**Risk:** Very low — only rejects dates that the grid can't even display

---

### MM3: Cross-Tab Sync via BroadcastChannel

**Problem:** The app fetches data once on mount and never re-fetches. Two tabs open = two independent states. Changes in Tab A are invisible in Tab B until a full page reload. Worse: if both tabs toggle the same habit, the optimistic UI in Tab B shows the opposite of what the server stored (see Finding 4 above).

This is distinct from KK1 (stale tab detection), which handles the midnight date rollover. This handles same-session, same-day data drift between tabs.

**Solution:** Use the BroadcastChannel API (supported in all modern browsers, zero server changes) to notify sibling tabs when local mutations occur:

```typescript
// In useHabits.ts:
const channel = useMemo(() => new BroadcastChannel('habit-garden-sync'), [])

// After any successful API mutation (toggle, add, edit, archive, delete):
channel.postMessage({ type: 'data-changed', timestamp: Date.now() })

// On mount, listen for sibling messages:
useEffect(() => {
  const handler = (event: MessageEvent) => {
    if (event.data.type === 'data-changed') {
      // Re-fetch from server to get authoritative state
      api.fetchHabits().then(data => {
        setHabits(data.habits)
        setLogs(data.logs)
      })
    }
  }
  channel.addEventListener('message', handler)
  return () => channel.removeEventListener('message', handler)
}, [channel])
```

When Tab A toggles a habit, it broadcasts `data-changed`. Tab B receives the broadcast and re-fetches from the server. The server is the source of truth; the broadcast is just a "something changed" signal.

**Why this is new:** No prior proposal mentions BroadcastChannel, cross-tab synchronization, or multi-tab data consistency. KK1 handles date staleness (a time problem); this handles data staleness (a state problem). They're complementary.

**Effort:** 20 minutes
**Files changed:** `src/hooks/useHabits.ts`
**Risk:** Low — BroadcastChannel is fire-and-forget; if it fails (e.g., in an iframe), the app works exactly as it does today

---

### MM4: Data Schema Versioning

**Problem:** `data.json` is an unversioned blob. The backlog contains 3 model-upgrade features that all modify the data schema:
- HH1 (flexible frequency): changes `frequency` from `'daily'|'weekly'` to `{ period, target }`
- HH2 (completion metadata): changes `logs[id]` from `string[]` to `{ date, quality?, note? }[]`
- HH3 (lifecycle states): adds `state` field to habits, changes `archived` semantics

Each of these will need to migrate existing data. Without a version field, the migration logic must sniff the data shape to determine what version it is — fragile and error-prone. With a version field, migrations become a simple switch:

**Solution:**
```javascript
// In server/app.js:
const CURRENT_SCHEMA_VERSION = 1

async function readData() {
  try {
    const raw = await fs.readFile(dataFile, 'utf-8')
    const data = JSON.parse(raw)
    return migrateIfNeeded(data)
  } catch (err) {
    if (err.code === 'ENOENT') {
      return { schemaVersion: CURRENT_SCHEMA_VERSION, habits: [], logs: {} }
    }
    throw err  // LL3: don't swallow corruption
  }
}

function migrateIfNeeded(data) {
  const version = data.schemaVersion || 0
  if (version >= CURRENT_SCHEMA_VERSION) return data

  // v0 → v1: add version field (current state of all existing data)
  if (version < 1) {
    data.schemaVersion = 1
  }

  // Future migrations go here:
  // if (version < 2) { ... migrate HH1 ... data.schemaVersion = 2 }

  return data
}
```

The first migration (v0 → v1) does nothing except stamp the version. This is the foundation that makes all future migrations safe and automatic.

**Why this is new:** "Data migration" has been mentioned 6 times across reviews as a concern or prerequisite, but no proposal has formally addressed it. This is the structural prerequisite that unblocks all Tier 4 items. Implementing it now (while the schema is simple) is far cheaper than retrofitting it after multiple schema changes have shipped without versioning.

**Effort:** 15 minutes
**Files changed:** `server/app.js`
**Risk:** Very low — adds a field to data.json; existing code ignores unknown fields

---

### MM5: Request Deduplication on Rapid Toggle

**Problem:** B4 identifies "no disabled states during API calls — double-click fires duplicate requests." The backlog solution is "add per-action loading flags." But the problem is more subtle than double-clicks.

`useHabits.ts:74-85` — When the user rapidly toggles the same cell twice (check then immediately uncheck), two API requests fire:
1. Toggle ON: server adds the date → `[..., "2026-12-23"]`
2. Toggle OFF: server removes the date → `[...]`

Both requests read the same pre-toggle state because the second fires before the first completes. Result depends on race timing:
- If request 1 completes first: server adds date, then request 2 removes it → final state: unchecked (correct)
- If request 2 arrives first: server sees no date to remove (no-op toggle adds it), then request 1 arrives and toggles it off → final state: unchecked (incorrect — the server and UI disagree)

The `withLock` mutex in the server prevents concurrent reads, but the client fires request 2 before request 1 returns, so they queue up. The optimistic UI shows the "right" thing, but the server state can diverge.

**Solution:** Debounce toggles per-cell with a short window (300ms). If the same `(habitId, date)` pair is toggled twice within the window, cancel the first request and send only the final state:

```typescript
// In useHabits.ts:
const pendingToggles = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

function toggle(habitId: string, date: string) {
  const key = `${habitId}:${date}`
  
  // Optimistic UI update (immediate)
  setLogs(prev => {
    const existing = prev[habitId] ?? []
    return { ...prev, [habitId]: toggleDateInList(existing, date) }
  })
  
  // Debounce the API call
  const existing = pendingToggles.current.get(key)
  if (existing) clearTimeout(existing)
  
  const timer = setTimeout(() => {
    pendingToggles.current.delete(key)
    api.toggleLog(habitId, date).catch(() => {
      // Re-fetch authoritative state on failure
      api.fetchHabits().then(data => {
        setHabits(data.habits)
        setLogs(data.logs)
      })
    })
  }, 300)
  
  pendingToggles.current.set(key, timer)
}
```

**Why this is new:** B4 identifies "duplicate requests from double-click" and proposes "loading flags" (disable the button during the request). That prevents the user from clicking again but doesn't handle the rapid toggle race condition. This addresses a different failure mode: the user intentionally toggles twice in quick succession (check, then "oops, uncheck") and the two requests race on the server. Loading flags and debounce are complementary — flags prevent accidental duplicates; debounce prevents intentional rapid-fire races.

**Effort:** 20 minutes
**Files changed:** `src/hooks/useHabits.ts`
**Risk:** Low — the 300ms delay is imperceptible for single toggles; rapid toggles get the correct final state

---

## Updated Backlog

Integrated MM proposals. BACKLOG.md remains the single source of truth.

### Tier 1 — Critical fixes & safety (2.25 hours)

| # | ID | Feature | Est. | Rationale |
|---|-----|---------|------|-----------|
| 1 | B1 | Fix timezone bug (UTC→local) | 15 min | Data corruption — completions on wrong day |
| 2 | KK3 | Safe optimistic rollback | 15 min | Data-loss race condition in existing UI |
| 3 | LL3 | Silent data wipe prevention | 10 min | Corrupted file causes permanent data loss |
| 4 | JJ4 | Write-ahead backup + atomic writes | 15 min | Data loss prevention on crash |
| 5 | KK1 | Stale tab detection & date refresh | 20 min | Wrong-day toggles after midnight |
| 6 | B3 | Add aria-labels to day cells | 15 min | Accessibility baseline |
| 7 | LL5 | Toast timer fix + success feedback | 20 min | Fixes timer bug, adds confirmation UX |
| 8 | MM1 | Toggle habit validation | 10 min | Prevents orphan data from bad IDs |
| 9 | MM2 | Future date guard | 5 min | Prevents invisible out-of-range completions |
| 10 | MM4 | Data schema versioning | 15 min | Unblocks all future model upgrades |

### Tier 2 — High-impact quick wins (3.5 hours)

| # | ID | Feature | Est. | Rationale |
|---|-----|---------|------|-----------|
| 11 | LL1 | Day-of-week column identifiers | 15 min | Grid becomes rhythm-scannable |
| 12 | KK2 | Habit-colored completion cells | 25 min | Makes color picker meaningful |
| 13 | LL4 | Completion rate metric | 25 min | Forgiving alternative to streak-only |
| 14 | KK4 | Temporal momentum fade | 20 min | Grid communicates recency |
| 15 | JJ2 | Habit age awareness | 20 min | Stop showing misleading blank cells |
| 16 | II1 | Search & filter bar | 20 min | Essential at 10+ habits |
| 17 | LL2 | Weekly habit grid view | 45 min | Weekly frequency finally makes visual sense |
| 18 | JJ1 | Date range navigator | 30 min | Access to history beyond 14 days |
| 19 | JJ3 | Streak personal best | 45 min | "You've done better before" motivation |
| 20 | MM5 | Rapid toggle debounce | 20 min | Prevents server/client state divergence on fast clicks |
| 21 | MM3 | Cross-tab sync | 20 min | Multi-tab users see consistent data |

### Tier 3 — Meaningful features (4.5 hours)

| # | ID | Feature | Est. | Rationale |
|---|-----|---------|------|-----------|
| 22 | KK5 | Progressive inline onboarding | 1 hr | First-use experience |
| 23 | JJ5 | Responsive grid (7-day mobile) | 30 min | App is unusable on phones |
| 24 | II4 | Batch check-in | 1 hr | Power-user daily workflow |
| 25 | GG2 | Export/Import data | 2 hr | Data ownership and backup |

### Tier 4 — Model upgrades (9 hours, defer until Tiers 1–3 complete)

| # | ID | Feature | Est. | Rationale |
|---|-----|---------|------|-----------|
| 26 | HH1 | Flexible frequency targets | 3 hr | "3x/week" is a real need |
| 27 | HH3 | Habit lifecycle states | 2 hr | Paused/completed replaces binary archived |
| 28 | HH2 | Completion metadata (quality + notes) | 4 hr | Track how, not just whether |

### Parked (good ideas, not yet prioritized)

- BB5: Light/dark theme toggle (1.5 hr)
- GG3: Keyboard navigation (3 hr)
- II2: Habit difficulty rating (45 min)
- II3: Completion audio feedback (30 min)
- FF1: Manual habit ordering (1.5 hr)

---

## Recommendation: Change This Scheduled Task

This is review #47 producing proposals #170–#174. The backlog has been stable since review #42 — each new review adds 3–5 items to a queue of 23+ items, none of which get built. The marginal value of review #48 is near zero.

**Concrete recommendation:** Reconfigure this daily scheduled task to implement one Tier 1 item per run instead of writing another review. Items 1–10 above are all self-contained, independent, 5–20 minute fixes. A scheduled task that ships one fix per day would clear the entire safety tier in 10 days.

Alternatively: run a single session that implements all of Tier 1 (~2.25 hours) and Tier 2's quickest wins (items 11–13, ~1 hour) in one pass. That's ~3.25 hours of coding that transforms the app from "functional prototype with known bugs" to "correct, safe, rhythm-aware tracker."

The planning is done. The backlog is ordered. The effort estimates are realistic. The only thing left is to write code.

---

## Stats

- **Total proposals to date:** 174 (169 prior + 5 new MM-series)
- **Proposals implemented:** 0
- **Backlog items:** 28 ordered + 5 parked
- **Estimated total backlog effort:** ~20.25 hours
- **This review's focus:** API-level correctness, multi-tab behavior, schema infrastructure
- **Recommended next action:** Stop reviewing. Start implementing items 1–10.
