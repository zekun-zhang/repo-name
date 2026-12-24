# Feature Review — 2026-12-24

## Honest Assessment

This is review **#48**. There are **174 proposals and 0 implementations**. The backlog (`BACKLOG.md`) has been stable and well-ordered since review #42. Each new review adds 3-5 items that join a queue nobody is working through.

This review will not rehash existing proposals. Instead, it focuses on three things:
1. A short list of genuinely overlooked features (not variations of existing proposals)
2. Cleanup of the documentation sprawl (28 FEATURE_REVIEW files, 14 FEATURES files)
3. A realistic implementation roadmap

---

## Codebase Snapshot (Dec 24, 2026)

| File | Lines | Purpose |
|------|-------|---------|
| `src/App.tsx` | 109 | Root component: header, form, table, archived list |
| `src/App.css` | 416 | All styling, dark theme, responsive grid |
| `src/types.ts` | 14 | Habit and HabitLog types |
| `src/api.ts` | 63 | 7 API functions (fetch, create, update, toggle, archive, unarchive, delete) |
| `src/utils.ts` | 70 | ID gen, date helpers, streak calculation |
| `src/hooks/useHabits.ts` | 139 | State management, optimistic updates |
| `src/components/HabitForm.tsx` | 59 | Create form with name, frequency, color |
| `src/components/HabitTable.tsx` | 86 | Table layout with 14-day header |
| `src/components/HabitRow.tsx` | 179 | Per-habit row: label, streak, day cells, inline edit, actions |
| `server/app.js` | 180 | Express REST API with file-based JSON storage |
| `server/index.js` | ~10 | Server entry point |
| `index.html` | 13 | HTML shell (title still says "habit-tracker") |

**Working features:** Create, edit, archive/unarchive, delete habits. Toggle daily completions on a 14-day grid. Streak display (daily + weekly). Optimistic UI with error rollback. Toast error notifications. Color picker per habit.

**Known bugs (10):** Timezone (B1), archive accepts bad IDs (B2), no aria-labels (B3), double-click duplicates (B4), unused asset (B5), committed coverage dirs (B6), optimistic rollback race (B7), toast timer leak (B8), toggle accepts nonexistent habits (B9), wrong page title (B10).

---

## New Proposals (NN Series)

These are features that genuinely do not appear anywhere in the 174 prior proposals, the BACKLOG.md, or the parked/dropped lists. I verified each against all 47 review files.

### NN1: Deterministic Auto-Color from Habit Name

**Problem:** Every new habit defaults to `#6366f1` (indigo). The color picker exists but most users won't use it. After 5 habits, the grid is a wall of identical indigo. Finding 7 from review #47 identified this; the parked list has "auto color palette rotation" but no proposal was ever written for it.

The parked item implies cycling through a fixed palette (habit 1 = red, habit 2 = blue, etc.). That breaks when habits are deleted and re-created — the rotation index gets out of sync.

**Solution:** Generate a stable color from the habit name using a simple hash → HSL mapping. Same name always produces the same color. Different names produce visually distinct colors. No palette to maintain, no rotation state.

```typescript
// src/utils.ts
export function colorFromName(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  const hue = ((hash % 360) + 360) % 360
  return `hsl(${hue}, 65%, 55%)`
}
```

The user can still override with the color picker. This just makes the default meaningful instead of always-indigo.

**Effort:** 10 minutes
**Files changed:** `src/utils.ts`, `src/components/HabitForm.tsx`
**Risk:** Very low — changes only the default; color picker still works

---

### NN2: Completion Celebration on Full Daily Check-In

**Problem:** The app gives no positive feedback when the user completes all their habits for the day. The only feedback is error toasts when things go wrong. Positive reinforcement is a core habit-formation principle (cue → routine → reward), and the app is missing the reward step entirely.

This is distinct from:
- II3 (audio feedback per completion) — that's per-toggle sound effects
- KK5 (onboarding) — that's first-run guidance
- LL5 (toast fix + success feedback) — that proposes success toasts for individual actions

No prior proposal covers "you finished all your habits for today" as a distinct event.

**Solution:** After a toggle that results in all active daily habits being checked for today, show a brief celebratory banner that auto-dismisses:

```typescript
// In useHabits.ts, after a successful toggle:
const allDone = activeHabits
  .filter(h => h.frequency === 'daily')
  .every(h => updatedLogs[h.id]?.includes(today))

if (allDone && activeHabits.filter(h => h.frequency === 'daily').length > 0) {
  showToast('All done for today!', 'success')
}
```

Add a `.toast-success` CSS class with a green gradient instead of the error red. The existing toast infrastructure handles display and auto-dismiss.

**Effort:** 15 minutes
**Files changed:** `src/hooks/useHabits.ts`, `src/App.css`, `src/App.tsx`
**Risk:** Very low — reuses existing toast; only triggers when all daily habits are complete

---

### NN3: Data Integrity Health-Check Endpoint

**Problem:** The server stores habits and logs in a flat JSON file with no referential integrity enforcement. Over time, the data can accumulate:
- Orphan log entries (logs for deleted habits) — B9/MM1 prevents new ones, but doesn't clean existing
- Duplicate dates in a log array (the toggle logic adds/removes, but a race or manual edit could duplicate)
- Invalid date strings that passed old validation
- Habits missing required fields (from manual data.json edits)

No prior proposal addresses data inspection or cleanup. MM4 (schema versioning) handles format migrations but not data anomalies within a valid schema.

**Solution:** Add a `GET /api/health` endpoint that reads data.json and reports anomalies without modifying anything:

```javascript
app.get('/api/health', async (_req, res) => {
  const data = await readData()
  const habitIds = new Set(data.habits.map(h => h.id))
  const issues = []

  // Orphan logs
  for (const id of Object.keys(data.logs)) {
    if (!habitIds.has(id)) {
      issues.push({ type: 'orphan_log', habitId: id, entries: data.logs[id].length })
    }
  }

  // Duplicate dates
  for (const [id, dates] of Object.entries(data.logs)) {
    const unique = new Set(dates)
    if (unique.size !== dates.length) {
      issues.push({ type: 'duplicate_dates', habitId: id, count: dates.length - unique.size })
    }
  }

  // Missing fields
  for (const h of data.habits) {
    const missing = ['id', 'name', 'frequency', 'color', 'createdAt'].filter(f => !h[f])
    if (missing.length) {
      issues.push({ type: 'missing_fields', habitId: h.id, fields: missing })
    }
  }

  res.json({
    ok: issues.length === 0,
    habits: data.habits.length,
    logEntries: Object.values(data.logs).flat().length,
    issues,
  })
})
```

A companion `POST /api/health/fix` could auto-repair (delete orphans, deduplicate dates), but the read-only endpoint is the safe first step.

**Effort:** 20 minutes
**Files changed:** `server/app.js`
**Risk:** Very low — read-only endpoint, no data modification

---

## Documentation Sprawl

The repo currently contains **42 planning documents** that are not source code:

- 24 `FEATURE_REVIEW_*.md` files (Oct 29 – Dec 24)
- 14 `FEATURES_*.md` files (v3 through v16, plus NEW, FINAL, AND_BACKLOG)
- `PLAN.md`, `ROADMAP.md`, `FEATURE_PLAN.md`
- `BACKLOG.md` (the canonical source of truth)

Only `BACKLOG.md` is authoritative. The rest are historical artifacts from this recurring scheduled task. They total tens of thousands of words of planning for a ~1,358-line app.

**Recommendation:** Archive all historical documents into a `docs/archive/` directory. Keep only `BACKLOG.md` at root. This reduces noise for anyone opening the repo and makes the single source of truth obvious.

---

## Updated Backlog

No structural changes to the backlog. NN1-NN3 slot into existing tiers:

- **NN1 (auto-color)** → Tier 2 after item 12 (habit-colored cells). Effort: 10 min. These are complementary: NN1 gives habits distinct default colors, item 12 uses those colors in the grid.
- **NN2 (completion celebration)** → Tier 2 after item 13 (completion rate). Effort: 15 min. Both address positive feedback loops.
- **NN3 (health-check endpoint)** → Tier 1 after item 10 (schema versioning). Effort: 20 min. This is the diagnostic complement to the preventive fixes in items 8-9.

Updated Tier 1 total: ~2.75 hours (was 2.25).
Updated Tier 2 total: ~4 hours (was 3.75).

---

## Implementation Priority — What to Build First

The backlog is stable. Here are the top 5 items ranked by impact-per-minute, all independent, all under 15 minutes:

| Rank | ID | What | Why | Minutes |
|------|-----|------|-----|---------|
| 1 | B10 | Fix page title | 5-second fix, visible to every user | 1 |
| 2 | B1 | Fix timezone bug | Data corruption — completions land on wrong day | 15 |
| 3 | MM2 | Future date guard | 4-line server change, prevents invalid data | 5 |
| 4 | MM1 | Toggle habit validation | 3-line server change, prevents orphan data | 10 |
| 5 | NN1 | Auto-color from name | 10-line change, every new habit looks distinct | 10 |

These 5 items total ~41 minutes and fix the two most impactful bugs while adding the most visible UX improvement. They should be the first implementation session.

---

## Stats

- **Total proposals to date:** 177 (174 prior + 3 new NN-series)
- **Proposals implemented:** 0
- **Backlog items:** 31 ordered + 5 parked
- **Estimated total backlog effort:** ~21.25 hours
- **This review's focus:** Genuinely novel features only, documentation cleanup, tight implementation priority
- **Recommended next action:** Implement items B10, B1, MM2, MM1, NN1 — 41 minutes of work, maximum visible impact
