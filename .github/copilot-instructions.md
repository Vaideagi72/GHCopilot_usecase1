# Project Context — Flight Booking

## What Is This Project

**Flight Booking** (branded **SkyBook** in the UI) is a simple full-stack flight booking app: a dependency-free Node.js REST backend plus a vanilla HTML/CSS/JavaScript frontend, served by the same server. It is used as a GitHub Copilot Capstone Project target and supports a complete **Agentic SDLC pipeline** — from reading a Jira story through requirements, architecture, design review, implementation, code review, verification, and PR — all driven by GitHub Copilot agents.

- **Local app:** `http://localhost:3000`
- **GitHub Repo:** `https://github.com/bharath-epam-ui/GHCopilot_usecase1`
- **Jira Board:** `https://bharathwaj1390.atlassian.net/jira/software/projects/KT/boards/34/backlog`

---

## Agentic SDLC Pipeline

This project uses an **8-stage agent pipeline** where each agent is a `.md` file under `.github/agents/`. Agents appear in the GitHub Copilot Chat **Agents dropdown** automatically.

### How to Run

1. Open GitHub Copilot Chat in VS Code
2. Select an agent from the Agents dropdown (e.g. **01 - Requirements Agent**)
3. Provide the Jira story key when asked (e.g. `KT-11`)
4. Each agent reads its inputs, performs its task, and writes its output artifact to `docs/agentic-sdlc/artifacts/`
5. Proceed to the next agent in sequence

> Story keys are **never hardcoded** — any Jira story from the KT project works.

### Agent Stages

| # | Agent File | Input | Output Artifact |
|---|---|---|---|
| 1 | `01-requirements.md` | Jira story key (user input) | `artifacts/requirements.md` |
| 2 | `02-architecture.md` | `requirements.md` | `artifacts/architecture.md` |
| 3 | `03-design-review.md` | `architecture.md` | `artifacts/design-review.md` |
| 4 | `04-implementation-plan.md` | `architecture.md` + `design-review.md` | `artifacts/impl-plan.md` |
| 5 | `05-implementation.md` | `impl-plan.md` | Code changes + `artifacts/implementation-log.md` |
| 6 | `06-review.md` | Changed files + `requirements.md` | `artifacts/review-findings.md` |
| 7 | `07-verify.md` | `review-findings.md` | `artifacts/verification-report.md` |
| 8 | `08-pr.md` | All prior artifacts | `artifacts/pr-description.md` |

### Active Jira Stories

| Story | Key | Source | Status |
|---|---|---|---|
| Filter flight search results by price and departure time | _(assigned on import)_ | `docs/jira/flight-search-filters-story.md` | Ready to import into the KT project |

### Artifact Location

All stage outputs are written to `docs/agentic-sdlc/artifacts/`.

### Skills (Domain Expertise)

The pipeline uses **4 domain-specific skills** that agents consult for best practices. They are written for this app's plain Node.js backend and vanilla JS frontend.

| Skill | Location | Purpose | Used By |
|-------|----------|---------|---------|
| **@test-strategy** | `.github/skills/test-strategy/` | Testing guidance: test types, coverage targets, test case generation | Agents 04, 05 |
| **@api-design** | `.github/skills/api-design/` | REST API standards: HTTP methods, status codes, validation, error handling | Agents 02, 05, 06 |
| **@code-review** | `.github/skills/code-review/` | Review framework: security, performance, maintainability, severity classification | Agent 06 |
| **@validation-hooks** | `.github/skills/validation/` | Quality gate validations: test coverage check, test pass rate check | Agents 05, 07 |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js 18+ (built-in `http` module, no framework, no dependencies) |
| Frontend | Vanilla HTML, CSS and JavaScript (no build step) |
| Storage | In-memory (resets on server restart) |
| Tests | Node's built-in test runner (`node:test`) |
| Dependencies | None — `package.json` has no dependencies |

---

## Project Structure

```text
Flight Booking/
├── .github/
│   ├── copilot-instructions.md      # This file — project-wide Copilot context
│   ├── agents/                      # Agentic SDLC pipeline (appear in Agents dropdown)
│   └── skills/                      # Domain expertise skills (referenced by agents)
├── backend/
│   ├── server.js                    # HTTP server: routing, JSON parsing, static file serving
│   ├── store.js                     # Data layer: flights, bookings, seat availability, validation
│   ├── data.js                      # Airports and the daily flight schedule
│   └── server.test.js               # API tests (node:test)
├── frontend/
│   ├── index.html                   # Page markup (search, results, dialogs, trips)
│   ├── styles.css                   # Styling
│   └── app.js                       # UI logic; calls the REST API with fetch
├── docs/
│   ├── jira/                        # User stories ready to import into Jira
│   └── agentic-sdlc/
│       └── artifacts/               # Stage outputs (written by agents)
├── package.json
└── README.md                        # Run/test instructions and API table
```

---

## Build & Run

```bash
npm start             # Start server → http://localhost:3000 (PORT env var overrides)
npm test              # Run backend API tests (node --test backend/server.test.js)
```

There is no install step, build step or linter. If PowerShell blocks `npm`, run `node backend/server.js` and `node --test backend/server.test.js` directly.

---

## Environment Variables

The app itself needs **no** environment variables. `.env.local` (gitignored) holds only pipeline credentials. Never commit real values.

```bash
# First-time setup — copy the template and fill in your values
cp .env.local.example .env.local
```

### Jira (used by Agent 01 to fetch story details)

| Variable | Value | Description |
|----------|-------|-------------|
| `JIRA_BASE_URL` | `https://bharathwaj1390.atlassian.net` | Atlassian domain |
| `JIRA_EMAIL` | `bharathwaj1390@gmail.com` | Atlassian account email |
| `JIRA_API_TOKEN` | _(secret)_ | Generate at [id.atlassian.com/manage-profile/security/api-tokens](https://id.atlassian.com/manage-profile/security/api-tokens) |
| `JIRA_PROJECT_KEY` | `KT` | Project key from board URL |

### GitHub (used by Agent 08 to create the PR)

| Variable | Value | Description |
|----------|-------|-------------|
| `GITHUB_REPO_OWNER` | `bharath-epam-ui` | GitHub username or org |
| `GITHUB_REPO_NAME` | `GHCopilot_usecase1` | Repository name |
| `GITHUB_EMAIL` | _(your git email)_ | Commit author email |
| `GITHUB_TOKEN` | _(secret)_ | Generate at [github.com/settings/tokens](https://github.com/settings/tokens) — scopes: `repo`, `pull_requests` |

---

## API Routes

There is no authentication; all routes are public.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/airports` | List airports (`{ code, city }`) |
| GET | `/api/flights?from=&to=&date=YYYY-MM-DD[&maxPrice=][&departWindow=]` | Search flights with per-date seat availability (`date` required, not in the past). Optional `maxPrice` (number ≥ 0) and `departWindow` (`morning` \| `afternoon` \| `evening`) filter results (AND); invalid values → `400` |
| POST | `/api/bookings` | Create a booking. Body: `{ flightId, date, passengers: [{ name }], contact: { email } }` → `201` |
| GET | `/api/bookings` | List bookings, newest first |
| GET | `/api/bookings/:ref` | Get a booking by reference |
| DELETE | `/api/bookings/:ref` | Cancel a booking and free its seats (idempotent) |

Errors are returned as `{ "error": "<message>" }` with status `400` (validation), `404` (not found) or `409` (not enough seats).

---

## Key Conventions (Non-Negotiable for All Agents)

- **No breaking changes** — existing API paths, HTTP verbs and response shapes must not change without explicit approval; new request parameters and response fields must be optional/additive
- **Data layer boundary** — business rules and data access live in `backend/store.js` (pure, testable, no HTTP); `backend/server.js` only parses requests, calls the store and sends responses
- **Typed errors** — throw `HttpError(status, message)` from the store; `server.js` converts it to `{ error }`
- **No new dependencies** unless explicitly approved in the architecture stage
- **Frontend uses the REST API only** — no shared code with the backend; build DOM with `el()` / `textContent` (never inject user data via `innerHTML`)
- **Seed data integrity** — existing flight IDs (`FB101`–`FB503`) and airport codes in `backend/data.js` must remain unchanged; the UI and tests reference them
- **Dates** — handled as `YYYY-MM-DD` strings in UTC
- **Tests** — every behaviour change gets a `node:test` case in `backend/server.test.js`; tests start the server on a random port and use a fresh store per test

---

## Data Model (Current Schema)

```javascript
// Flight (backend/data.js) — recurs daily; availability is tracked per flight per date
{ id: 'FB101', from: 'JFK', to: 'LAX', departs: '08:00', durationMin: 385, price: 289, seats: 60 }

// Search result = Flight + { date, available }

// Booking (backend/store.js)
{
  reference: 'A1B2C3',            // 6-char uppercase hex
  flightId, from, to, departs, date,
  passengers: [{ name }],         // 1–9 passengers
  contactEmail,
  totalPrice,                     // price × passengers
  status: 'CONFIRMED' | 'CANCELLED',
  createdAt                       // ISO 8601
}
```

---

## Frontend Element IDs

The UI has no `data-testid` attributes; elements are addressed by `id`. Existing ids must be preserved.

| Area | IDs |
|---|---|
| Navigation | `logo`, `.tab[data-view]` (`search` / `trips`), `trip-count` |
| Search form | `search-form`, `from`, `to`, `swap`, `date`, `pax-minus`, `pax-plus`, `pax-out`, `search-btn` |
| Results | `results-section`, `results-title`, `results-sub`, `results-count`, `sort-chips`, `date-strip`, `results` |
| Filters | `filters`, `max-price`, `depart-window`, `clear-filters`, `filter-error` |
| Booking dialog | `book-dialog`, `booking-form`, `passenger-fields` (inputs `pname-N`), `email`, `price-box`, `book-error`, `book-submit`, `book-cancel`, `book-close` |
| Confirmation | `confirm-dialog`, `confirm-body` |
| Trips | `view-trips`, `trips`, `cancel-dialog`, `cancel-text` |
| Feedback | `toasts`, `message` |
