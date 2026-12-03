# Implementation Plan — FB-1: Filter flight search results by price and departure time

**Prerequisite:** `design-review.md` verdict is **Go** ✅ (0 High, 3 Medium resolved in `architecture.md`).
**Run tests with:** `node --test backend/server.test.js` (or `npm test`).

## 1. Prioritized, Dependency-Ordered Task List

```
TASK-01 | File: backend/data.js              | -  | Priority: -    | NO CHANGE (seed data must stay intact; not a task)
TASK-02 | File: backend/store.js             | M  | Priority: HIGH | Add DEPART_WINDOWS, inWindow, parseFilters; extend searchFlights with maxPrice/departWindow (date errors first, AND filters)
TASK-03 | File: backend/server.js            | S  | Priority: HIGH | Forward q.get('maxPrice') and q.get('departWindow') to store.searchFlights
TASK-04 | File: backend/server.test.js       | M  | Priority: HIGH | API tests T1-T11 (store + route): back-compat, price, window, combos, boundaries, validation, blanks, error precedence
TASK-05 | File: frontend/index.html          | S  | Priority: MED  | Add #results-count, filter panel (#filters, #max-price, #depart-window, #clear-filters, #filter-error)
TASK-06 | File: frontend/app.js              | L  | Priority: MED  | state.filters, fetchFlights() with seq guard, readFilters() guard, resetFilters(), listeners (debounced), count text, empty state, route-change reset, silent-refresh uses helper
TASK-07 | File: frontend/styles.css          | S  | Priority: LOW  | Style .filters panel (flex-wrap, gap, responsive), inline error
TASK-08 | File: README.md                    | S  | Priority: LOW  | Document maxPrice / departWindow in the API table
TASK-09 | File: .github/copilot-instructions.md | S | Priority: LOW | Update API Routes row and Frontend Element IDs table with new ids
TASK-10 | Manual UI verification             | S  | Priority: MED  | Run the manual checklist (below) in a browser; record results for Stage 7
```

### Task details

**TASK-02 — `backend/store.js`** (risky: core search path, HIGH)
- Add `DEPART_WINDOWS` (`morning [300,720)`, `afternoon [720,1080)`, `evening [1080,1440)`), `MAX_PRICE_RE = /^\d+(\.\d+)?$/`, `inWindow(hhmm, [start, end])`.
- `parseFilters({ maxPrice, departWindow })`: trim strings; `null`/`undefined`/blank → omitted; invalid price → `HttpError(400, 'maxPrice must be a non-negative number')`; non-allow-listed window (use `Object.hasOwn`) → `HttpError(400, 'departWindow must be morning, afternoon or evening')`.
- `searchFlights`: keep existing date checks first, then `parseFilters`, then route → price (`<=`) → window filters → `withAvailability`.
- Do not touch booking functions.

**TASK-03 — `backend/server.js`**: one-line extension of the `/api/flights` handler; no business rules.

**TASK-04 — `backend/server.test.js`** (see test cases below).

**TASK-05 — `frontend/index.html`**: additive markup exactly as specified in architecture §10; existing ids untouched.

**TASK-06 — `frontend/app.js`**
1. Add `state.filters = { maxPrice: '', window: '' }` and `fetchSeq` counter.
2. `fetchFlights()` builds params from `state.query` + filters (omit unset); returns `null` if superseded by a newer call.
3. `runSearch` and `runSearchSilently` use `fetchFlights()`; ignore `null`.
4. Form submit: if `from`/`to` differ from `state.query`, call `resetFilters()` before `runSearch`.
5. `readFilters()` regex guard `/^\d+(\.\d+)?$/`; invalid non-blank → show `#filter-error`, do not fetch.
6. Listeners: `#max-price` `input` (300 ms debounce), `#depart-window` `change`, `#clear-filters` `click` → update state → `refreshResults()` (fetch + render, no skeleton/scroll).
7. `resetFilters()` clears state, DOM inputs and `#filter-error`.
8. `renderResults()`: set `#results-count` ("N flights found" / "1 flight found"); empty + active filters → "No flights match your filters" + class-based **Clear filters** button; empty without filters → existing message. DOM built with `el()`/`textContent` only.

**TASK-07 — `frontend/styles.css`**: additive `.filters` rules reusing `.field` / `.ghost` / `.form-error`, stacking inside the existing `max-width: 640px` media query.

### Test cases for TASK-04 (`backend/server.test.js`)

Setup: `withServer`, `future` date from the file; a small helper `search(base, qs)` returning `{ status, body }`. Seed: JFK→LAX = FB101 (08:00, $289), FB503 (18:30, $249).

1. **Back-compat:** JFK→LAX with no filter params returns FB101 and FB503 with the same fields as before (incl. `available`).
2. `maxPrice=260` returns only FB503.
3. Boundary: `maxPrice=249` includes FB503; `maxPrice=248.99` excludes it.
4. `maxPrice=0` returns `200` and `[]`.
5. `departWindow=morning` → FB101; `evening` → FB503 (JFK→LAX); `afternoon` on ORD→LAX → FB502.
6. Window membership on other routes: FB501 (06:45) and FB401 (11:00) morning; FB202 (17:45) afternoon; FB402 (19:40) evening.
7. Combined: `maxPrice=260&departWindow=morning` → `[]`; `maxPrice=300&departWindow=evening` → FB503.
8. Filters with no `from`/`to` apply across all routes (e.g. `maxPrice=100` returns only flights priced ≤ 100: FB301, FB501).
9. Invalid values each return `400` with non-empty `error`: `maxPrice=abc`, `-5`, `Infinity`, `1e3`; `departWindow=night`, `Morning`, `constructor`.
10. Blank `maxPrice=&departWindow=` behaves as omitted (equals case 1).
11. Invalid date together with invalid filter returns the date error message.
12. Existing tests (search/book/cancel, validation/overbooking) remain unchanged and pass.

**Coverage target:** every validation branch in `parseFilters`, both filter predicates, and each window (per @test-strategy). Assert response bodies, not just status codes.

## 2. Blocked Tasks

- TASK-03 is blocked by TASK-02 (store signature must exist).
- TASK-04 is blocked by TASK-03 (tests go through HTTP).
- TASK-05 has no hard dependency but is ordered after TASK-04 so the API contract is verified first.
- TASK-06 is blocked by TASK-04 (API contract verified) and TASK-05 (needs the element ids).
- TASK-07 is blocked by TASK-05.
- TASK-08, TASK-09 are blocked by TASK-04 (document the verified contract).
- TASK-10 is blocked by TASK-06 and TASK-07.

## 3. Validation Plan

| Task | Completion check |
|------|------------------|
| TASK-02 | Store returns filtered results; with no params output is identical to before |
| TASK-03 | `GET /api/flights?from=JFK&to=LAX&date=<future>&maxPrice=260` returns `200` with FB503 only |
| TASK-04 | `node --test backend/server.test.js` passes (existing + new cases) |
| TASK-05 | Page loads; filter panel and count element exist; all pre-existing ids still present |
| TASK-06 | Changing a filter updates results without reload; sort preserved; date pill keeps filters; new route resets them; booking/cancel refresh keeps filters |
| TASK-07 | Panel is aligned and wraps at ≤ 640 px; no visual regression to the results list |
| TASK-08/09 | Docs list the new parameters and ids |
| TASK-10 | Manual checklist below all ticked |

### Manual UI checklist (for TASK-10 / Stage 7)

1. Before any search, no filter panel is visible; after Search JFK→LAX it appears with Max price empty and "Any time".
2. Selector shows exactly Any time / Morning (05:00–11:59) / Afternoon (12:00–17:59) / Evening (18:00–23:59).
3. Max price `260` → only FB503; header reads "1 flight found".
4. Select Morning with price 260 → "No flights match your filters" + Clear filters; click restores 2 flights.
5. With a filter active, click Cheapest / Fastest / Earliest — order changes, filter stays.
6. Click another date pill — filters stay applied and results refresh.
7. Change origin/destination and Search — filters reset (empty price, Any time).
8. Enter `-5` or `1e3` — inline error, results unchanged, no request error screen.
9. Book a filtered flight and cancel it from My trips — seat counts update and the filtered list stays filtered.
10. A route with no flights (e.g. JFK→SEA) and no filters shows "No flights on this route…".

## 4. Out-of-Scope Reminder

Do **not**: filter by duration/airline/seats/stops/arrival; change booking, cancellation, seat availability or "My trips"; persist filters across reloads (localStorage/URL); add endpoints, response fields or dependencies; modify `backend/data.js` seed data or any existing frontend element id; add currency selection.
