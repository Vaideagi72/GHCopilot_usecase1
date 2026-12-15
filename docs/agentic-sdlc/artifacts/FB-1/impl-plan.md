# Implementation Plan: FB-1

## Story Information

**Key:** FB-1  
**Title:** Filter flight search results by price and departure time  
**URL:** https://vaideagi72.atlassian.net/browse/FB-1

**Plan Created:** 2026-12-15T12:45:00Z  
**Planner:** Agentic SDLC Stage 4 (Implementation Planning)

---

## Implementation Status

**All functionality for FB-1 is already implemented in the codebase.** The design review (Stage 3) confirmed that:
- Two previously blocking issues (DR-01 and DR-02) have been resolved via implementation fixes
- All 11 functional requirements (FR-01 through FR-11) are met
- Backward compatibility is preserved
- Security, error handling, and architectural layering are sound

This implementation plan focuses on **verification tasks** to confirm the implementation is complete and correct, rather than building new features.

---

## Task List

```
TASK-01 | File: backend/store.js           | S | Verify filter validation logic (parseFilters) handles maxPrice and departWindow correctly with proper error messages
TASK-02 | File: backend/store.js           | S | Verify searchFlights applies both filters with AND logic and uses correct comparison operators (price <= maxPrice)
TASK-03 | File: backend/server.js          | S | Verify GET /api/flights route extracts and passes maxPrice and departWindow query parameters to store
TASK-04 | File: backend/server.test.js     | M | Run existing test suite to verify all filter tests pass (including edge cases, validation, and combined filters)
TASK-05 | File: frontend/index.html        | S | Verify filter panel structure includes .input-prefix wrapper for dollar sign and is placed outside #results-section
TASK-06 | File: frontend/app.js            | M | Verify filter state management, debouncing (300ms), validation regex, and auto-apply logic work correctly
TASK-07 | File: frontend/styles.css        | S | Verify .input-prefix CSS positions dollar sign correctly and filter panel styles are present
TASK-08 | File: Integration                | M | Manual verification: filters visible on page load, dollar sign displays, real-time filtering works, clear filters resets state
```

**Effort Key:** S = < 30 min | M = 30-60 min | L = > 60 min

---

## Task Details

### TASK-01: Verify backend filter validation (backend/store.js)
**Effort:** S (< 30 min)  
**Purpose:** Confirm parseFilters function correctly validates filter inputs

**Verification points:**
- Line 28-43: parseFilters function exists
- maxPrice validation uses `/^\d+(\.\d+)?$/` regex (line 32)
- Throws `HttpError(400, 'maxPrice must be a non-negative number')` for invalid input (line 32)
- departWindow validation checks against DEPART_WINDOWS object (line 37)
- Throws `HttpError(400, 'departWindow must be morning, afternoon or evening')` for invalid values (line 38)
- Returns filters object with maxPrice (number) and window (array) properties

### TASK-02: Verify backend filter application (backend/store.js)
**Effort:** S (< 30 min)  
**Purpose:** Confirm searchFlights applies filters correctly

**Verification points:**
- Line 53-62: searchFlights function accepts maxPrice and departWindow parameters
- Calls parseFilters to validate inputs (line 56)
- Applies price filter with `f.price <= cap` comparison (line 59)
- Applies time window filter with inWindow helper (line 60)
- Both filters use AND logic (sequential filter operations)
- Date validation occurs before filter validation (line 54-55)

### TASK-03: Verify API route parameter passing (backend/server.js)
**Effort:** S (< 30 min)  
**Purpose:** Confirm server extracts and forwards filter parameters

**Verification points:**
- Line 58-67: GET /api/flights route handler
- Extracts maxPrice from query parameters (line 64)
- Extracts departWindow from query parameters (line 65)
- Passes both parameters to store.searchFlights
- No business logic in server layer (parameters passed through without validation)

### TASK-04: Run backend test suite (backend/server.test.js)
**Effort:** M (30-60 min)  
**Purpose:** Verify all existing tests pass, confirming filter behavior

**Test coverage to verify:**
- Lines 68-78: Blank filter parameters ignored
- Lines 80-89: maxPrice filter with inclusive comparison, decimals, and zero edge case
- Lines 92-98: departWindow filter for all three time windows
- Lines 101-106: Combined maxPrice and departWindow with AND logic
- Lines 108-121: Invalid filter parameter rejection with 400 status
- Lines 123-128: Date errors reported before filter errors
- Lines 131-138: Departure window boundary tests
- Lines 140-144: Whitespace trimming

**Command:** `npm test` (all tests must pass)

### TASK-05: Verify filter panel HTML structure (frontend/index.html)
**Effort:** S (< 30 min)  
**Purpose:** Confirm UI elements are correctly structured and positioned

**Verification points:**
- Lines 53-72: Filter panel div with id="filters"
- Filter panel is OUTSIDE #results-section (between lines 52-74, while #results-section starts at line 74)
- Lines 56-59: .input-prefix wrapper contains dollar sign prefix
- Line 57: `<span class="prefix">$</span>` element present
- Line 58: Input field id="max-price" with type="number", min="0", inputmode="decimal"
- Lines 63-68: Select dropdown id="depart-window" with three time window options
- Line 70: Clear filters button id="clear-filters"
- Line 71: Error message element id="filter-error" with role="alert"

### TASK-06: Verify filter logic in frontend (frontend/app.js)
**Effort:** M (30-60 min)  
**Purpose:** Confirm client-side filter state management and validation

**Verification points:**
- Line 9: Filter state initialized to `{ maxPrice: '', window: '' }`
- Line 89: Filters reset on route change (resetFilters called)
- Lines 138-144: resetFilters function clears both filters and error message
- Line 135: PRICE_RE regex `/^\d+(\.\d+)?$/` for validation
- Lines 160-169: applyFilters validates input, sets filter state, calls refreshResults
- Lines 176-178: maxPrice input debounced with 300ms delay
- Lines 180-182: departWindow change applies immediately
- Line 184: Clear filters button event listener
- Lines 94-107: fetchFlights builds URL with filter parameters only when non-empty
- Lines 221-226: Empty results show "No flights match your filters" message with clear button when filters active

### TASK-07: Verify filter panel CSS styles (frontend/styles.css)
**Effort:** S (< 30 min)  
**Purpose:** Confirm visual styling for dollar sign prefix and filter panel

**Verification points:**
- Lines 53-56: .input-prefix styles position dollar sign correctly
- Line 54: `position: relative; display: flex; align-items: center;`
- Line 55: .prefix positioned absolutely with left offset
- Line 56: Input padding-left adjusted for prefix space
- Lines 83-86: .filters container styles (flex layout, padding, background, shadow)
- Line 84: Filter fields have flexible width (flex: 0 1 220px)

### TASK-08: Manual integration verification
**Effort:** M (30-60 min)  
**Purpose:** End-to-end verification of filter functionality in browser

**Test scenarios:**
1. **Filter panel visibility:** Open http://localhost:3000 → Confirm filter panel visible immediately (before any search)
2. **Dollar sign display:** Verify "$" prefix appears in max-price input field
3. **Price filter:** Enter "250" → Verify results update after 300ms debounce
4. **Time filter:** Select "Morning" → Verify results update immediately
5. **Combined filters:** Set both maxPrice and departWindow → Verify AND logic applies
6. **Validation:** Enter "-5" in price field → Verify error message "Enter a non-negative price"
7. **Clear filters:** Click "Clear filters" → Verify both filters reset and all results show
8. **Route change:** Change origin/destination → Verify filters reset automatically
9. **Empty results:** Set maxPrice to "1" → Verify "No flights match your filters" message with clear button
10. **Persistence:** Refresh page → Verify filters do NOT persist (session-only scope)

---

## Blocked Tasks

**None.** All tasks are verification-only and can run independently. No dependencies between tasks except:
- TASK-08 (manual testing) should run after TASK-04 (automated tests pass) to confirm end-to-end flow

---

## Validation Plan

### TASK-01: Backend filter validation
**How to validate:** Read `backend/store.js` lines 28-43. Confirm parseFilters function exists with correct regex patterns and error messages matching requirements.

### TASK-02: Backend filter application
**How to validate:** Read `backend/store.js` lines 53-62. Confirm searchFlights applies filters with correct operators and logic order.

### TASK-03: API route parameter passing
**How to validate:** Read `backend/server.js` lines 58-67. Confirm route extracts maxPrice and departWindow from query parameters and passes to store.

### TASK-04: Backend test suite
**How to validate:** Run `npm test` and verify all tests pass. Specifically check tests on lines 68-144 of `backend/server.test.js` covering filter functionality.

### TASK-05: Filter panel HTML structure
**How to validate:** Read `frontend/index.html` lines 53-72. Confirm filter panel exists outside #results-section with .input-prefix wrapper for dollar sign.

### TASK-06: Frontend filter logic
**How to validate:** Read `frontend/app.js` lines 9, 89, 94-107, 135-144, 160-184, 221-226. Confirm all filter state management, validation, debouncing, and event handlers are present.

### TASK-07: Filter panel CSS
**How to validate:** Read `frontend/styles.css` lines 53-56 and 83-86. Confirm .input-prefix and .filters styles exist.

### TASK-08: Manual integration testing
**How to validate:** Start server with `npm start`, open http://localhost:3000 in browser, and execute all 10 test scenarios listed above. All scenarios must pass.

---

## Out-of-Scope Reminder

The following are explicitly **NOT** part of this story (from requirements.md Non-Goals):

- Mobile-specific UI optimizations or responsive design changes
- Round-trip flight support
- Payment integration or checkout flow modifications
- Export or download of filtered results
- Saved filter preferences across sessions
- Advanced filtering (number of stops, specific airlines, aircraft type)
- Persistent filters across browser refresh or localStorage
- Modifications to the booking flow or "My trips" view

---

## Implementation Notes

### Why verification-only tasks?

The design review (Stage 3) confirmed that all functional requirements for FB-1 are already implemented in the codebase:
- Backend filter validation and application logic exist in `backend/store.js`
- API route correctly passes filter parameters in `backend/server.js`
- Comprehensive test coverage exists in `backend/server.test.js`
- Frontend filter UI with dollar sign prefix exists in `frontend/index.html`
- Filter state management, debouncing, and validation exist in `frontend/app.js`
- Required CSS styles exist in `frontend/styles.css`

The two previously blocking issues identified in earlier design reviews have been resolved:
1. **DR-01 (RESOLVED):** Dollar sign ($) prefix added using .input-prefix CSS wrapper
2. **DR-02 (RESOLVED):** Filter panel moved outside #results-section for immediate visibility

### What about DR-03?

Finding DR-03 (Low severity) notes that `architecture.md` does not document the two implementation fixes. However, this is a **documentation-only discrepancy** and does not affect functional correctness. The design review marked this as non-blocking for Stage 4.

Updating `architecture.md` is not included in this implementation plan because:
- It is documentation-only (no code changes)
- It does not affect the working implementation
- It is marked as Low severity and non-blocking in the design review
- Architecture documentation updates can be addressed separately if needed

---

## Success Criteria

**All 8 tasks complete successfully when:**
1. All automated tests pass (`npm test` succeeds)
2. Code review confirms all filter logic is present and correct
3. Manual browser testing confirms all 10 integration scenarios work
4. No regressions in existing functionality (search, booking, trips remain functional)

**Story FB-1 can be marked as Done when:**
- All verification tasks confirm implementation completeness
- No critical or high-severity bugs found during verification
- All acceptance criteria in Jira story FB-1 are met
- PR is created, reviewed, and merged to main branch
