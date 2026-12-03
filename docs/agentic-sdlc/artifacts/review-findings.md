# Review Findings — FB-1: Filter flight search results by price and departure time

**Scope reviewed:** `backend/store.js`, `backend/server.js`, `backend/server.test.js`, `frontend/index.html`, `frontend/app.js`, `frontend/styles.css`, `README.md`, `.github/copilot-instructions.md`
**Against:** `requirements.md` (FR-01 … FR-15), `architecture.md`, `design-review.md`
**Checklists applied:** @code-review (Security, Performance, Maintainability, Test Coverage, Backward Compatibility) and @api-design

## Summary

| Severity | Count | Status |
|----------|-------|--------|
| Blocker | 0 | — |
| High | 0 | — |
| Medium | 2 | 1 fixed during review, 1 handled in Stage 8 |
| Low | 5 | Accepted / optional |

## Checklist Results

| Review Area | Result | Notes |
|---|---|---|
| Correctness | ✅ | FR-01 … FR-14 verified in code and in a real browser run (17/17 checks in Stage 5); FR-15 covered by 10 passing tests |
| Security | ✅ | Strict anchored regex and allow-list (`Object.hasOwn`) in the store; no `innerHTML`/`insertAdjacentHTML`/`document.write`/`eval` in `frontend/` or `backend/` (grep clean); user data rendered via `el()`/`textContent`; no secrets in changed files; error bodies are `{ error }` only |
| Error Handling | ✅ | Server returns `400` with exact messages; client guards bad price input and shows inline error; stale responses ignored |
| Test Coverage | ✅ (after fix) | Happy path, boundaries, combos, invalid values, blank/whitespace, back-compat, error precedence |
| Code Clarity | ✅ | Small named helpers (`parseFilters`, `inWindow`, `fetchFlights`, `resetFilters`) |
| DRY | ✅ | One fetch helper shared by search, filter change and silent refresh. The price regex exists on both sides by design (frontend and backend share no code) |
| Dependency Safety | ✅ | `package.json` untouched; no new dependencies |
| API design | ✅ | GET with optional lowerCamelCase params, AND semantics, unknown enum → 400, only 200/400 used, response shape unchanged |
| Backward compatibility | ✅ | Existing paths, verbs, response fields and element ids preserved; seed data untouched; existing tests unchanged and passing |

## Findings

### Review Area: Test Coverage

#### Finding 1: Window boundary minutes not exercised
- **Severity:** Medium
- **File:** `backend/server.test.js`, `backend/store.js` (`inWindow`)
- **Issue:** FR-06 requires correct membership at 05:00, 11:59, 12:00, 17:59, 18:00, 23:59, but the seed flights have no departures at those exact minutes, so the API tests could not prove the boundaries.
- **Impact:** An off-by-one in `inWindow` (`<` vs `<=`) would pass the suite.
- **Recommendation:** Unit-test `inWindow` against `DEPART_WINDOWS` directly.
- **Status:** ✅ **Fixed during review.** `inWindow` and `DEPART_WINDOWS` are now exported from `store.js` (additive; `createStore` / `HttpError` unchanged) and a boundary test was added, plus a whitespace-trimming API test. Suite: 10/10 passing.

### Review Area: Process / Repository Hygiene

#### Finding 2: Working tree contains unrelated deletions and an unprotected secrets file
- **Severity:** Medium
- **File:** repository root (`git status`)
- **Issue:** Many unrelated files from the previous project are shown as deleted, `backend/` and `frontend/` are untracked, `.gitignore` is deleted, and `.env.local` (real credentials) is untracked.
- **Impact:** A careless `git add -A` / `git commit -a` in Stage 8 could commit secrets and unrelated deletions into the FB-1 PR.
- **Recommendation:** In Stage 8, stage only the FB-1 files explicitly (listed below) and never `.env.local`; confirm with `git diff --cached --name-only` before committing.
- **Status:** Plan defined; enforced in Stage 8. Not a code defect.

FB-1 files to stage: `backend/store.js`, `backend/server.js`, `backend/server.test.js`, `frontend/index.html`, `frontend/app.js`, `frontend/styles.css`, `README.md`, `.github/copilot-instructions.md`, and the `docs/agentic-sdlc/` artifacts. (Because `backend/` and `frontend/` are untracked, their other files — `data.js` etc. — must also be added for the app to run; Stage 8 should confirm the intended baseline with the user.)

### Review Area: Maintainability / UX (Low)

#### Finding 3: Local name `window` in `searchFlights`
- **Severity:** Low
- **File:** `backend/store.js` (`searchFlights`, `parseFilters`)
- **Issue:** `window` is a browser global name; harmless in Node but slightly confusing.
- **Recommendation:** Rename to `departRange` in a follow-up.
- **Status:** Accepted.

#### Finding 4: "Cheapest" / "Fastest" tags are relative to the filtered list
- **Severity:** Low
- **File:** `frontend/app.js` (`renderResults`)
- **Issue:** With filters active, the badges mark the best flight among the filtered results, not the whole route.
- **Recommendation:** Acceptable and arguably expected; not specified by the story.
- **Status:** Accepted.

#### Finding 5: Invalid price text and date-pill clicks
- **Severity:** Low
- **File:** `frontend/app.js` (`applyFilters`)
- **Issue:** While an invalid price is shown with its inline error, the previous valid filters stay applied; clicking a date pill uses those, not the invalid text.
- **Recommendation:** Acceptable by design (invalid input is never sent).
- **Status:** Accepted.

#### Finding 6: Skeleton could remain if a search is superseded by a failing silent refresh
- **Severity:** Low
- **File:** `frontend/app.js` (`fetchFlights`, `runSearchSilently`)
- **Issue:** `runSearchSilently` swallows errors; if it supersedes a `runSearch` and then fails, the loading skeleton stays until the next action. Requires a server failure at that exact moment.
- **Recommendation:** Follow-up: render the error in `runSearchSilently` when `results` still shows skeletons.
- **Status:** Accepted.

#### Finding 7: Extremely long digit strings in `maxPrice`
- **Severity:** Low
- **File:** `backend/store.js` (`parseFilters`)
- **Issue:** A 400-digit `maxPrice` parses to `Infinity` (matches all flights). The regex is linear (no ReDoS) and the result is harmless.
- **Status:** Accepted.

## Test Run

`node --test backend/server.test.js` → **10 tests, 10 pass, 0 fail** (8 pre-review + 2 added in this review). `node --check` clean for changed JS.

## Go / No-Go

**✅ GO** — Zero Blocker/High findings. Medium Finding 1 was fixed and re-tested; Medium Finding 2 is a process risk with a defined mitigation in Stage 8. Low findings are accepted.

## Required Fixes Before PR

None (no blocking High severity issues). Carry Finding 2's staging rules into Stage 8.
