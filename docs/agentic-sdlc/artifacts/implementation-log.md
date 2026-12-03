# Implementation Log — FB-1: Filter flight search results by price and departure time

## Task Log

✅ TASK-01 | backend/data.js | No change (seed data intentionally untouched)
✅ TASK-02 | backend/store.js | Added `DEPART_WINDOWS`, `MAX_PRICE_RE`, `inWindow`, `parseFilters`; `searchFlights` now accepts optional `maxPrice` / `departWindow` (date errors first, AND semantics, blank = omitted, `Object.hasOwn` allow-list)
✅ TASK-03 | backend/server.js | `/api/flights` forwards `maxPrice` and `departWindow` to the store
✅ TASK-04 | backend/server.test.js | Added 6 API tests: back-compat + blank params; maxPrice (inclusive boundary, 0, decimal, all-routes); departWindow (all three windows + route); combined AND; invalid values (400 + exact messages); date error precedence
✅ TASK-05 | frontend/index.html | Added `#results-count`, filter panel (`#filters`, `#max-price`, `#depart-window`, `#clear-filters`, `#filter-error`); existing ids untouched
✅ TASK-06 | frontend/app.js | `state.filters`, `fetchFlights()` with stale-response guard, `resetFilters()` / `applyFilters()` / `clearFilters()`, 300 ms debounce on price, client-side price guard with inline error, count text ("N flights found" / "1 flight found"), filter-aware empty state with Clear filters button, reset only on route change, silent refresh reuses `fetchFlights()`
✅ TASK-07 | frontend/styles.css | `.filters` panel styles (flex-wrap, stacks ≤ 640 px), `.empty button` spacing
✅ TASK-08 | README.md | Documented `maxPrice` / `departWindow` in the API table
✅ TASK-09 | .github/copilot-instructions.md | Updated `/api/flights` route row and added a Filters row to the Frontend Element IDs table
✅ TASK-10 | Manual UI verification | Automated with a throwaway Playwright script (temp dir, not in repo, no project dependencies added): 17/17 checks passed — see below

## Deviations / Notes

- Playwright (`playwright-core`) was installed only in a temp folder outside the repo, used with the locally installed Chrome, and deleted afterwards. `package.json` is unchanged by this story.
- Date strip clicks keep filters (FR-12); a form search resets filters only when origin/destination changed (FR-13). A same-route form search with a different date keeps filters.
- If the price field holds an invalid value, a simultaneous departure-time change is not applied until the price is corrected (by design: nothing is sent while the inline error is shown).

## Test Results

Command: `node --test backend/server.test.js` (PowerShell blocks `npm`; same command as `npm test`)

```
✔ search, book, seat count, and cancel
✔ validation and overbooking are rejected
✔ GET /api/flights without filter params is unchanged and blank filters are ignored
✔ GET /api/flights filters by maxPrice (inclusive) and accepts 0 and decimals
✔ GET /api/flights filters by departWindow
✔ GET /api/flights combines maxPrice and departWindow with AND
✔ GET /api/flights rejects invalid maxPrice and departWindow with 400
✔ GET /api/flights reports date errors before filter errors
ℹ tests 8 · pass 8 · fail 0
```

Syntax: `node --check` passed for `backend/store.js`, `backend/server.js`, `frontend/app.js`.
App start: `node backend/server.js` → `http://localhost:3000` returned `200`; `GET /api/flights?...&maxPrice=260` returned only FB503. Server stopped afterwards.

## Manual UI Verification (browser, Chrome via Playwright)

| # | Check | Result |
|---|-------|--------|
| 1 | Panel hidden before search; visible after with defaults (empty price, Any time) | ✅ |
| 2 | Selector has exactly the 4 required options | ✅ |
| 3 | Max price 260 → only FB503, "1 flight found" | ✅ |
| 4 | Morning + 260 → "No flights match your filters" + Clear filters; click restores all | ✅ |
| 5 | Sort order preserved while changing filters | ✅ |
| 6 | Date pill click keeps filters | ✅ |
| 7 | New route search resets filters | ✅ |
| 8 | `-5` and `1e3` show inline error, results unchanged; valid value clears error | ✅ |
| 9 | Booking a filtered flight keeps the list filtered; seat count updated (59 left) | ✅ |
| 10 | Route with no flights shows "No flights on this route…" | ✅ |
| – | No page errors; layout checked at 1200 px and 400 px | ✅ |

## Repository Observation (for Stage 8)

`git status` shows a large unrelated delta in the working tree that predates this story (the old Next.js app files and `.gitignore` deleted, `backend/` and `frontend/` still untracked, `.env.local` untracked and no `.gitignore` present). This story did not cause it, but Stage 8 must **not** stage `.env.local` or unrelated deletions.

---

## ✅ VALIDATION PASSED — Test Coverage Check (@validation-hooks)

| Test Task | Expected File | Status |
|-----------|---------------|--------|
| TASK-04 (API tests for store + route) | backend/server.test.js | ✅ Exists; 6 new tests present |

- Test tasks in impl-plan: 1 (TASK-04); frontend covered by manual checklist (TASK-10) ✅
- `node --test backend/server.test.js` runs without crashing; tests executed: 8 (> 0), passed: 8, failed: 0
- No new test file, so no `package.json` script change needed

**Gate: PASS** — ready for Stage 6 (Code Review).
