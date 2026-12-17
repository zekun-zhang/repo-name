# Feature Review — 2026-12-17

## State of the Project

**Honest assessment:** This repo has 41 planning documents containing 148+ feature proposals across 31 series (A–FF). Zero proposals have been implemented. The app is exactly what it was at initial build: a 14-day grid, streak counter, archive toggle, color picker. Every review adds more proposals; none removes the gap between planning and building.

This review breaks that pattern. It proposes 5 genuinely novel features (not retreads of existing proposals), documents the reasoning clearly, and ends with a recommendation to stop planning and start shipping.

---

## Codebase Audit Findings (Bugs & Gaps)

Before new features, these existing issues deserve attention:

| # | Issue | Severity | Location |
|---|-------|----------|----------|
| B1 | **Timezone bug**: `todayISO()` returns UTC date, not local — completions near midnight may land on wrong day | High | `src/utils.ts` |
| B2 | **Archive/unarchive endpoints accept nonexistent IDs** silently | Low | `server/index.js` |
| B3 | **Day cells lack `aria-label`** — screen readers can't identify dates | Medium | `src/HabitTable.tsx` |
| B4 | **No button disabled states** during API calls — double-click can fire duplicate requests | Medium | `src/HabitForm.tsx` |
| B5 | **Unused asset**: `src/assets/hero.png` referenced nowhere | Low | — |
| B6 | **Coverage output directories committed to repo** (`server/cov-out/`, `server/coverage/`) | Low | — |

---

## New Feature Proposals: GG Series

### GG1: Ghost Mode — See Your Past Self

**What:** Overlay a faint "ghost" of your completions from exactly 4 weeks ago onto the current 14-day grid. Each day cell that was completed 28 days prior shows a subtle dotted border or watermark behind today's state.

**Why this is different from existing proposals:** No prior proposal addresses temporal self-comparison at the interaction level. Analytics proposals (heatmaps, sparklines, scores) add new screens or metrics. Ghost Mode modifies the *existing* view — the grid the user already looks at every day — adding information without adding UI surface area.

**Psychological mechanism:** "Ghost car" racing works because the competitor is yourself-in-the-past. It triggers social comparison bias directed inward. A user who completed 6/7 days four weeks ago but only 3/7 this week sees the gap viscerally without needing a chart.

**Implementation:**
- Backend: no changes — logs already contain the needed data
- Frontend: in `HabitTable.tsx`, when rendering each day cell, also check if `logs[habitId]` contains the date 28 days prior. If yes, add a `ghost-completed` CSS class
- CSS: `.ghost-completed` gets a dashed border or faint inner shadow in the habit's color at 25% opacity
- Cost: ~30 lines of code. No new API calls, no new state.

**Scope:** Small. Ship in a single session.

---

### GG2: Data Sovereignty — Export & Backup

**What:** A "Download My Data" button that exports all habits and logs as a JSON file. A corresponding "Restore from Backup" that imports that file, with a confirmation dialog showing what will be overwritten.

**Why this matters:** The app stores data in a single `server/data.json` file with no backup mechanism. One bad write, accidental deletion, or server reset loses everything. For a tool that tracks *personal consistency over time*, data loss is catastrophic to user trust.

**Why it's not been proposed:** Prior reviews focus on adding features *into* the app. This is about giving the user an escape hatch *out of* it. It's infrastructure, not product, so it's unglamorous — but it's the single most trust-building feature possible.

**Implementation:**
- Backend: `GET /api/export` returns `data.json` contents with `Content-Disposition: attachment`
- Backend: `POST /api/import` accepts a JSON body matching the data schema, validates it, and replaces `data.json` (after backing up the current one to `data.backup.json`)
- Frontend: "Export" button triggers download via a hidden anchor. "Import" button opens a file picker, reads the JSON, shows a summary ("12 habits, 847 completions — this will replace your current data"), and confirms before posting.
- Validation: check that habit IDs are unique strings, frequencies are valid, log dates are parseable. Reject malformed files.

**Scope:** Medium. ~100 lines backend, ~80 lines frontend.

---

### GG3: Keyboard-First Daily Driver Mode

**What:** Full keyboard navigation for the habit grid. `j`/`k` move between habits, `h`/`l` move between days, `Space` toggles completion, `n` opens new-habit form, `a` archives focused habit, `/` focuses the (new) filter input.

**Why this is different:** The accessibility proposal (BB1) addresses screen reader support and ARIA roles. This is about *speed* for sighted power users. A daily-use tool that requires mouse clicks for every interaction is slower than it needs to be. Vim-style navigation is a proven pattern for tools used habitually (pun intended).

**Psychological mechanism:** Reducing interaction friction directly increases completion rates. If toggling today's habits takes 3 seconds with keyboard vs 10 seconds with mouse navigation, the user is 3x more likely to do it during a brief moment of motivation.

**Implementation:**
- Add a `useFocusGrid(rows, cols)` hook managing a 2D cursor position
- Render a visible focus ring on the active cell (not browser default — a custom colored ring matching the habit's color)
- Bind keys in a `useEffect` with `keydown` listener, only active when grid is focused
- `tabIndex={0}` on the grid container, `-1` on individual cells

**Scope:** Medium. ~120 lines for the hook + key bindings + focus styles.

---

### GG4: Habit Constellations — Linked Habit Graph

**What:** Let users draw causal connections between habits ("Morning run → Better focus → More reading"). Visualize these as a small node-link diagram. When a habit breaks its streak, visually highlight downstream connected habits as "at risk."

**Why this is creative:** Every existing proposal treats habits as independent entities with independent metrics. But in reality, habits form causal chains — exercise improves sleep, sleep improves focus, focus improves work output. Capturing this structure lets the app reflect how the user actually experiences their habits.

**Why it's not a metric:** This isn't a score or a chart. It's a *model* — a user-defined causal map of their own behavior. The "at risk" highlighting is a *prediction*, not a measurement. This makes the app feel like it understands the user's life, not just their data.

**Implementation:**
- Data model: add a `links` array to the data store: `{from: habitId, to: habitId, label?: string}[]`
- Backend: `POST /api/links` to create, `DELETE /api/links/:from/:to` to remove
- Frontend: a simple SVG overlay or a dedicated "Connections" panel using force-directed layout (d3-force is ~12KB). Nodes are habit names with their colors, edges are arrows.
- "At risk" logic: if habit A links to habit B, and A's streak just broke (was ≥3, now 0), add a pulsing amber ring around B for 24 hours.

**Scope:** Large. ~200 lines backend, ~300 lines frontend. Would benefit from a router to give it its own view.

---

### GG5: Progressive Web App — Offline-First

**What:** Register a service worker that caches the app shell and intercepts API calls. When offline, serve cached data and queue mutations. When back online, replay the queue and reconcile.

**Why this is foundational:** The habit tracker only works when the Express server is running and reachable. That's fine for local development but fatal for real use. If a user opens the app on their phone during a commute (no signal), they can't mark habits complete. The moment of motivation is lost.

**Why no one proposed this:** Prior reviews think about the app as a feature problem. This is an *availability* problem. It's the difference between a toy project and a tool someone actually relies on.

**Implementation:**
- Service worker: cache `index.html`, JS/CSS bundles, and fonts on install. Use network-first strategy for API calls, falling back to IndexedDB cache.
- Offline queue: when a mutation fails (toggle, create, edit), store it in IndexedDB with a timestamp. On reconnect (`navigator.onLine` event), replay in order.
- Conflict resolution: if a toggle was queued offline for a date that was also toggled on another device (unlikely for single-user, but correct to handle), last-write-wins by timestamp.
- Manifest: add `manifest.json` for installability — name, icons, theme color, `display: standalone`.

**Scope:** Large. ~150 lines service worker, ~100 lines offline queue, ~50 lines manifest/registration. Requires understanding of service worker lifecycle.

---

## Backlog Recommendation

### The Planning Trap

This project has spent **48 days** (Oct 9 – Dec 17) producing planning documents. In that time:
- 41 documents written
- 148+ features proposed
- 0 features implemented
- 0 bugs fixed

The backlog is not the bottleneck. *Starting* is the bottleneck.

### What to Build Next (Ordered)

| Priority | Item | Why first | Effort |
|----------|------|-----------|--------|
| 1 | **B1: Fix timezone bug** | It's a correctness bug in the core loop. Everything else builds on wrong foundations if dates are wrong. | 30 min |
| 2 | **GG2: Export/Backup** | Protects existing user data before adding complexity. Zero risk of breaking things. | 2 hours |
| 3 | **GG1: Ghost Mode** | Highest novelty-to-effort ratio. ~30 lines. Ships in one session. Users see value on day 1. | 1 hour |
| 4 | **B3: Aria labels on day cells** | Small fix, big accessibility win. | 20 min |
| 5 | **GG3: Keyboard navigation** | Transforms daily interaction speed. No backend changes needed. | 3 hours |
| 6 | **GG5: PWA/Offline** | Makes the app usable as an actual daily tool. | 6 hours |
| 7 | **GG4: Habit Constellations** | Most creative and differentiating feature, but needs a router first. | 8 hours |

### What to Stop Doing

1. **Stop writing new planning documents** until items 1-3 above are shipped.
2. **Archive all 41 planning docs** to a `docs/archive/` folder. The root directory should contain code, not plans.
3. **Delete or consolidate** the 16 FEATURES_v*.md files into a single `docs/FEATURE_HISTORY.md` for reference.

### Items from Prior Reviews Worth Keeping

From the 148 proposals, these 5 have the best effort-to-impact ratio and don't duplicate the GG series:

| ID | Name | From | Why keep |
|----|------|------|----------|
| FF1 | Manual habit ordering | FF-series | Small scope, high daily-use impact |
| CC4 | Velocity indicator | CC-series | Simple trend arrow, no new views needed |
| C3 | Anchor statement | C-series | One text field per habit, strong psychological grounding |
| A2 | Habit categories/tags | A-series | Organizational primitive needed before the list grows |
| EE4 | Retirement ceremony | EE-series | Delightful, tiny, emotionally resonant |

Everything else can wait until the app has real users generating real feedback.

---

## Summary

The habit tracker works. It's simple, correct (minus the timezone bug), and has a solid foundation. What it needs is not more ideas — it has 148 of those. It needs someone to `git checkout -b feature/fix-timezone` and write 15 lines of code.

This review proposes 5 features (Ghost Mode, Data Export, Keyboard Nav, Habit Constellations, PWA) that are genuinely novel relative to all prior proposals. It recommends shipping the timezone fix and data export first, Ghost Mode second, and stopping all further planning until those three are done.
