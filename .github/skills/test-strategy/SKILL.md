---
name: test-strategy
description: >
  Testing strategy guidance for the Flight Booking app (Node.js backend, vanilla JS frontend).
  Provides test coverage targets, test patterns, test type selection, and naming conventions.
  Use this skill when planning tests, writing tests, or reviewing test coverage.
applyTo: "**/*.{js,md}"
---

# Test Strategy for Flight Booking

The project has **no dependencies**. Tests use Node's built-in runner (`node:test`) and `node:assert`, plus the global `fetch`. There is no Jest, no jsdom and no component test tooling.

Run tests with:

```bash
npm test                                # runs: node --test backend/server.test.js
node --test backend/server.test.js      # same, if PowerShell blocks npm
```

## Test Type Selection

### **API Tests** (`backend/server.test.js`) — the primary test type

**When:** Any change to `backend/store.js` or `backend/server.js`. The store holds the business rules; tests exercise them through real HTTP requests against a server started on a random port.

**Pattern (already in the file — reuse these helpers):**
```javascript
const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('./server');

async function withServer(fn) {
  const server = createServer();                 // fresh store per test
  await new Promise((r) => server.listen(0, r)); // random free port
  const base = `http://localhost:${server.address().port}`;
  try { await fn(base); } finally { server.close(); }
}

test('GET /api/flights rejects a past date', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/api/flights?date=2000-01-01`);
    assert.strictEqual(res.status, 400);
    assert.ok((await res.json()).error);
  });
});
```

### **Store Unit Tests** (optional, same file or `backend/store.test.js`)

**When:** Pure rule logic is easier to assert by calling `createStore()` directly (e.g. seat arithmetic, validation edge cases). Prefer API tests unless the HTTP layer adds noise. If you add a new test file, update the `test` script in `package.json` so it runs.

### **Frontend (no automated tests)**

`frontend/*` has no test tooling. Verify UI changes with the manual smoke checklist in Stage 7, or with a browser automation tool (e.g. Playwright MCP) during development. Do **not** add a test framework or build step without architecture approval.

## Coverage Targets by File Type

There is no coverage tool; use these as review targets (every branch has at least one test case).

| File | Target | Rationale |
|------|--------|-----------|
| `backend/store.js` | Every validation branch and every state change | Holds all business rules and seat accounting |
| `backend/server.js` | Every route, plus 400/404/409 paths | Contract with the frontend |
| `backend/data.js` | None (static data) | Covered indirectly through search/booking tests |
| `frontend/*` | Manual checklist | No automated UI tests |

## Test Patterns

### **Dates**
Use a future date computed in the test; never hard-code a date that will become the past:
```javascript
const future = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
```

### **Isolation**
Create a new server (and therefore a new in-memory store) per test via `withServer`. Never rely on state left by another test.

### **Seat accounting**
Capacity is per flight per date. To test overbooking, book in batches of up to 9 passengers until the flight is nearly full (see the existing "validation and overbooking" test).

### **Request helpers**
Wrap repeated requests in small helpers such as `post(base, body)` rather than repeating `fetch` options.

## Test Organization

### **File Naming**
- API tests: `backend/server.test.js`
- Store unit tests (if added): `backend/store.test.js`
- Test files end in `.test.js` and sit next to the code they test

### **Test Structure (AAA Pattern)**
```javascript
test('cancelling a booking frees its seats', async () => {
  await withServer(async (base) => {
    // Arrange — find a flight and create a booking
    // Act — DELETE /api/bookings/:ref
    // Assert — status is CANCELLED and availability is restored
  });
});
```

### **Test Naming Convention**
Describe behaviour, not implementation: `'<action or endpoint> <expected result>'`, e.g. `'POST /api/bookings returns 409 when seats are insufficient'`.

## What to Test (Priority Order)

### **Priority 1: Critical Paths**
- Search returns flights with correct `available` seats
- Booking succeeds, computes `totalPrice`, reduces availability
- Cancelling restores availability (and is idempotent)

### **Priority 2: Edge Cases and Validation**
- Missing/invalid/past date → 400
- Empty or >9 passengers, blank passenger name, invalid email → 400
- Unknown flight or booking reference → 404
- Insufficient seats → 409
- **Backward compatibility:** requests without any newly added optional parameter behave exactly as before

### **Priority 3: Combined Behaviour**
- Multiple filters/parameters together
- Several bookings on the same flight and date; same flight on different dates

### **Priority 4: Frontend**
- Covered by the manual smoke checklist (Stage 7)

### **DO NOT Test:**
- Node internals or `http` module behaviour
- Constants and static data in `data.js` on their own
- Implementation details (internal Maps) — assert only on API responses

## Test Case Generation Template

When writing test tasks in implementation plans, use this format:

```markdown
**TASK-05: API tests for maxPrice filter**
- File: `backend/server.test.js`
- Test Cases:
  1. GET /api/flights without maxPrice returns all flights for the route (unchanged behaviour)
  2. maxPrice equal to a flight's price includes that flight
  3. maxPrice below the cheapest price returns an empty array
  4. maxPrice=abc returns 400 with an error message
  5. maxPrice=-5 returns 400 with an error message
  6. maxPrice combined with departWindow applies both filters
- Setup: `withServer`, future date from `Date.now() + 7 days`
- Coverage Target: every validation branch and the happy path
- Validation: `node --test backend/server.test.js`
```

## Common Testing Pitfalls

### **❌ Avoid: Hard-coded dates**
```javascript
// Bad — breaks once the date is in the past
fetch(`${base}/api/flights?date=2026-12-10`);

// Good
fetch(`${base}/api/flights?date=${future}`);
```

### **❌ Avoid: Shared state between tests**
```javascript
// Bad — one server for the whole file; bookings leak between tests
const server = createServer();

// Good — a fresh server per test via withServer()
```

### **❌ Avoid: Forgetting to await or close**
Always `await` every `fetch`/`json()` call and close the server in `finally`, or the test runner will hang.

### **❌ Avoid: Asserting only the status code**
Also assert the response body (`error` message, `status`, `available`), otherwise wrong data can pass.

## Test Task Breakdown Rules for Implementation Plans

When creating implementation plans, ALWAYS include test tasks immediately after their corresponding backend tasks:

**Pattern:**
1. TASK-01: Implement rule in `backend/store.js`
2. TASK-02: Parse parameter in `backend/server.js`
3. **TASK-03: Test store + route behaviour (`backend/server.test.js`)** ← Must follow the backend tasks, before UI work
4. TASK-04: Implement UI (`frontend/*`)
5. TASK-05: Manual UI verification steps (Stage 7 checklist)

**Validation:**
- Every modified backend file must be covered by a test task
- Test tasks must list specific test cases (numbered)
- Tests must cover happy path, each validation error, and backward compatibility
