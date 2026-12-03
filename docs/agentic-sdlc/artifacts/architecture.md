# Architecture — FB-1: Filter flight search results by price and departure time

## Requirements Completeness Validation (Stage 2 gate)

| # | Required section in `requirements.md` | Status |
|---|---------------------------------------|--------|
| 1 | Jira Story (key FB-1, summary, URL) | ✅ Present |
| 2 | Problem Statement | ✅ Present |
| 3 | Goals | ✅ Present |
| 4 | Non-Goals | ✅ Present |
| 5 | Functional Requirements (FR-01 … FR-15, each with a pass/fail criterion) | ✅ Present |
| 6 | Non-Functional Requirements | ✅ Present |
| 7 | Risks and Assumptions | ✅ Present |
| 8 | Open Questions (OQ-1 … OQ-6, all answered with default decisions) | ✅ Present |

Content quality: FRs are numbered and testable ✅ · Non-Goals explicit ✅ · all Open Questions answered ✅ · story key present ✅ (the key format is `FB-1`, from the `FB` Jira project, not `KT-XX`).
**Gate result: PASS** — proceeding with design.

---

# Section 1 — High-Level Architecture Overview

## 1. Jira Story

**FB-1** — Filter flight search results by price and departure time (https://vaideagi72.atlassian.net/browse/FB-1)

## 2. System Architecture

The feature extends the existing single search path without adding components:

`frontend/app.js` (state + UI) → `GET /api/flights` in `backend/server.js` (parses query params only) → `store.searchFlights` in `backend/store.js` (validates, filters, adds availability) → `backend/data.js` (static schedule).

- **Backend:** `searchFlights` gains two optional inputs, `maxPrice` and `departWindow`. Validation and filtering rules live in the store; `server.js` only forwards `q.get('maxPrice')` and `q.get('departWindow')` (raw strings or `null`).
- **Frontend:** a new `state.filters` object (`{ maxPrice: '', window: '' }`) is kept **separate from `state.query`**. A single helper, `fetchFlights()`, builds the query string from `state.query` + `state.filters`, so every flights fetch (search, date pill, filter change, silent refresh after booking/cancel) applies the active filters. Sorting stays client-side and untouched.
- **Data:** no changes to `data.js` or the flight/booking shapes. Filtered results are the same objects as today (`Flight + { date, available }`), just fewer of them.

## 3. Component Diagram

```mermaid
graph TB
    subgraph Frontend [Frontend - vanilla JS - MODIFIED]
        UI[Filter panel: #max-price, #depart-window, #clear-filters<br/>NEW in index.html]
        ST[state.filters + fetchFlights - NEW in app.js]
        RR[renderResults: count + empty state - MODIFIED]
    end
    subgraph Backend [Backend - Node http]
        SV[server.js GET /api/flights<br/>forward 2 new params - MODIFIED]
        SS[store.js searchFlights<br/>validate + filter - MODIFIED]
        DT[data.js flights - UNCHANGED]
    end
    TS[server.test.js - new cases - MODIFIED]

    UI -->|change / input debounced| ST
    ST -->|GET /api/flights?from&to&date&maxPrice&departWindow| SV
    SV -->|store.searchFlights| SS
    SS -->|reads| DT
    SS -->|filtered flights or HttpError 400| SV
    SV -->|JSON| ST
    ST --> RR
    TS -.->|HTTP tests| SV
```

## 4. Key Components and Responsibilities

| Component | Current Role | Change Required | Reason |
|-----------|--------------|-----------------|--------|
| `backend/store.js` | Business rules, validation, search | Add `parseMaxPrice`, `DEPART_WINDOWS`, filter step in `searchFlights` | Keep rules in the data layer; throw `HttpError(400)` |
| `backend/server.js` | Routing, JSON, static files | Pass two extra query params to `searchFlights` | Route stays parse-and-delegate |
| `backend/data.js` | Airports + schedule | None | Seed data integrity |
| `frontend/index.html` | Markup | Add filter panel and result-count element | FR-01, FR-02, FR-10 |
| `frontend/app.js` | UI logic, API calls | Filter state, `fetchFlights()`, listeners, count, empty state | FR-09 … FR-13 |
| `frontend/styles.css` | Styling | Styles for `.filters` panel | Consistent look, responsive wrap |
| `backend/server.test.js` | API tests | New filter/validation/back-compat tests | FR-15 |
| `README.md`, `.github/copilot-instructions.md` | Docs | Document the optional params | OQ-6 |

## 5. Data Flow

1. User edits *Max price* (debounced 300 ms) or changes *Departure time* → listener updates `state.filters`.
2. `app.js` calls `refreshResults()` → `fetchFlights()` → `GET /api/flights?from&to&date[&maxPrice][&departWindow]` (unset filters omitted).
3. `server.js` forwards the raw params to `store.searchFlights`.
4. The store validates the date (existing errors first), then the filters (`HttpError(400)` on bad input), filters flights by route/price/window, and adds availability.
5. `server.js` returns `200` with the array, or `{ error }` with the `HttpError` status.
6. `app.js` ignores the response if a newer request has started (sequence counter), stores `state.flights`, and `renderResults()` sorts client-side, updates the "N flights found" text and renders either cards or the correct empty state.

---

# Section 2 — Implementation Details

## 6. Impacted Files

| File | Change type | Reason |
|------|-------------|--------|
| `backend/store.js` | Modify | New validation + filtering in `searchFlights` |
| `backend/server.js` | Modify (1 line) | Forward `maxPrice` / `departWindow` |
| `backend/server.test.js` | Modify (add tests) | Cover each filter, combination, boundaries, invalid values, back-compat |
| `frontend/index.html` | Modify (additive) | Filter panel + `results-count` |
| `frontend/app.js` | Modify | State, fetch helper, handlers, rendering |
| `frontend/styles.css` | Modify (additive) | `.filters` styles |
| `README.md` | Modify | API table row/params |
| `.github/copilot-instructions.md` | Modify | API Routes + Frontend Element IDs tables |

No files created or deleted; `backend/data.js` untouched.

## 7. Data Model Changes

None to persisted/returned shapes. New in-memory, backend-only constant and frontend-only state:

```javascript
// backend/store.js — inclusive start, exclusive end, in minutes since midnight
const DEPART_WINDOWS = {
  morning:   [5 * 60, 12 * 60],   // 05:00–11:59
  afternoon: [12 * 60, 18 * 60],  // 12:00–17:59
  evening:   [18 * 60, 24 * 60],  // 18:00–23:59
};

// frontend/app.js
state.filters = { maxPrice: '', window: '' }; // '' = not set
```

Flights departing 00:00–04:59 match no window (none in seed data; noted as risk R4).

## 8. API Contract Changes (per @api-design)

### GET /api/flights (Modified)

**New optional query parameters**
- `maxPrice` (number, ≥ 0, decimals allowed) — only flights with `price <= maxPrice` (inclusive)
- `departWindow` (`morning` | `afternoon` | `evening`, lowercase) — only flights whose `departs` is inside the window

**Success:** `200` — array of flights, **same shape as today** (`Flight + { date, available }`). Filters combine with AND, and with `from`/`to`.
**Errors (`{ "error": "<message>" }`)**
- `400` `{ "error": "maxPrice must be a non-negative number" }` — for `abc`, `-5`, `Infinity`, `1e3`, `0x10`
- `400` `{ "error": "departWindow must be morning, afternoon or evening" }` — for any other non-blank value (e.g. `night`, `Morning`)
- Existing `400` date errors are unchanged and take precedence (date validated first).

**Blank handling:** `maxPrice=` / `departWindow=` (empty or whitespace) is treated as omitted (OQ-2).

**Backward compatibility:** HTTP verb, path, response shape and all existing fields are unchanged; requests without the new params return exactly what they do today. No existing field is removed or renamed. Status codes stay within the set already in use (200/400). No authentication changes, no personal data exposed.

**Examples**

| Request | Result (seed data) |
|---------|--------------------|
| `?from=JFK&to=LAX&date=D&maxPrice=260` | FB503 only (249; FB101 is 289) |
| `?from=JFK&to=LAX&date=D&departWindow=morning` | FB101 only |
| `?from=JFK&to=LAX&date=D&maxPrice=260&departWindow=morning` | `[]` |
| `?from=JFK&to=LAX&date=D&maxPrice=249` | FB503 (boundary inclusive) |
| `?...&maxPrice=0` | `[]` |
| `?...&maxPrice=abc` / `-1` / `departWindow=night` | `400` |

## 9. Store Logic Changes (`backend/store.js`)

```javascript
const MAX_PRICE_RE = /^\d+(\.\d+)?$/;

function parseFilters({ maxPrice, departWindow }) {
  const filters = {};
  const price = typeof maxPrice === 'string' ? maxPrice.trim() : maxPrice;
  if (price !== undefined && price !== null && price !== '') {
    if (!MAX_PRICE_RE.test(String(price))) throw new HttpError(400, 'maxPrice must be a non-negative number');
    filters.maxPrice = Number(price);
  }
  const win = typeof departWindow === 'string' ? departWindow.trim() : departWindow;
  if (win !== undefined && win !== null && win !== '') {
    if (!Object.hasOwn(DEPART_WINDOWS, win)) {
      throw new HttpError(400, 'departWindow must be morning, afternoon or evening');
    }
    filters.window = DEPART_WINDOWS[win];
  }
  return filters;
}

function searchFlights({ from, to, date, maxPrice, departWindow }) {
  // existing date validation first (unchanged)…
  const { maxPrice: cap, window: win } = parseFilters({ maxPrice, departWindow });
  return flights
    .filter((f) => (!from || f.from === from) && (!to || f.to === to))
    .filter((f) => cap === undefined || f.price <= cap)
    .filter((f) => !win || inWindow(f.departs, win))
    .map((f) => withAvailability(f, date));
}
```

- `inWindow(hhmm, [start, end])` converts `HH:MM` to minutes and tests `start <= m < end`.
- `Object.hasOwn` (Node 16.9+; project requires 18+) prevents prototype keys like `constructor` being accepted as a window.
- Validation is two-stage per @api-design: format (400) before filtering; no state is mutated by search.
- `createBooking`, `cancelBooking`, `getBooking`, `listBookings` are unchanged.

**`server.js` change** (one handler, still parse-and-delegate):

```javascript
return send(res, 200, store.searchFlights({
  from: q.get('from'), to: q.get('to'), date: q.get('date'),
  maxPrice: q.get('maxPrice'), departWindow: q.get('departWindow'),
}));
```

## 10. UI Changes

**`frontend/index.html`** — inside `#results-section`, add (existing ids untouched):
- Under `#results-sub`: `<p class="muted" id="results-count"></p>` (no `aria-live`; `#results` is already a polite live region, avoiding double announcements)
- Between `#date-strip` and `#results`: a filter panel
  ```html
  <div class="filters" id="filters" role="group" aria-label="Filters">
    <div class="field">
      <label for="max-price">Max price (USD, per person)</label>
      <input type="number" id="max-price" min="0" step="1" inputmode="decimal" placeholder="Any" />
    </div>
    <div class="field">
      <label for="depart-window">Departure time</label>
      <select id="depart-window">
        <option value="">Any time</option>
        <option value="morning">Morning (05:00–11:59)</option>
        <option value="afternoon">Afternoon (12:00–17:59)</option>
        <option value="evening">Evening (18:00–23:59)</option>
      </select>
    </div>
    <button type="button" class="ghost" id="clear-filters">Clear filters</button>
    <p class="form-error" id="filter-error" role="alert"></p>
  </div>
  ```
  New ids: `filters`, `max-price`, `depart-window`, `clear-filters`, `filter-error`, `results-count`. The empty-state **Clear filters** button is created in JS with a class (not an id) to avoid duplicate ids and calls the same `resetFilters()` + refresh handler.

**`frontend/app.js`**
- Add `state.filters` and a `filterSeq` counter.
- `fetchFlights()` builds `URLSearchParams` from `state.query` and appends `maxPrice` / `departWindow` only when set; increments `filterSeq`, returns `null` if superseded.
- `runSearch(query)` uses `fetchFlights()`. The form `submit` handler resets filters (`resetFilters()`) **only when from/to differ from the previous `state.query`**, so a new route resets (FR-13) while date-pill clicks (`runSearch({...state.query, date})`) leave filters intact (FR-12).
- `runSearchSilently()` uses `fetchFlights()` so booking/cancel refreshes keep filters (risk R1).
- `#max-price` `input` (debounced 300 ms) and `#depart-window` `change` update `state.filters` and call `refreshResults()` (fetch + render, no skeleton scroll); `#clear-filters` and the empty-state button call `resetFilters()` then refresh.
- **Client-side input guard:** `<input type="number">` can yield values such as `1e3`, `-5` or `''` (browser-invalid text). `readFilters()` sends `maxPrice` only when the trimmed value matches `/^\d+(\.\d+)?$/`. Blank = unset. Any other non-blank value is **not sent**; instead an inline message ("Enter a non-negative price") is shown in a new `<p class="form-error" id="filter-error" role="alert">` inside the filter panel and the current results stay as they are. Server `400` responses (e.g. from direct API use) remain handled by the existing results-area error path.
- `resetFilters()` clears `state.filters`, the `#max-price` / `#depart-window` DOM values and `#filter-error`, so UI and state cannot diverge.
- `renderResults()`: updates `#results-count` ("N flights found" / "1 flight found"); if empty and `hasActiveFilters()` shows **"No flights match your filters"** with a **Clear filters** button, otherwise the existing "No flights on this route…" message. Cards are built with `el()`/`textContent` only.

**`frontend/styles.css`** — additive `.filters` rules (flex, gap, wrap, aligned to existing `.field`/`.ghost` styles, within the existing `@media (max-width: 640px)` for stacking).

---

## 10a. Test Plan (`backend/server.test.js`, per @test-strategy)

Use the existing `withServer` helper and the `future` date. Seed facts: JFK→LAX = FB101 (08:00, $289), FB503 (18:30, $249).

| # | Case | Expected |
|---|------|----------|
| T1 | No filter params, JFK→LAX | Same two flights (FB101, FB503) as before — back-compat |
| T2 | `maxPrice=260` | Only FB503 |
| T3 | `maxPrice=249` (boundary) and `maxPrice=248.99` | FB503 included / excluded |
| T4 | `maxPrice=0` | `200` and `[]` |
| T5 | `departWindow=morning` / `afternoon` / `evening` (JFK→LAX; and ORD→LAX FB502 12:05 for afternoon) | FB101 / FB502 / FB503 respectively |
| T6 | Window boundaries via unfiltered routes: FB501 06:45 morning, FB401 11:00 morning, FB502 12:05 afternoon, FB202 17:45 afternoon, FB402 19:40 evening | Correct window membership |
| T7 | `maxPrice=260&departWindow=morning` (JFK→LAX) and `maxPrice=300&departWindow=evening` | `[]` / FB503 (AND semantics) |
| T8 | Filters with no `from`/`to` (all routes) | Filtered across the whole schedule |
| T9 | Invalid: `maxPrice=abc`, `-5`, `Infinity`, `1e3`, `departWindow=night`, `departWindow=Morning`, `departWindow=constructor` | `400` with non-empty `error` string |
| T10 | Blank values `maxPrice=&departWindow=` | Treated as omitted: same as T1 |
| T11 | Invalid date plus invalid filter | Date error message wins |
| T12 | Booking flow unaffected (existing tests unchanged and green) | Pass |

Frontend behaviour (FR-09 … FR-13) has no automated harness in this project (no frontend test runner); it is covered by manual verification steps in Stage 7 and must not require adding dependencies.

---

# Section 3 — Risk and Rollback

## 11. Technology Choices

No new libraries or dependencies. Uses Node built-ins and browser APIs already in use (`URLSearchParams`, `fetch`, `setTimeout` for debounce).

## 12. Backward Compatibility

| File | Statement |
|------|-----------|
| `backend/store.js` | `searchFlights` accepts extra optional keys; omitted → identical output. Other functions untouched. |
| `backend/server.js` | Same route/verb; passes `null` for absent params, which the store treats as omitted. |
| `backend/data.js` | Unchanged — IDs `FB101`–`FB503` and airports intact. |
| `frontend/index.html` | Additive only; all existing ids preserved. |
| `frontend/app.js` | Booking, cancel and "My trips" code paths unchanged; only the flights fetch is centralised. |
| `frontend/styles.css` | Additive classes only. |
| Tests | Existing tests untouched and must pass; new tests added. |

## 13. Rollback Strategy

All changes are additive and confined to the files above. Rollback = revert the feature commit/PR (`git revert`); no data migration, no persisted state, no config or dependency changes. Clients not sending the new parameters are unaffected at every point.

## Risk Mapping

| Risk (requirements) | Mitigation in design |
|---------------------|----------------------|
| R1 silent refresh drops filters | `runSearchSilently` uses shared `fetchFlights()` |
| R2 persist on date change vs reset on new search | Filters live in `state.filters`, reset only in the form submit handler when the route changes |
| R3 out-of-order responses | `filterSeq` sequence guard + 300 ms debounce |
| R4 hours 00:00–04:59 unmatched | Documented; no seed flight affected |
| R5 validation order | Date checks run before filter parsing |
| R6 browser number input yields `1e3`/`-5`/blank | Client guard regex + inline `#filter-error`; server stays strict |
