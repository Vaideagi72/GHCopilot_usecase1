# feat(FB-1): Filter flight search results by price and departure time

## Summary

Adds an optional **max price** filter and a **departure time window** filter (Morning / Afternoon / Evening) to flight search. `GET /api/flights` accepts the new optional `maxPrice` and `departWindow` query parameters, and the results page gets a filter panel with an "N flights found" count and a "No flights match your filters" empty state with a **Clear filters** button. Travellers can now narrow results to their budget and schedule instead of scanning every flight. Closes **FB-1** (https://vaideagi72.atlassian.net/browse/FB-1).

## Changes Made

- `backend/store.js` — `searchFlights` accepts optional `maxPrice` / `departWindow`; new `parseFilters` validation (`400` for non-numeric/negative price or unknown window), `DEPART_WINDOWS` and `inWindow`; blank values are treated as omitted; date errors still take precedence. `inWindow` and `DEPART_WINDOWS` are exported for unit testing.
- `backend/server.js` — `/api/flights` forwards the two new query parameters to the store (no business rules in the route).
- `backend/server.test.js` — 8 new tests: back-compat, maxPrice (boundary, 0, decimal), each departWindow, combined AND, invalid values, blank/whitespace handling, window boundary minutes, error precedence.
- `frontend/index.html` — filter panel (`#filters`, `#max-price`, `#depart-window`, `#clear-filters`, `#filter-error`) and `#results-count`; no existing ids changed.
- `frontend/app.js` — filter state kept across date changes and reset when origin/destination changes; shared `fetchFlights()` (stale-response guard) used by search, filter change and the post-booking refresh; debounced price input; client-side input guard with inline error; count text and filter-aware empty state. DOM built via `el()` / `textContent` only.
- `frontend/styles.css` — `.filters` panel styles (wraps/stacks at ≤ 640 px) and empty-state button spacing.
- `README.md`, `.github/copilot-instructions.md` — document the new optional parameters and element ids.
- `docs/agentic-sdlc/artifacts/*`, `docs/agentic-sdlc/pipeline-state.*` — pipeline artifacts for FB-1.
- `CHANGELOG.md` — new entry.

No new dependencies. `backend/data.js` (seed flights `FB101`–`FB503`, airports) is unchanged.

**Repository note for reviewers:** the base branch (`main`) still holds the earlier Next.js task app. This branch carries the Flight Booking app (`backend/`, `frontend/`, new `package.json`/`README.md`, agent pipeline under `.github/` and `docs/`) and removes the superseded Next.js files (`app/`, `components/`, `lib/`, `manual-tests/`, `next.config.js`, `package-lock.json`, `postcss.config.js`, `tailwind.config.ts`, `tsconfig.json`), so the diff is larger than the FB-1 feature itself. The FB-1 change is concentrated in `backend/store.js`, `backend/server.js`, `backend/server.test.js` and `frontend/*`. `.env.local` is not part of this PR.

## Test Evidence

From `verification-report.md`:

- **Syntax/startup:** `node --check` clean for `backend/server.js`, `backend/store.js`, `frontend/app.js`; `GET /` → `200`.
- **Tests:** `node --test backend/server.test.js` → **10 tests, 10 pass, 0 fail**.
- **Live API checks:** **24 / 24 passed** — `maxPrice=260` → FB503 only; `departWindow=morning|evening|afternoon` correct; inclusive boundary (`maxPrice=249`); `maxPrice=0` → `[]`; AND combination; blank params ignored; `abc` / `-5` / `Infinity` / `night` / `Morning` → `400 { error }`.
- **Regression (R-01 … R-10):** airports, search, past-date 400, create booking `201`, empty passengers `400`, get booking, seat decrement and restore on cancel, unknown booking `404`, overbooking `409` — all unchanged.
- **Browser check (Chrome via Playwright, Stage 5):** 17 / 17 UI checks passed (panel visibility and defaults, filtering, empty state + Clear, sort preserved, filters persist on date change, reset on new route, invalid input handling, booking while filtered, desktop and 400 px layouts).
- **Code review:** Go — 0 Blocker, 0 High, 2 Medium (1 fixed, 1 process note), 5 Low accepted.
- **Manual UI smoke checklist:** pending human sign-off (see `verification-report.md`, Section 5).

## Known Limitations

- Out of scope by design: filtering by duration/airline/seats/arrival, persisting filters across reloads, currency selection.
- Flights departing 00:00–04:59 match no window (none in seed data).
- "Cheapest" / "Fastest" tags are relative to the filtered list.
- While an invalid price is shown with its inline error, the previous valid filters stay applied.
- A loading skeleton could remain if a search is superseded by a silently failing refresh (requires a server error at that moment).
- Very long digit strings in `maxPrice` parse to `Infinity` (matches all flights; harmless).
- Open questions were answered with default decisions (blank = omitted, `maxPrice=0` valid, server-side filtering, "1 flight found" wording, inline non-collapsible panel); please confirm during review.

## Reviewer Checklist

- [ ] New request parameters/response fields are optional and backward-compatible
- [ ] Existing frontend element ids unchanged
- [ ] Existing API routes and response shapes unchanged
- [ ] Seed flight data (`FB101`–`FB503`) and airports unmodified
- [ ] `npm test` passes
- [ ] App starts with `npm start` and loads at http://localhost:3000
- [ ] Manual regression: search, book, confirmation, My trips, cancel all work
