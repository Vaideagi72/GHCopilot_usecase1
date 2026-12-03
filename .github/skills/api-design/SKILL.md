---
name: api-design
description: >
  REST API design standards for the Flight Booking Node.js backend.
  Covers HTTP method selection, status codes, error handling, request/response formats, and validation patterns.
  Use when designing or reviewing API endpoints.
applyTo: "backend/**/*.{js,md}"
---

# REST API Design Standards for Flight Booking

The API is served by `backend/server.js` (plain `http` module, no framework) and implemented in `backend/store.js`. It has **no authentication**. Responses are plain JSON — there is no `{ data: ... }` envelope.

## HTTP Method Selection

| Method | Use Case | Example | Idempotent | Has Body |
|--------|----------|---------|------------|----------|
| **GET** | Retrieve resource(s) | `GET /api/flights?from=JFK&to=LAX&date=2026-12-10` | ✅ Yes | ❌ No |
| **POST** | Create a resource | `POST /api/bookings` | ❌ No | ✅ Yes |
| **PUT** | Replace a resource | _(not used yet)_ | ✅ Yes | ✅ Yes |
| **PATCH** | Partial update | _(not used yet)_ | ✅ Yes | ✅ Yes |
| **DELETE** | Remove / cancel a resource | `DELETE /api/bookings/A1B2C3` | ✅ Yes | ❌ No |

### **Method Selection Rules**
- Searching and listing is always **GET** with query parameters; it must not change state.
- Creating something that gets a server-generated ID/reference is **POST**.
- Use **DELETE** for cancelling; the project cancels by marking `status: "CANCELLED"` (soft delete) and returns the updated booking.

### **Current Project Convention**
Cancelling is `DELETE /api/bookings/:ref` and is idempotent (cancelling twice returns the cancelled booking, not an error). Keep this behaviour.

## Status Code Standards

### **2xx Success**
| Code | When | Example |
|------|------|---------|
| **200 OK** | Successful GET or DELETE | Search results, booking details, cancelled booking |
| **201 Created** | Successful POST that creates a resource | `POST /api/bookings` |

### **4xx Client Errors**
| Code | When | Example body |
|------|------|--------------|
| **400 Bad Request** | Invalid input (format or semantic) | `{ "error": "A valid date (YYYY-MM-DD) is required" }` |
| **404 Not Found** | Resource or route does not exist | `{ "error": "Booking not found" }` |
| **409 Conflict** | Valid request that conflicts with current state | `{ "error": "Not enough seats available" }` |
| **413 Payload Too Large** | Body over 1 MB | `{ "error": "Payload too large" }` |

### **5xx Server Errors**
| Code | When | Example body |
|------|------|--------------|
| **500 Internal Server Error** | Unexpected exception | `{ "error": "Internal server error" }` — never leak stack traces |

### **Current Project Convention**
Only 200, 201, 400, 404, 409, 413 and 500 are in use. Do not introduce 401/403 unless authentication is added by an approved story.

## Request/Response Format Standards

### **Request Body (POST)**
JSON with `Content-Type: application/json`:
```json
{
  "flightId": "FB101",
  "date": "2026-12-10",
  "passengers": [{ "name": "Ada Lovelace" }],
  "contact": { "email": "ada@example.com" }
}
```

### **Response Body (Success)**
Return the resource (or array) directly:
```json
{
  "reference": "A1B2C3",
  "flightId": "FB101",
  "from": "JFK", "to": "LAX", "departs": "08:00", "date": "2026-12-10",
  "passengers": [{ "name": "Ada Lovelace" }],
  "contactEmail": "ada@example.com",
  "totalPrice": 289,
  "status": "CONFIRMED",
  "createdAt": "2026-12-03T08:00:00.000Z"
}
```

### **Response Body (Error)**
Always exactly one field:
```json
{ "error": "Human-readable message" }
```

### **Compatibility rules**
- Never remove or rename an existing response field.
- New response fields must be additive; new request fields/parameters must be optional.
- When a new optional parameter is omitted, the response must be identical to before.

## Query Parameter Conventions

### **Filtering**
- Use optional, lowerCamelCase parameters on GET collections: `from`, `to`, `date`, and new ones such as `maxPrice`, `departWindow`.
- Omitted parameter = no filtering on that dimension.
- Multiple filters combine with AND.
- Unknown values for enumerated parameters (e.g. `departWindow`) → `400`, never silently ignored.

### **Sorting / Pagination** (Future Enhancement)
Not implemented; sorting is done client-side. If added, use `?sort=price&order=asc` and `?limit=&offset=`.

## Authentication Pattern

The app has **no authentication**: all endpoints are public and bookings are visible to everyone using the server. This is a known limitation. Reviewers should not flag missing auth as a defect, but any new endpoint that exposes personal data (names, emails) should be called out in the architecture stage.

## Validation Best Practices

### **Two-Stage Validation Pattern**
Validation lives in `backend/store.js` and throws `HttpError`:

1. **Format validation** — types, presence, patterns (400)
2. **Semantic validation** — business rules against current state (404 / 409)

```javascript
function createBooking({ flightId, date, passengers, contact }) {
  // Stage 1: format
  if (!Array.isArray(passengers) || passengers.length < 1 || passengers.length > 9) {
    throw new HttpError(400, 'Between 1 and 9 passengers are required');
  }
  // Stage 2: semantic
  const flight = flights.find((f) => f.id === flightId);
  if (!flight) throw new HttpError(404, 'Flight not found');
  if (flight.seats - seatsTaken(flightId, date) < passengers.length) {
    throw new HttpError(409, 'Not enough seats available');
  }
  // ...mutate state only after all checks pass
}
```

### **Validation Checklist**
- ✅ Required fields present and correctly typed
- ✅ Strings trimmed before checking for emptiness
- ✅ Dates match `YYYY-MM-DD`, are real dates, and are not in the past (UTC)
- ✅ Numeric parameters parsed and range-checked (reject `NaN`, negatives)
- ✅ State is only mutated after every check has passed
- ✅ Error messages are specific and safe to show to users

## Error Handling Pattern

The store throws `HttpError(status, message)`; `server.js` catches it centrally:

```javascript
try {
  // route handling...
} catch (err) {
  if (err instanceof HttpError) return send(res, err.status, { error: err.message });
  if (err instanceof URIError) return send(res, 400, { error: 'Bad request' });
  console.error(err);
  send(res, 500, { error: 'Internal server error' });
}
```

### **Error Response Consistency**
- Every error response is `{ "error": "<message>" }`.
- Log unexpected errors server-side; never return stack traces or internals.
- Handle malformed JSON (400) and oversized bodies (413) before reaching the store.

## API Route Structure

### **File Organization**
```
backend/
├── server.js   # routing, JSON parsing, static files, error mapping
├── store.js    # business rules, validation, state (no HTTP code)
└── data.js     # static airports and flight schedule
```

### **Route Handler Template**
Add routes inside `createServer` in `server.js`:
```javascript
if (req.method === 'GET' && pathname === '/api/example') {
  const q = url.searchParams;
  return send(res, 200, store.example({ foo: q.get('foo') }));
}
```
The route only parses input, calls one store method and sends the result.

## Data Layer Boundary

- **`server.js` never contains business rules or touches data structures directly** — it calls `store.*` methods.
- **`store.js` never imports `http` or builds responses** — it returns plain objects or throws `HttpError`.
- Each `createServer()` call gets its own store (`createStore()`), which keeps tests isolated.

## URL Design Conventions

### **Resource-Oriented URLs**
```
✅ GET    /api/flights?from=JFK&to=LAX&date=2026-12-10
✅ POST   /api/bookings
✅ GET    /api/bookings/A1B2C3
✅ DELETE /api/bookings/A1B2C3

❌ POST   /api/cancelBooking
❌ GET    /api/getFlights
```

### **Naming Rules**
- Plural nouns for collections (`/bookings`, `/flights`)
- Lowercase; kebab-case for multi-word resources
- Query parameters in lowerCamelCase
- Existing paths and verbs must not change

## Security Checklist

- ✅ Validate all input (body, query, path)
- ✅ Booking references matched with a strict pattern (`[A-Za-z0-9]+`)
- ✅ Static file serving blocks path traversal (resolved path must stay inside `frontend/`)
- ✅ No secrets in code or responses
- ✅ Errors do not leak stack traces
- ✅ Body size capped (1 MB)
- ⚠️ No authentication or rate limiting — acceptable for this demo; document if scope changes

## Testing API Routes

Test every endpoint through HTTP in `backend/server.test.js` using the `withServer` helper — see @test-strategy. Cover success, each 400 validation case, 404, 409 and backward compatibility.

## API Documentation Template

Document new or changed endpoints in `README.md` (API table) and in `architecture.md`:

```markdown
### GET /api/flights (Modified)

**New optional query parameters:**
- `maxPrice` (number, ≥ 0) — only flights with `price <= maxPrice`
- `departWindow` (`morning` | `afternoon` | `evening`) — filter by departure time

**Success:** `200` — array of flights (same shape as before)
**Errors:**
- `400` `{ "error": "maxPrice must be a non-negative number" }`
- `400` `{ "error": "departWindow must be morning, afternoon or evening" }`

**Backward compatibility:** requests without the new parameters are unchanged.
```

## API Versioning (Future Enhancement)

Not needed for this app. If a breaking change is ever required, add a new path prefix (`/api/v2/...`) and keep `/api/...` working.
