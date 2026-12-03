# Requirements — FB-1: Filter flight search results by price and departure time

## 1. Jira Story

- **Key:** FB-1 (Story, status: To Do)
- **URL:** https://vaideagi72.atlassian.net/browse/FB-1
- **Summary:** As a traveller searching for flights, I want to narrow the results by maximum price and departure time window, so that I can quickly find a flight that fits my budget and schedule without scanning every option.

## 2. Problem Statement

Searching today returns every flight on a route for the chosen date, and the results page only supports sorting (Cheapest / Fastest / Earliest). Travellers cannot exclude flights that are over budget or leave at an unsuitable time of day, so they must scan every option manually. The feature adds an optional maximum-price filter and a departure-time-window filter, applied by the backend search API and controlled from a new filter panel on the results page.

## 3. Goals

- Let users filter results by **maximum price per person (USD)** and **departure window** (Morning / Afternoon / Evening).
- Add optional `maxPrice` and `departWindow` query parameters to `GET /api/flights`, with strict validation.
- Update results instantly (no page reload) while preserving the active sort order.
- Show a result count and a helpful empty state with a **Clear filters** action.
- Keep filters when switching dates via the date strip; reset them on a new origin/destination search.
- Cover every filter, the combination, and invalid values with automated backend tests.

## 4. Non-Goals

- No filtering by duration, airline, seat availability, stops or arrival time.
- No changes to booking, cancellation, seat availability or "My trips" behaviour.
- No persistence of filters across page reloads (no localStorage/URL state).
- No new endpoints, no changes to existing response shapes, no new dependencies.
- No changes to seed data (`FB101`–`FB503`, airport codes).
- No currency selection (USD only).

## 5. Functional Requirements

| ID | Requirement | Pass / fail criterion |
|----|-------------|-----------------------|
| FR-01 | After a search, the results area shows a **Filters** control (panel) containing a *Max price* numeric input (per person, USD) and a *Departure time* selector. | Both controls are visible once results are shown; they are not shown before the first search. |
| FR-02 | The *Departure time* selector offers exactly: **Any time** (default), **Morning (05:00–11:59)**, **Afternoon (12:00–17:59)**, **Evening (18:00–23:59)**. | Selector has these four options in that order, defaulting to Any time. |
| FR-03 | `GET /api/flights` accepts optional `maxPrice` (number) and `departWindow` (`morning` \| `afternoon` \| `evening`). | Requests with each param (or both) return `200`. |
| FR-04 | When both parameters are omitted, behaviour and response shape are identical to today. | Existing tests pass unchanged; response for an unfiltered search is byte-identical to the current output. |
| FR-05 | `maxPrice` filter: only flights with `price <= maxPrice` are returned (inclusive boundary). | Flight priced exactly `maxPrice` is included; one dollar above is excluded. `maxPrice=0` is valid and returns no seeded flights. |
| FR-06 | `departWindow` filter: only flights whose `departs` (HH:MM) falls inside the window are returned — morning 05:00–11:59, afternoon 12:00–17:59, evening 18:00–23:59. | Boundary times 05:00, 11:59, 12:00, 17:59, 18:00, 23:59 map to the correct window; flights departing 00:00–04:59 match no window. |
| FR-07 | When both filters are supplied they combine with AND (and with `from`/`to`/`date`). | A flight must satisfy price and window to be returned. |
| FR-08 | Validation: a non-numeric, non-finite or negative `maxPrice`, or an unknown `departWindow`, returns `400` with `{ "error": "<message>" }`. | e.g. `maxPrice=abc`, `maxPrice=-5`, `maxPrice=Infinity`, `departWindow=night` each return 400 with a non-empty `error` string. Date validation errors keep their existing messages/precedence. |
| FR-09 | Changing a filter updates the displayed results without a full page reload, and the current sort (Cheapest / Fastest / Earliest) is preserved. | Filter change re-renders results in the active sort order; no navigation/reload occurs. |
| FR-10 | The results header shows **"N flights found"** reflecting the filtered count. | Count equals the number of cards rendered, updating on every filter change. |
| FR-11 | If no flight matches the filters, show **"No flights match your filters"** with a **Clear filters** button that restores all results (resets filters to defaults). | Empty state text and button are present; clicking the button resets price and window and shows the full list. The existing "No flights on this route…" message still shows when the route itself has no flights. |
| FR-12 | Selected filters persist when the user changes date via the date strip. | After clicking a date pill, filter inputs retain values and results for the new date are filtered. |
| FR-13 | Filters reset to defaults when the user changes origin or destination and searches again. | After searching a different route, Max price is empty and window is Any time. |
| FR-14 | Booking, cancelling, seat availability and "My trips" behave exactly as before. | All existing tests pass; booking a flight from a filtered list works and the post-booking silent refresh keeps seat counts correct. |
| FR-15 | Automated backend tests (`node:test`) cover each filter, combined filters, boundary values and invalid values. | New cases in `backend/server.test.js` pass via `npm test`. |

## 6. Non-Functional Requirements

- **Backward compatibility:** Existing paths, verbs and response shapes unchanged; new params are optional and additive. Existing frontend element `id`s preserved; new elements get new unique ids.
- **Architecture conventions:** Filtering and validation logic lives in `backend/store.js` (`searchFlights`), throwing `HttpError(400, …)`; `backend/server.js` only passes query params through. Frontend uses the REST API only.
- **Performance:** Filtering is in-memory over ≤ 11 flights; no perceptible latency. Frontend filter changes should feel instant.
- **Security:** Treat query params and input values as untrusted — strict validation server-side; frontend builds DOM via `el()`/`textContent` only (no `innerHTML` with user data).
- **Dependencies:** None added.
- **Accessibility/UX:** Filter controls have labels and are keyboard operable; styling consistent with the existing UI.
- **Dates:** Unchanged — `YYYY-MM-DD` strings in UTC.

## 7. Risks and Assumptions

**Assumptions**
- A1. Departure windows are evaluated on the flight's `departs` string (local airport time as stored), not converted to any timezone.
- A2. An empty/blank `maxPrice` query value is treated as "not provided" rather than invalid; the frontend omits empty params entirely.
- A3. A present-but-empty `departWindow=` is treated as omitted; "Any time" is represented by omitting the param.
- A4. `maxPrice` accepts decimals (e.g. `150.50`); `0` is valid.
- A5. Filtering is applied by the backend (per AC 2); the frontend re-queries `GET /api/flights` when a filter changes (debounced for typing) and applies the existing client-side sort — this satisfies "instant feedback" without a page reload.
- A6. The result-count header uses the literal wording "N flights found"; singular handling ("1 flight found") is a minor wording choice to confirm.
- A7. The price filter is per person, as stated; it is independent of the passenger count.

**Risks**
- R1. The silent refresh after booking/cancel (`runSearchSilently`) re-fetches flights and must keep applying the active filters, or the list could unexpectedly show unfiltered results.
- R2. Date-strip clicks call `runSearch` with `...state.query`; filters must live outside the per-search query reset logic so they persist on date change but reset on a new form search (FR-12 vs FR-13).
- R3. Rapid typing in Max price could cause out-of-order responses; the frontend must ignore stale responses or debounce.
- R4. Flights departing 00:00–04:59 match no window (none exist in seed data today) — future data could be hidden when a window is selected.
- R5. Validation order: invalid filter values on a request that also has an invalid date must have deterministic behaviour (date errors first, to preserve current behaviour).

## 8. Open Questions

Pipeline ran in orchestrator mode (no interactive questions), so each item is answered with a **default decision** that downstream stages apply. Any can be overridden by the user at the design-review checkpoint.

1. **OQ-1:** Should `maxPrice=0` be accepted?
   **Answer (default):** Yes — `0` is a valid non-negative number and returns an empty list (no seeded flight is free). Only negative, non-numeric or non-finite values return `400`.
2. **OQ-2:** How are blank values handled?
   **Answer (default):** A blank `maxPrice=` or `departWindow=` is treated as omitted (not an error). The frontend omits unset filters from the query string entirely.
3. **OQ-3:** Server-side re-query or client-side filtering?
   **Answer (default):** Server-side — the frontend re-queries `GET /api/flights` with the filter params (debounced for price typing, stale responses ignored). Sorting stays client-side.
4. **OQ-4:** Singular wording?
   **Answer (default):** "1 flight found" for a count of one, "N flights found" otherwise (including "0 flights found").
5. **OQ-5:** Filter panel placement?
   **Answer (default):** Inline panel between the date strip/sort chips and the results list; it wraps (flex-wrap) on narrow screens; not collapsible.
6. **OQ-6:** Update docs?
   **Answer (default):** Yes — update the `README.md` API table and the API Routes section of `.github/copilot-instructions.md` with the new optional params.
