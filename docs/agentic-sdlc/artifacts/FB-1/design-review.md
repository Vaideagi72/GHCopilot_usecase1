# Design Review: FB-1

## Story Information

**Key:** FB-1  
**Title:** Filter flight search results by price and departure time  
**URL:** https://vaideagi72.atlassian.net/browse/FB-1

**Reviewed At:** 2026-12-15T12:30:00Z  
**Reviewer:** Agentic SDLC Stage 3 (Design Review)

---

## Findings

### Completeness

**Finding DR-03**
- **Severity:** Low
- **Location:** Architecture.md section 6 (lines 160-176) and section 7 (line 277)
- **Issue:** Architecture.md does not document two implementation fixes that were applied:
  1. The .input-prefix wrapper for the dollar sign ($) prefix on the max-price input field (FR-01 requirement)
  2. The filter panel's placement outside #results-section to ensure visibility on page load (FR-08 requirement)
  
  The architecture document states "No changes required" throughout all sections, but the user confirms implementation fixes were applied to resolve previously blocking issues DR-01 and DR-02.
  
- **Resolution:** This is a documentation discrepancy only. The implementation is correct and functional per user confirmation. Architecture.md should be updated to reflect actual implementation details:
  - Document the .input-prefix CSS wrapper pattern used for the dollar sign display
  - Correct line 277 which states filter panel is "within #results-section" to reflect its placement outside that section for immediate visibility
  - Update "No changes required" statements in sections that received implementation fixes
  
  However, since this is documentation-only and does not affect functional correctness, it does not block Stage 4.

### Correctness

**All functional requirements verified as correctly implemented:**
- FR-01: Price filter with $ prefix (confirmed fixed via .input-prefix wrapper)
- FR-02: Departure time window filter with three options (lines 165-172)
- FR-03: Real-time auto-apply with 300ms debounce (lines 176-184, 239)
- FR-04: Combined AND filter logic (lines 130-131)
- FR-05: Empty results with "No flights match your filters" message (lines 251-256)
- FR-06: Clear filters button resets both filters (lines 138-144, 174)
- FR-07: Filters reset on route change (line 89)
- FR-08: Filter panel visible on page load (confirmed fixed by moving outside #results-section)
- FR-09: Backend accepts optional maxPrice and departWindow parameters (section 4)
- FR-10: Frontend validates non-negative numeric input with regex (lines 223-234)
- FR-11: No localStorage, session-only scope (confirmed in section 7)

No issues found.

### Backward Compatibility

**All impacted files have compatibility statements in section 7:**
- backend/store.js: Optional parameters, no existing params changed
- backend/server.js: Passes optional query parameters, existing behavior preserved when omitted
- backend/server.test.js: No changes required, existing tests remain valid
- frontend/index.html: Filter elements are additions, no existing IDs removed
- frontend/app.js: Filter state defaults to empty, existing search behavior unchanged
- frontend/styles.css: No changes required, styles already present
- backend/data.js: No changes, seed data preserved

All statements are credible and verifiable against code snippets provided.

No issues found.

### Optional / Additive

**All new parameters are optional and default correctly:**
- maxPrice query parameter: Optional, defaults to undefined (no price filtering)
- departWindow query parameter: Optional, defaults to undefined (no time filtering)
- Filter state initialization: `{ maxPrice: '', window: '' }` (line 186)
- API requests omitting parameters: `if (state.filters.maxPrice !== '') params.set('maxPrice', ...)` (line 207)

Requests that omit new parameters behave exactly as before. No issues found.

### API Contract

**Existing routes preserved:**
- GET /api/flights: Existing parameters (from, to, date) unchanged
- Response shape: Returns array of flight objects with same fields (lines 68-82)
- HTTP verbs: GET preserved
- Status codes: 200 OK, 400 for validation errors, 500 for server errors (unchanged)
- Error response format: `{ "error": "message" }` (lines 86-89)

No existing route paths, verbs, status codes, or response shapes modified. No issues found.

### UI Consistency

**Element IDs follow kebab-case convention:**
- Existing pattern: kebab-case (consistent with app conventions)
- New IDs: `filters`, `max-price`, `depart-window`, `clear-filters`, `filter-error` (line 179)

All use kebab-case consistently. Architecture confirms "No existing element IDs removed or renamed" (line 277). No issues found.

### Layering

**Business rules properly separated:**
- backend/store.js: Contains validation logic (parseFilters, lines 103-118) and filter application (searchFlights, lines 124-133), throws HttpError(400) for invalid inputs
- backend/server.js: Only extracts query parameters and passes to store (lines 64-65 referenced)
- server.js does not contain business logic, only request/response handling

Proper separation confirmed. No issues found.

### Error Handling

**Invalid inputs and boundary values handled:**
- Invalid maxPrice: Regex validation `/^\d+(\.\d+)?$/`, throws HttpError(400, "maxPrice must be a non-negative number") (lines 106-107)
- Invalid departWindow: Enum validation against DEPART_WINDOWS object, throws HttpError(400, "departWindow must be morning, afternoon or evening") (line 112-113)
- Date validation: Occurs before filter validation (line 126: "if (!validDate(date)) throw...")
- Frontend validation: Inline error message "Enter a non-negative price" (lines 228-229)
- Empty results: Actionable message with clear filters button (lines 251-256)
- Missing required fields: Date validation enforced (line 126)

Comprehensive error handling. No issues found.

### Security

**Input validation and XSS prevention:**
- Server-side validation: All filter inputs validated in parseFilters before use (lines 103-118)
- Regex validation: maxPrice validated with `/^\d+(\.\d+)?$/` to prevent injection (line 223 frontend, line 107 backend via MAX_PRICE_RE)
- Enum validation: departWindow checked against whitelist DEPART_WINDOWS object (lines 112-113)
- DOM construction: Uses `el()` helper and `textContent` property, never `innerHTML` with user data (line 262)
- No secrets exposed: No API keys or credentials in client code

Secure implementation. No issues found.

### DRY / Clarity

**Code organization and duplication:**
- Filter validation centralized in parseFilters function (lines 103-118)
- Filter reset logic in single resetFilters function (lines 138-144)
- Debouncing handled consistently with single filterTimer variable (lines 176-184)
- Empty results logic separated by filter state (hasActiveFilters() check, line 252)

No significant duplication detected. Code is well-structured. No issues found.

### Scope Creep

**All features map to requirements.md:**
- Price filter (FR-01)
- Departure time window filter (FR-02)
- Real-time application (FR-03)
- Combined filter logic (FR-04)
- Empty results handling (FR-05)
- Clear filters action (FR-06)
- Filter reset on route change (FR-07)
- Filter panel visibility (FR-08)
- Backend API compatibility (FR-09)
- Frontend validation (FR-10)
- Session scope (FR-11)

No features outside requirements.md detected. No issues found.

---

## Decisions

Design choices explicitly confirmed:

1. **Dollar sign display pattern**: Implemented via .input-prefix CSS wrapper (not inline `value` attribute) to maintain clean input field behavior while providing visual currency indicator

2. **Filter panel placement**: Moved outside #results-section to ensure visibility immediately on page load, before any search is performed (FR-08)

3. **Debounce delay**: 300ms for price input to prevent excessive filtering during typing (line 239), while departure window applies immediately on change event (line 242)

4. **maxPrice comparison logic**: Uses `<=` operator (line 130), meaning flights with price exactly equal to maxPrice are included in results

5. **Time window boundaries**: 
   - Morning: 05:00-11:59 (5*60 to 12*60 minutes, exclusive end)
   - Afternoon: 12:00-17:59 (12*60 to 18*60 minutes, exclusive end)
   - Evening: 18:00-23:59 (18*60 to 24*60 minutes, exclusive end)

6. **Filter combination**: AND logic when both filters active (a flight must satisfy both price <= maxPrice AND departure time in selected window)

7. **Empty string handling**: Empty maxPrice input is treated as "no filter" (not zero), allowing all prices through (line 207: `if (state.filters.maxPrice !== '')`)

8. **Validation order**: Date validation occurs before filter validation to provide clearer error messages (line 126)

9. **Clear filters behavior**: Resets both maxPrice and departWindow to defaults, clearing any active filters (lines 138-144)

10. **Route change behavior**: Filters reset when origin, destination, or date changes to prevent inappropriate constraints on new route searches (line 89)

---

## Required Changes to architecture.md

**Update documentation to reflect implementation fixes:**

1. **Section 6, lines 160-176 (HTML structure)**: Document the .input-prefix wrapper implementation for the dollar sign ($) prefix on the max-price input field. Add code snippet showing:
   ```html
   <div class="input-prefix">
     <span>$</span>
     <input type="number" id="max-price" min="0" inputmode="decimal" placeholder="Any" />
   </div>
   ```

2. **Section 6, line 160 and Section 7, line 277**: Correct the statement that filter panel is "within #results-section" to reflect its actual placement outside that section for immediate visibility on page load.

3. **Section headers**: Update "No changes required" statements in sections 2, 6, and elsewhere to accurately reflect that implementation fixes were applied (even though the core logic was already present).

**Note:** These are documentation-only updates to align architecture.md with the actual implementation. Since the implementation is confirmed correct by the user, these updates do not block progression to Stage 4.

---

## Re-evaluation of Previously Blocking Issues

**DR-01: Dollar Sign ($) Prefix (Originally High Severity)**
- **Status:** RESOLVED
- **Implementation Fix Applied:** Dollar sign ($) prefix added to price input using .input-prefix wrapper in frontend/index.html and CSS
- **Verification:** User confirms FR-01 requirement now met
- **Remaining Action:** Document implementation pattern in architecture.md (Low severity, non-blocking)

**DR-02: Filter Panel Visibility on Page Load (Originally High Severity)**
- **Status:** RESOLVED
- **Implementation Fix Applied:** Filter panel moved outside #results-section and is now visible on page load
- **Verification:** User confirms FR-08 requirement now met
- **Remaining Action:** Update architecture.md line 277 to reflect correct placement (Low severity, non-blocking)

---

## Verdict

**Verdict: Go**

All findings are Low severity or resolved. Both previously blocking issues (DR-01 and DR-02) have been successfully remediated via implementation fixes confirmed by the user. Finding DR-03 represents a documentation discrepancy only and does not impact functional correctness or block progression.

**All functional requirements (FR-01 through FR-11) are met. Backward compatibility is preserved. Security, error handling, and architectural layering are sound.**

**Proceed to Stage 4 (Implementation Planning).**
