# Jira User Story: Flight Search Filters

| Field | Value |
|---|---|
| Issue Type | Story |
| Summary | Filter flight search results by price and departure time |
| Priority | Medium |
| Story Points | 5 |
| Labels | flight-booking, search, backend, frontend |

## Description

**As a** traveller searching for flights,
**I want to** narrow the results by maximum price and departure time window,
**so that** I can quickly find a flight that fits my budget and schedule without scanning every option.

### Background

Today, searching returns every flight on a route for the chosen date. The results can only be sorted (Cheapest / Fastest / Earliest). There is no way to exclude flights that are too expensive or leave at the wrong time of day.

## Acceptance Criteria

1. **Filter panel:** After a search, the results page shows a "Filters" control with:
   - a *Max price* input (per person, in USD), and
   - a *Departure time* selector with the options: Any time, Morning (05:00–11:59), Afternoon (12:00–17:59), Evening (18:00–23:59).
2. **Backend support:** `GET /api/flights` accepts the optional query parameters `maxPrice` (number) and `departWindow` (`morning` | `afternoon` | `evening`). When omitted, behaviour and response shape are identical to today.
3. **Filtering rules:** Only flights with `price <= maxPrice` and a departure time inside the selected window are returned. Filters combine with AND.
4. **Validation:** A non-numeric or negative `maxPrice`, or an unknown `departWindow`, returns `400` with `{ "error": "<message>" }`.
5. **Instant feedback:** Changing a filter updates the results without a full page reload, and the existing sort order (Cheapest / Fastest / Earliest) is preserved.
6. **Result count and empty state:** The header shows "N flights found". If no flight matches, show "No flights match your filters" with a **Clear filters** button that restores all results.
7. **Persistence across date change:** Selected filters stay applied when the user switches date using the date strip.
8. **Reset on new search:** Filters reset to defaults when the user changes origin or destination and searches again.
9. **No regressions:** Booking, cancelling, seat availability and "My trips" behave exactly as before.
10. **Tests:** Automated backend tests cover each filter, combined filters, and invalid values.

## Out of Scope

- Filtering by airline, stops, or arrival time.
- Saving filters per user or across browser sessions.
- Round-trip or multi-city search.

## Notes for Implementation

- Backend: `backend/store.js` (`searchFlights`), `backend/server.js` (query parsing), `backend/server.test.js`.
- Frontend: `frontend/index.html`, `frontend/app.js`, `frontend/styles.css`.
- New query parameters must be optional so existing API consumers keep working.
