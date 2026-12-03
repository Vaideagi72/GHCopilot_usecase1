# Design Review — FB-1: Filter flight search results by price and departure time

**Reviewed:** `docs/agentic-sdlc/artifacts/architecture.md` against `requirements.md`
**Reviewer mode:** Orchestrator (architecture updated automatically for Medium findings)

## Checklist Summary

| Review Area | Result | Notes |
|---|---|---|
| Correctness | ✅ | All FR-01…FR-15 map to a design element; boundaries (inclusive price, window end exclusive at next hour) are explicit |
| Security | ✅ | Strict server-side validation (anchored linear regex, `Object.hasOwn` allow-list); frontend uses `el()`/`textContent`; no secrets; no personal data exposed |
| Error Handling | ⚠️ → ✅ | Client-side invalid input handling was under-specified (F-01) — fixed |
| Test Coverage | ⚠️ → ✅ | No concrete test matrix (F-03) — added in §10a |
| Code Clarity | ✅ | Single `fetchFlights()` helper, `parseFilters`, `inWindow` are clear |
| DRY Principle | ✅ | One fetch helper shared by search / date pill / silent refresh; `toMinutes` exists on the frontend only, store adds its own tiny helper (different layers by convention) |
| Dependency Safety | ✅ | No dependencies added |

## Findings

| ID | Severity | Location | Issue | Resolution |
|----|----------|----------|-------|------------|
| F-01 | Medium | architecture §10 (UI) | "Negative/blank value treated as unset locally" was ambiguous: `<input type="number">` can emit `1e3`, `-5`, or `''` for invalid text; sending these would hit server 400 and wipe the results with an error, contradicting "instant feedback". | Client sends `maxPrice` only if it matches `/^\d+(\.\d+)?$/`; otherwise shows an inline `#filter-error` and keeps current results. |
| F-02 | Medium | architecture §10 (UI) | Filter reset on a new route must also clear the DOM inputs, otherwise state and UI diverge (FR-13). | `resetFilters()` clears state, `#max-price`, `#depart-window` and `#filter-error`. |
| F-03 | Medium | architecture (missing) | No test plan despite FR-15; boundary and validation cases not enumerated. | Added §10a test matrix T1–T12 using seed data; frontend verified manually (no frontend test runner, none to be added). |
| F-04 | Low | architecture §10 (HTML) | `aria-live` on both `#results-count` and `#results` would double-announce. | Removed `aria-live` from `#results-count`. |
| F-05 | Low | architecture §10 (UI) | Empty-state button needs a way to avoid duplicate ids. | Created in JS with a class; shares `resetFilters()` handler. |
| F-06 | Low | architecture §8 | When a route has no flights and filters are active, the "No flights match your filters" message is shown (client cannot distinguish). Acceptable; **Clear filters** then reveals the route-level message. | Accepted as-is; noted in decisions. |
| F-07 | Low | architecture §9 | `.5` and `5.` are rejected by the price regex. | Accepted; documented behaviour (digits required both sides of `.`). |

No High severity findings. No breaking changes: API path/verb/response shape unchanged, new params optional, existing element ids preserved, seed data untouched.

## Decisions

1. Filtering is performed server-side; the frontend re-queries on each filter change (debounced 300 ms for price) and keeps client-side sorting.
2. Filters live in `state.filters`, separate from `state.query`; they reset only when a form search changes origin or destination.
3. `departWindow` is a case-sensitive allow-list (`morning` / `afternoon` / `evening`); blank values are treated as omitted; `maxPrice=0` is valid.
4. Validation order: date errors first, then filter errors.
5. Singular wording ("1 flight found") is used for a count of one.
6. Docs (`README.md`, `.github/copilot-instructions.md`) are updated alongside the code.

## Required Changes to architecture.md

All applied (see below); nothing outstanding before Stage 4.

## Architecture Updates Applied

1. **§10 UI — client-side input guard** (F-01): added `readFilters()` regex guard and `#filter-error` element; new id added to the id list.
2. **§10 UI — `resetFilters()`** (F-02): now clears state, DOM inputs and the error message.
3. **New §10a Test Plan** (F-03): test cases T1–T12 mapped to seed data.
4. **§10 HTML** (F-04, F-05): removed `aria-live` from `#results-count`; clarified the empty-state button is class-based.
5. **Risk mapping**: added R6 (browser number-input quirks).

## Go / No-Go

**Go** — No High severity issues; all Medium findings resolved in `architecture.md`. The design is backward compatible, additive, and consistent with the project's data-layer boundary and conventions.
