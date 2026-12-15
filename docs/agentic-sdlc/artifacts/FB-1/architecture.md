# Architecture: FB-1

## 1. Jira Story

**Key:** FB-1  
**Title:** Filter flight search results by price and departure time  
**URL:** https://vaideagi72.atlassian.net/browse/FB-1

## 2. Impacted Files

| File Path | Change Type | Reason |
|-----------|-------------|--------|
| `backend/store.js` | None | Filter logic (maxPrice, departWindow) already implemented in `searchFlights` and `parseFilters` |
| `backend/server.js` | None | Already passes maxPrice and departWindow query parameters to store.searchFlights |
| `backend/server.test.js` | None | Existing tests already cover filter parameters; no new API surface area |
| `frontend/index.html` | None | Filter UI elements already present (max-price, depart-window, clear-filters) |
| `frontend/app.js` | None | Filter state management, debouncing, and API calls already implemented |
| `frontend/styles.css` | None | Filter panel styles already present |
| `backend/data.js` | None | No changes to seed data required |

**Note:** All requirements for FB-1 are already implemented in the current codebase. The backend accepts and validates optional `maxPrice` and `departWindow` query parameters, the store filters flights accordingly, and the frontend provides a fully functional filter UI with debounced input, error handling, and automatic result updates. This architecture document serves as a reference for the existing implementation.

## 3. Data Model Changes

**No changes required.** The existing data model already supports filtering:

```javascript
// Flight object (backend/data.js) - no changes
{
  id: string,          // e.g., "FB101"
  from: string,        // airport code
  to: string,          // airport code
  departs: string,     // "HH:MM" format
  durationMin: number, // flight duration in minutes
  price: number,       // price per person (USD)
  seats: number        // total seats on flight
}

// Search result (backend/store.js) - no changes
{
  ...flight,           // all flight fields
  date: string,        // "YYYY-MM-DD" format
  available: number    // seats - seatsTaken(flightId, date)
}
```

**All fields are existing.** Filtering is applied during search query execution using existing flight.price and flight.departs fields.

## 4. API Contract Changes

### GET /api/flights

**Existing query parameters (no removal or renaming):**
- `from` (optional string) — origin airport code
- `to` (optional string) — destination airport code
- `date` (required string) — departure date in YYYY-MM-DD format

**Query parameters already supported:**
- `maxPrice` (optional string) — maximum price per person; must be non-negative number
- `departWindow` (optional string) — departure time window; must be "morning", "afternoon", or "evening"

**Request example:**
```
GET /api/flights?from=JFK&to=LAX&date=2026-12-22&maxPrice=250&departWindow=morning
```

**Response (200 OK):**
```json
[
  {
    "id": "FB101",
    "from": "JFK",
    "to": "LAX",
    "departs": "08:00",
    "durationMin": 385,
    "price": 289,
    "seats": 60,
    "date": "2026-12-22",
    "available": 60
  }
]
```

**Error responses (already implemented):**
- `400` — Invalid date format, maxPrice validation failure, or invalid departWindow value
  ```json
  { "error": "maxPrice must be a non-negative number" }
  { "error": "departWindow must be morning, afternoon or evening" }
  ```
- `500` — Internal server error

**Backward compatibility:** Requests that omit `maxPrice` and `departWindow` behave identically to the current implementation (no filtering applied).

**Confirmation:** No existing fields removed or renamed. No existing query parameters changed. Response shape remains unchanged.

## 5. Store Logic Changes

**No changes required.** The following logic is already implemented in `backend/store.js`:

### Existing filter validation (`parseFilters` function)
```javascript
// Lines 28-43: Already validates maxPrice and departWindow
function parseFilters({ maxPrice, departWindow }) {
  const filters = {};
  if (!isBlank(maxPrice)) {
    const raw = String(maxPrice).trim();
    if (!MAX_PRICE_RE.test(raw)) throw new HttpError(400, 'maxPrice must be a non-negative number');
    filters.maxPrice = Number(raw);
  }
  if (!isBlank(departWindow)) {
    const raw = String(departWindow).trim();
    if (!Object.hasOwn(DEPART_WINDOWS, raw)) {
      throw new HttpError(400, 'departWindow must be morning, afternoon or evening');
    }
    filters.window = DEPART_WINDOWS[raw];
  }
  return filters;
}
```

### Existing filter application (`searchFlights` function)
```javascript
// Lines 53-62: Already applies filters during search
function searchFlights({ from, to, date, maxPrice, departWindow }) {
  if (!validDate(date)) throw new HttpError(400, 'A valid date (YYYY-MM-DD) is required');
  if (date < todayStr()) throw new HttpError(400, 'Date cannot be in the past');
  const { maxPrice: cap, window } = parseFilters({ maxPrice, departWindow });
  return flights
    .filter((f) => (!from || f.from === from) && (!to || f.to === to))
    .filter((f) => cap === undefined || f.price <= cap)              // price filter
    .filter((f) => !window || inWindow(f.departs, window))          // departure window filter
    .map((f) => withAvailability(f, date));
}
```

### Existing departure time windows
```javascript
// Lines 14-18: Already defined
const DEPART_WINDOWS = {
  morning: [5 * 60, 12 * 60],      // 05:00–11:59
  afternoon: [12 * 60, 18 * 60],   // 12:00–17:59
  evening: [18 * 60, 24 * 60],     // 18:00–23:59
};
```

**Business rules already enforced:**
- Date validation occurs before filter validation (line 54)
- maxPrice filter uses `<=` comparison (flights equal to maxPrice are included)
- departWindow uses inclusive start, exclusive end time ranges
- Both filters use AND logic (a flight must satisfy both conditions if both are provided)
- Invalid filter values throw `HttpError(400, message)` with descriptive messages

## 6. UI Changes

**No changes required.** The frontend already implements the complete filter UX:

### `frontend/index.html` (existing elements)
```html
<!-- Lines 66-82: Filter panel already present in results section -->
<div class="filters" id="filters" role="group" aria-label="Filters">
  <div class="field">
    <label for="max-price">Max price (USD, per person)</label>
    <input type="number" id="max-price" min="0" inputmode="decimal" placeholder="Any" />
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

**Element IDs already in use:** `filters`, `max-price`, `depart-window`, `clear-filters`, `filter-error`

### `frontend/app.js` (existing logic)

**State management (already implemented):**
```javascript
// Lines 9: Filter state initialized
filters: { maxPrice: '', window: '' }

// Line 89: Filters reset on route change
if (routeChanged) resetFilters();

// Lines 138-144: resetFilters function
function resetFilters() {
  clearTimeout(filterTimer);
  state.filters = { maxPrice: '', window: '' };
  $('max-price').value = '';
  $('depart-window').value = '';
  $('filter-error').textContent = '';
}
```

**API call with filters (already implemented):**
```javascript
// Lines 94-107: fetchFlights builds URL with filter parameters
async function fetchFlights() {
  const q = state.query;
  const params = new URLSearchParams({ from: q.from, to: q.to, date: q.date });
  if (state.filters.maxPrice !== '') params.set('maxPrice', state.filters.maxPrice);
  if (state.filters.window) params.set('departWindow', state.filters.window);
  const seq = ++fetchSeq;
  try {
    const flights = await api(`/flights?${params}`);
    return seq === fetchSeq ? flights : null;
  } catch (err) {
    if (seq !== fetchSeq) return null;
    throw err;
  }
}
```

**Frontend validation (already implemented):**
```javascript
// Lines 135-169: Debounced filter application with validation
const PRICE_RE = /^\d+(\.\d+)?$/;

function applyFilters() {
  const raw = $('max-price').value.trim();
  if ($('max-price').validity.badInput || (raw !== '' && !PRICE_RE.test(raw))) {
    $('filter-error').textContent = 'Enter a non-negative price';
    return;
  }
  $('filter-error').textContent = '';
  state.filters = { maxPrice: raw, window: $('depart-window').value };
  refreshResults();
}

// Lines 176-184: Event listeners with debouncing
$('max-price').addEventListener('input', () => {
  clearTimeout(filterTimer);
  filterTimer = setTimeout(applyFilters, 300);  // 300ms debounce
});
$('depart-window').addEventListener('change', () => {
  clearTimeout(filterTimer);
  applyFilters();
});
$('clear-filters').addEventListener('click', clearFilters);
```

**Empty results handling (already implemented):**
```javascript
// Lines 221-227: Shows "No flights match your filters" with clear button
if (!count) {
  if (hasActiveFilters()) {
    const clear = el('button', { type: 'button', className: 'ghost', textContent: 'Clear filters' });
    clear.addEventListener('click', clearFilters);
    $('results').replaceChildren(el('div', { className: 'empty' }, el('p', { textContent: 'No flights match your filters' }), clear));
    return;
  }
  // ... (shows generic "No flights" message if no filters active)
}
```

**DOM construction:** All UI elements are built with `el()` and `textContent` (never `innerHTML` with user data), ensuring XSS safety.

### `frontend/styles.css` (existing styles)
No changes required. The `.filters`, `.field`, `.form-error`, and `.ghost` button styles are already present.

## 7. Backward Compatibility Statement

**All changes are additive and optional:**

- **`backend/store.js`**: The `searchFlights` function accepts optional `maxPrice` and `departWindow` parameters. When omitted, filtering is skipped, preserving existing behavior. No existing parameters changed or removed.

- **`backend/server.js`**: The `/api/flights` route passes `maxPrice` and `departWindow` from query parameters to the store. Requests without these parameters behave identically to the current implementation.

- **`backend/server.test.js`**: No changes required. Existing tests continue to pass. Filter parameters are optional, so existing test requests remain valid.

- **`frontend/index.html`**: Filter UI elements are part of the existing `#filters` container within `#results-section`. No existing element IDs removed or renamed.

- **`frontend/app.js`**: Filter state is initialized to empty strings (no filters active). The `fetchFlights` function only adds filter parameters to the URL when they are non-empty. Existing search behavior (without filters) is unchanged.

- **`frontend/styles.css`**: No changes required. Filter styles are already present.

- **`backend/data.js`**: No changes. Seed data (flight IDs, prices, departure times, airport codes) remains unchanged.

**Confirmation:** No breaking changes. All existing API contracts, element IDs, test assumptions, and seed data are preserved. New functionality is purely additive.

## 8. Rollback Strategy

Since all functionality for FB-1 is already implemented in the codebase, no rollback is necessary. If a rollback were required:

**Files to restore (hypothetically):**
1. `backend/store.js` — remove `maxPrice` and `departWindow` parameter handling from `searchFlights` and `parseFilters`
2. `backend/server.js` — remove `maxPrice` and `departWindow` query parameter extraction (lines 64-65)
3. `frontend/index.html` — remove the `.filters` container (lines 66-82)
4. `frontend/app.js` — remove filter state, `applyFilters`, `resetFilters`, debouncing logic, and filter URL parameter construction
5. `frontend/styles.css` — remove `.filters`, `.field`, and related styles

**Database/state cleanup:** None required (in-memory store; no persistent filter state)

**API versioning:** Not required (optional parameters; backward compatible)

**Testing after rollback:** Run `npm test` to verify all existing tests pass. Manually verify search flow works without filters.

**Estimated rollback time:** < 15 minutes (simple file restore via git)

**Rollback risk:** Low. Filter functionality is isolated to the search results view and does not affect bookings, cancellations, or trip history.

---

## Summary

**All requirements for FB-1 are already implemented.** The backend accepts and validates optional `maxPrice` and `departWindow` query parameters, the store logic filters results using existing flight data fields, and the frontend provides a complete filter UI with:
- Real-time debounced filtering (300ms delay for price input)
- Combined AND logic for multiple filters
- Filter reset on route change
- Clear filters button
- Inline validation error messages
- Empty results handling with filter suggestions

**No code changes are necessary.** This architecture document serves as a reference for the existing implementation, confirming it meets all functional and non-functional requirements in `requirements.md`.
