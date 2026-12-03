---
name: code-review
description: >
  Structured code review framework for peer reviews of the Flight Booking app.
  Covers security, performance, maintainability, and test coverage checklists.
  Use when performing code reviews or generating review findings.
applyTo: "**/*.{js,html,css,md}"
---

# Code Review Framework

## Review Categories & Severity Levels

### **Severity Classification**

| Severity | Definition | Action Required | Examples |
|----------|------------|-----------------|----------|
| **Blocker** | Must fix before merge; prevents deployment | ✅ Required | XSS via `innerHTML`, path traversal, crash on startup |
| **High** | Significant issue affecting core functionality | ✅ Required | API contract break, seats double-counted, crash on common path |
| **Medium** | Important but not critical; workarounds exist | ⚠️ Recommended | Missing validation, incomplete error handling, missing tests for an edge case |
| **Low** | Nice-to-have improvement | 💡 Optional | Naming, minor refactoring, missing comment |

### **Review Decision Criteria**

**✅ GO** — Approve for merge if:
- Zero **Blocker** findings
- Zero **High** findings
- Medium findings documented with plan to address (can be follow-up)
- Low findings documented but not blocking

**⚠️ GO WITH CONDITIONS** — if:
- No Blocker/High findings
- 1-2 Medium findings that can be fixed quickly (< 30 min)
- Low findings accepted as-is

**❌ NO-GO** — Reject if:
- Any Blocker findings
- Multiple High findings
- Medium finding without clear resolution plan

## Security Review Checklist

### **Authentication & Authorization**
The app intentionally has **no authentication**; do not raise missing auth as a finding. Do check:
- ✅ No new endpoint exposes more personal data (passenger names, emails) than necessary
- ✅ New endpoints are consistent with the current "public API" model, and any change to that model is explicit in the requirements

### **Input Validation** (High if missing)
- ✅ Every body, query and path value is validated in `backend/store.js` (or parsed safely in `server.js`)
- ✅ Numbers are parsed and checked (`NaN`, negatives, huge values)
- ✅ Strings are trimmed; emails/dates match expected patterns
- ✅ Enumerated parameters reject unknown values with `400`

### **Frontend Injection** (Blocker if violated)
- ✅ User-supplied data (passenger names, emails, error messages) is rendered with `textContent` or the `el()` helper
- ❌ No `innerHTML`, `insertAdjacentHTML` or `document.write` with dynamic data

### **Static Files & Routing** (Blocker if violated)
- ✅ Static file serving keeps resolved paths inside `frontend/` (no `..` traversal, including encoded forms)
- ✅ Route patterns are strict (e.g. booking reference regex)

### **Error Handling** (Medium if inconsistent)
- ✅ Errors use `HttpError` and return `{ "error": "<message>" }`
- ✅ No stack traces or internals in responses
- ✅ Malformed JSON / oversized bodies handled

### **Secrets**
- ✅ No credentials, tokens or emails from `.env.local` committed or logged

## Performance Review Checklist

### **Client-Side Performance** (Medium if significant)
- ✅ No unnecessary re-fetching; results re-render without a full reload
- ✅ DOM is replaced in batches (`replaceChildren`) rather than appended in loops
- ✅ Event listeners are not added repeatedly to the same element (or use `{ once: true }`)

### **API Performance** (Medium if suboptimal)
- ✅ Filtering happens server-side when the API offers it
- ✅ No per-request work that grows with total bookings beyond what is needed (the dataset is small; avoid premature optimisation)

## Maintainability Review Checklist

### **Code Organization** (Medium if violated)
- ✅ `server.js` = HTTP only; `store.js` = rules and state; `data.js` = static data
- ✅ No duplicated validation or formatting logic; shared logic extracted into helpers
- ✅ Functions do one thing; no giant handlers

### **Naming Conventions** (Low if inconsistent)
- ✅ camelCase for variables/functions, UPPER_SNAKE_CASE for constants
- ✅ Names describe intent (`seatsTaken`, `withAvailability`)

### **Robustness** (Medium if weak)
- ✅ State is mutated only after all validation passes
- ✅ Edge cases handled: empty results, sold-out flights, date at "today"
- ✅ Dates handled as `YYYY-MM-DD` UTC strings consistently between frontend and backend

### **Documentation** (Low if missing)
- ✅ README API table updated for any API change
- ✅ Comments only where logic is non-obvious

### **Dependencies** (Medium if added)
- ✅ No new npm dependencies without approval in the architecture stage

## Test Coverage Review Checklist

### **Test Completeness** (High if gaps in critical paths)
- ✅ Every changed backend behaviour has a test in `backend/server.test.js`
- ✅ Happy path, each validation error, and edge cases are covered
- ✅ Backward compatibility: requests without new optional parameters still behave as before
- ✅ `npm test` passes (or `node --test backend/server.test.js`)

### **Test Quality** (Medium if flaky/brittle)
- ✅ Each test uses a fresh server/store (`withServer`)
- ✅ Dates are computed relative to now, never hard-coded
- ✅ Assertions check response bodies, not just status codes
- ✅ No test depends on another test's state
- ⚠️ Frontend has no automated tests — confirm the manual checklist covers UI changes

## Backward Compatibility Review Checklist

### **API Compatibility** (Blocker if broken)
- ✅ Existing paths, verbs, status codes and response fields unchanged
- ✅ New request parameters optional; new response fields additive
- ✅ Error shape still `{ "error": "..." }`

### **UI Compatibility** (High if breaks existing flows)
- ✅ Existing element ids preserved (see `.github/copilot-instructions.md`)
- ✅ Search → select → book → confirm → My trips → cancel still works
- ✅ Layout still works at ~390px width

### **Data Compatibility** (High if existing data breaks)
- ✅ Seed flights `FB101`–`FB503` and airports in `backend/data.js` unchanged
- ✅ Existing bookings keep working if the booking shape gains fields (new fields optional)

**Example finding:**
> File: `backend/store.js`
> Issue: `departWindow` is required in `searchFlights`, so existing calls without it now fail.
> Impact: The current frontend search returns 400.
> Fix: Treat it as optional; no filter when omitted.

## Review Process

### **Step 1: Read Requirements**
- Understand WHAT was supposed to be built (requirements.md)
- Understand WHY (Jira story context)

### **Step 2: Review Architecture**
- Check design decisions align with requirements
- Verify no over-engineering (YAGNI principle)
- Confirm technology choices match project standards (no new dependencies)

### **Step 3: Review Implementation**
- Read implementation-log.md to see what changed
- Read every changed file line-by-line
- Check against each category checklist above
- Document findings with severity, file, line, issue, impact, fix

### **Step 4: Check Tests**
- Verify every changed backend file has tests
- Run `npm test` and verify all pass
- Check coverage against @test-strategy targets
- Validate test quality (not just quantity)

### **Step 5: Check Documentation**
- README API table updated
- CHANGELOG.md updated (created by Stage 8 if absent)
- Comments added only for complex logic

### **Step 6: Make Decision**
- Count findings by severity
- Apply decision criteria (GO / GO WITH CONDITIONS / NO-GO)
- Document decision with rationale

## Review Findings Template

Use this format in `review-findings.md`:

```markdown
## Review Area: Security

### Finding 1: Unescaped passenger name
- **Severity:** Blocker
- **File:** `frontend/app.js`
- **Lines:** 210-214
- **Issue:** Passenger name is inserted into the page with `innerHTML`.
- **Impact:** A name such as `<img src=x onerror=...>` runs script in the user's browser.
- **Recommendation:** Use `textContent` / the `el()` helper.
- **Status:** Must fix before merge

### Finding 2: Numeric parameter not validated
- **Severity:** Medium
- **File:** `backend/store.js`
- **Lines:** 24-27
- **Issue:** `maxPrice` is passed to `Number()` without checking for `NaN`.
- **Impact:** `maxPrice=abc` silently returns no flights instead of a 400.
- **Recommendation:** Reject non-numeric or negative values with `HttpError(400, ...)`.
- **Status:** Recommended, can fix in follow-up if time-constrained
```

## Common Pitfalls to Watch For

### **Security Pitfalls**
- `innerHTML` with user data
- Path handling that allows `..` or encoded traversal
- Returning internals in error messages

### **Performance Pitfalls**
- Re-fetching and re-rendering everything on every keystroke
- Adding listeners inside render loops without cleanup

### **Maintainability Pitfalls**
- Magic numbers/strings (use named constants)
- Business rules creeping into `server.js` or the frontend only
- Copy-paste code (extract shared logic)

### **Test Pitfalls**
- Tests that only cover the happy path
- Hard-coded dates that expire
- Shared server/store across tests

## Review Checklist Summary

Before marking review complete, verify:
- ✅ All changed files read
- ✅ Security checklist applied
- ✅ Performance checklist applied
- ✅ Maintainability checklist applied
- ✅ Test coverage checklist applied
- ✅ Backward compatibility checklist applied
- ✅ Findings documented with severity
- ✅ Decision made (GO / GO WITH CONDITIONS / NO-GO)
- ✅ Rationale provided for decision
