# Requirements: FB-1

## Jira Story

**Key:** FB-1  
**URL:** https://vaideagi72.atlassian.net/browse/FB-1  
**Title:** Filter flight search results by price and departure time

## Problem Statement

Users searching for flights currently see all available flights for a route without the ability to narrow results based on price or preferred departure time. This forces users to manually scan through results to find flights that fit their budget and schedule, creating friction in the booking experience. Users need quick, intuitive filters to refine search results and find flights that match their preferences.

## Goals

- Enable users to filter flight search results by maximum price per person
- Enable users to filter flight search results by departure time window (morning, afternoon, evening)
- Provide immediate visual feedback as filters are adjusted
- Maintain backward compatibility with existing API and frontend behavior
- Ensure filters apply only to the current search session and reset when the route changes

## Non-Goals

- Mobile-specific UI optimizations or responsive design changes
- Round-trip flight support
- Payment integration or checkout flow modifications
- Export or download of filtered results
- Saved filter preferences across sessions
- Advanced filtering (number of stops, specific airlines, aircraft type)
- Persistent filters across browser refresh or localStorage
- Modifications to the booking flow or "My trips" view

## Clarifying Q&A

**Scope**
1. **What is explicitly out of scope for this story?**  
   Mobile-specific UI, round-trip support, payment integration, export features, saved filters, advanced filtering (stops, airlines, aircraft type)

2. **Does this change the search flow, the booking flow, or the "My trips" view?**  
   Only affects the search results view (not booking flow or "My trips")

**Data Model / API**
3. **Are new request parameters or response fields needed on flights or bookings?**  
   Frontend should do basic validation (non-negative numbers, valid time format) before sending to backend

4. **Should requests that omit the new parameter behave exactly as they do today?**  
   Show date strip and sort controls even with empty results (allows users to adjust filters without re-searching)

**UX / Behaviour**
5. **What user action triggers this feature?**  
   Auto-apply filters as the user types/selects (immediate feedback, modern UX pattern)

6. **What should happen in edge cases — no results, invalid input, past dates, sold-out flights?**  
   - Show currency symbol ($) in the price input field
   - "Clear filters" resets all filters (both maxPrice and departWindow) to defaults
   - Filters reset when route changes (different routes have different price ranges)

**Definition of Done**
7. **For each acceptance criterion in the story, what does a clear pass look like?**  
   Add basic frontend validation tests; existing backend tests in server.test.js are sufficient for API coverage

8. **Are there any existing tests in `backend/server.test.js` this story extends or replaces?**  
   - Filter panel visible immediately on page load (before any search is performed)
   - Persistence only during current session (no localStorage/browser refresh persistence)

## Functional Requirements

**FR-01: Price Filter Input**  
The search results page SHALL display a price filter input field labeled "Max price per person" that accepts non-negative numeric values. The input field SHALL display a dollar sign ($) prefix and SHALL validate that entered values are non-negative numbers before applying the filter.

**FR-02: Departure Time Window Filter**  
The search results page SHALL display a departure time filter with three mutually exclusive options: "Morning" (05:00-11:59), "Afternoon" (12:00-17:59), and "Evening" (18:00-23:59). Users SHALL be able to select one time window or none.

**FR-03: Real-time Filter Application**  
Filters SHALL apply automatically as the user types or selects options, without requiring a separate "Apply" or "Search" button. The flight results list SHALL update immediately to reflect the active filters.

**FR-04: Combined Filter Logic**  
When both maxPrice and departWindow filters are active, they SHALL be combined with AND logic. A flight SHALL appear in results only if it satisfies both conditions: price is less than or equal to maxPrice AND departure time falls within the selected window.

**FR-05: Empty Results Handling**  
When active filters produce zero matching flights, the UI SHALL display a "No flights found" message with a suggestion to adjust filters. The filter controls SHALL remain visible and functional to allow users to modify their criteria without re-initiating a search.

**FR-06: Clear Filters Action**  
The filter panel SHALL include a "Clear filters" button that resets both maxPrice and departWindow to their default state (no filters applied). Clicking this button SHALL immediately refresh the results to show all flights for the current route and date.

**FR-07: Filter Reset on Route Change**  
When the user changes the origin, destination, or travel date, all active filters SHALL be reset to defaults. This ensures filters do not carry over inappropriate constraints to searches on different routes with different price ranges and departure patterns.

**FR-08: Filter Panel Visibility**  
The filter panel SHALL be visible immediately when the search results page loads, before the user performs any search. This allows users to set filter preferences proactively.

**FR-09: Backend API Compatibility**  
The backend `/api/flights` endpoint SHALL accept two new optional query parameters: `maxPrice` (numeric, >= 0) and `departWindow` (enum: "morning", "afternoon", "evening"). Requests that omit these parameters SHALL behave identically to current behavior. Invalid parameter values SHALL return HTTP 400 with a descriptive error message.

**FR-10: Frontend Validation**  
The frontend SHALL validate price input to ensure non-negative numeric values before sending requests to the backend. Invalid inputs SHALL be handled gracefully with inline error messages, preventing malformed requests from reaching the API.

**FR-11: Session Scope**  
Filter state SHALL persist only during the current browser session while the page remains loaded. Refreshing the browser or navigating away and returning SHALL reset all filters to defaults. No localStorage or cookies SHALL be used for filter persistence.

## Non-Functional Requirements

**NFR-01: Performance**  
Filter application SHALL complete within 100ms for typical result sets (up to 50 flights). The UI SHALL remain responsive during filter operations without blocking user interaction.

**NFR-02: Backward Compatibility**  
All existing API routes (`/api/airports`, `/api/flights`, `/api/bookings`, `/api/bookings/:ref`) SHALL maintain their current behavior when new parameters are omitted. Existing frontend element IDs and class names used by tests SHALL not be modified or removed. The response shape of `/api/flights` SHALL remain unchanged.

**NFR-03: Data Integrity**  
Seed data in `backend/data.js` (airport codes and flight IDs FB101-FB503) SHALL NOT be modified. Departure times, prices, and seat counts SHALL remain as defined in the seed data.

**NFR-04: Error Handling**  
Invalid filter values SHALL return HTTP 400 with clear error messages: "maxPrice must be a non-negative number" and "departWindow must be morning, afternoon or evening". Date validation errors SHALL be reported before filter validation errors.

**NFR-05: Accessibility**  
Filter inputs SHALL include appropriate labels and ARIA attributes. The "No flights found" message SHALL be announced to screen readers when results change.

**NFR-06: Browser Compatibility**  
The feature SHALL work in modern browsers (Chrome, Firefox, Safari, Edge) without requiring polyfills beyond those already in use. The vanilla JS implementation SHALL not introduce new framework dependencies.

## Risks and Assumptions

**Assumptions**
- Users understand standard time-of-day labels (morning, afternoon, evening) without additional tooltips or explanations
- The current in-memory data store is sufficient; no database schema changes are required
- The vanilla JS frontend architecture will continue to be maintained (no framework migration planned)
- Users will not expect filter state to persist across page refreshes or browser sessions

**Risks**
- **Risk:** Users may expect saved filter preferences across sessions  
  **Mitigation:** Clearly document session-only scope; consider as future enhancement if user feedback demands it

- **Risk:** Price range varies significantly by route (e.g., $79 for LAX-SFO vs $289 for JFK-LAX), making a fixed max price filter less intuitive  
  **Mitigation:** Reset filters on route change; consider dynamic price slider with min/max bounds in future iteration

- **Risk:** Auto-apply filters on every keystroke could cause UI flicker or excessive re-renders  
  **Mitigation:** Debounce price input updates (300ms delay) to avoid excessive filtering during typing

- **Risk:** Backend tests in `server.test.js` already cover filter parameters; frontend changes could inadvertently break existing test assumptions  
  **Mitigation:** Review all existing tests before implementation; ensure new frontend elements use unique IDs that do not conflict

## Open Questions

1. Should the price filter support decimal values (e.g., $249.99) or only whole dollars? The backend regex `/^\d+(\.\d+)?$/` supports decimals, but the UI behavior is undefined.  
   **Recommendation:** Support decimals in input but display prices as whole dollars in results for consistency with seed data.

2. Should there be a visual indicator (badge, count) showing how many flights match the current filters before applying them, or is immediate application sufficient?  
   **Recommendation:** Immediate application is sufficient for MVP; count indicator can be a future enhancement.

3. Should the "Clear filters" button be disabled when no filters are active, or always enabled?  
   **Recommendation:** Always enabled for simplicity; clicking when no filters are active is a no-op.

4. Should filter state be included in the browser URL as query parameters (e.g., `?maxPrice=200&departWindow=morning`) to enable link sharing?  
   **Recommendation:** Out of scope for this story; URL state management adds complexity and is not required by acceptance criteria.
