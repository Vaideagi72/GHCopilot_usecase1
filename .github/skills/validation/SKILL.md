---
name: validation-hooks
description: >
  Reusable validation checks for SDLC pipeline quality gates.
  Provides test coverage verification and test pass rate validation.
  Use at key checkpoints to enforce quality standards before proceeding to next stage.
applyTo: "**/*.md"
---

# Validation Hooks for SDLC Pipeline

This skill provides reusable validation logic for quality gates throughout the Agentic SDLC pipeline. Each validation hook includes criteria, verification steps, decision gates, and failure output templates.

---

## Test Coverage Validation

**When to use:** After Stage 5 (Implementation) completes, before proceeding to Stage 6 (Code Review)

**Purpose:** Verify that all test tasks from the implementation plan were actually implemented with test files that run.

### Inputs Required

- `docs/agentic-sdlc/artifacts/impl-plan.md` — to identify test tasks
- File system access — to verify test files exist
- `npm test` command — to confirm tests run (or `node --test backend/server.test.js` if PowerShell blocks npm)

### Validation Steps

#### Step 1: Identify Test Tasks from impl-plan.md

Read `impl-plan.md` and extract all tasks with "test" in the description.

**Example test task patterns:**
- `TASK-03: Write API tests for the maxPrice filter (backend/server.test.js)`
- `TASK-05: Add validation tests for departWindow (backend/server.test.js)`
- `TASK-08: Store unit tests for seat accounting (backend/store.test.js)`

Count total test tasks: `[N]`

#### Step 2: Map Test Tasks to Expected Files

For each test task, determine the expected test file:

| Test Task | Expected File | File Type |
|-----------|---------------|-----------|
| API tests for flights/bookings routes | `backend/server.test.js` | API test |
| Store unit tests (if planned) | `backend/store.test.js` | Unit test |

**File naming rules:**
- Test files end in `.test.js` and sit next to the code they test, inside `backend/`
- The frontend has no automated tests; UI tasks are covered by the manual checklist in Stage 7
- A new test file must be included in the `test` script in `package.json`, otherwise `npm test` will not run it

#### Step 3: Verify Test Files Exist

For each expected test file, use `file_search` or `list_dir` to confirm it exists in the workspace. For tasks that extend an existing file, confirm the new test cases are present (search for their names).

**Verification table:**

| Test Task ID | Expected File | Status |
|--------------|---------------|--------|
| TASK-03 | backend/server.test.js | ✅ Exists / ❌ Missing |
| TASK-08 | backend/store.test.js | ✅ Exists / ❌ Missing |

#### Step 4: Verify Tests Execute

Run `npm test` and capture output.

**Verify:**
- ✅ Command completes without crashing (exit code can be 0 or 1)
- ✅ Output ends with a summary showing `tests N` where N > 0
- ✅ At least 1 test executed

**Note:** Tests can be passing OR failing — this validation only confirms tests EXIST and RUN. Pass rate validation is separate (see next section).

#### Step 5: Decision Gate

**✅ PASS — Proceed to next stage if:**
- All test files from impl-plan.md exist in filesystem
- `npm test` runs without crashing (doesn't matter if tests pass or fail yet)
- Test count > 0 (at least some tests executed)

**❌ FAIL — DO NOT PROCEED if:**
- Any test file from impl-plan.md is missing
- `npm test` reports no tests or cannot find the test file
- Test count = 0 (no tests executed)
- `npm test` exits with an error unrelated to test failures (e.g., syntax error in a source file)

### Output Template on FAIL

Append this to `implementation-log.md`:

```markdown
---

## ❌ VALIDATION FAILED — Test Coverage Incomplete

**Validation Hook:** Test Coverage Check (from @validation-hooks skill)

**Test Tasks from Implementation Plan:** [N] tasks

**Missing Test Files:**
- [ ] backend/server.test.js (TASK-03: API tests for new behaviour)
- [ ] backend/store.test.js (TASK-08: Store unit tests)

**Test Execution Status:**
- Command: `npm test`
- Result: [Exit code / Error message]
- Tests found: [0]
- Tests executed: [0]

**BLOCKER:** Cannot proceed to Stage 6 (Code Review) until all test tasks are implemented.

**Required Actions:**
1. Create missing test files listed above
2. Implement test cases as specified in impl-plan.md
3. Run `npm test` to verify tests execute
4. Re-run this validation hook
5. Once PASS, proceed to Stage 6

**Return to:** Stage 5 (Implementation Agent) to complete test tasks
```

### Success Criteria Summary

| Criterion | Required Value |
|-----------|----------------|
| Test files exist | 100% of test tasks have files |
| npm test runs | Completes without crash |
| Test count | > 0 |
| Ready for next stage | ✅ YES |

---

## Test Pass Rate Validation

**When to use:** After Stage 7 (Verification) completes, before proceeding to Stage 8 (PR Creation)

**Purpose:** Verify that all automated tests pass before creating a pull request.

### Inputs Required

- `docs/agentic-sdlc/artifacts/verification-report.md` — Section 3 (Unit Tests)
- `docs/agentic-sdlc/artifacts/review-findings.md` — to check for documented exceptions
- `npm test` output — test execution results

### Validation Steps

#### Step 1: Extract Test Results from Verification Report

Read Section 3 (Unit Tests) from `verification-report.md` and extract:

- **Total tests executed:** `[N]`
- **Tests passed:** `[M]`
- **Tests failed:** `[N - M]`
- **Pass rate:** `[M/N * 100]%`

#### Step 2: Check for Documented Exceptions

Read `review-findings.md` and search for any findings about test failures.

**Look for:**
- Severity: Low or Medium
- Area: Test Coverage or specific test names
- Status: "Accepted" or "Deferred to follow-up"

**Example acceptable exception:**
> **Medium — Flaky Integration Test**  
> Test: `backend/server.test.js > validation and overbooking are rejected`  
> Issue: Intermittent failure due to port or timing issues on the CI machine  
> Status: **Accepted** — will address in KT-15 (test stabilization story)

If exceptions exist, they must be explicitly documented as "Accepted" in review findings.

#### Step 3: Identify Test Failure Categories

If tests are failing, categorize by severity:

**Critical Failures (Always Block):**
- Booking creation/cancellation or seat-availability tests failing
- Validation tests (400/404/409) failing
- API contract violations (changed paths, verbs, status codes or response shapes)
- Core business logic failures (pricing, search results)

**Non-Critical Failures (May Accept with Documentation):**
- Flaky tests with known timing or port issues
- Edge case tests for rare scenarios
- Tests for cosmetic behaviour unrelated to the story

#### Step 4: Decision Gate

**✅ PASS — Proceed to next stage if:**
- Pass rate = 100% (all tests passing)
- OR pass rate < 100% BUT all failures meet BOTH criteria:
  - Non-critical category (not core functionality)
  - Documented as "Accepted" in review-findings.md with clear rationale

**❌ FAIL — DO NOT PROCEED if:**
- Pass rate < 100% AND any failures are undocumented
- ANY critical test failures (bookings, seat availability, validation, API contracts)
- Failures indicate functional regressions
- Pass rate < 80% (too many failures to accept)

### Output Template on FAIL

Append this to `verification-report.md`:

```markdown
---

## ❌ VALIDATION FAILED — Test Pass Rate Below Threshold

**Validation Hook:** Test Pass Rate Check (from @validation-hooks skill)

**Test Execution Summary:**
- Total: [N] tests
- Passed: [M] tests ✅
- Failed: [N-M] tests ❌
- Pass Rate: [M/N * 100]% (Required: 100%)

**Failing Tests:**

### 1. [Test Suite Name] > [Test Case Name]
- **File:** `[file path]`
- **Error:** `[error message from npm test output]`
- **Category:** Critical / Non-Critical
- **Impact:** [Describe functional impact - e.g., "Cancelled bookings do not free seats"]
- **Documented in review-findings.md:** ❌ No / ✅ Yes (Finding #X)

### 2. [Test Suite Name] > [Test Case Name]
- **File:** `[file path]`
- **Error:** `[error message]`
- **Category:** Critical / Non-Critical
- **Impact:** [Functional impact]
- **Documented in review-findings.md:** ❌ No / ✅ Yes (Finding #X)

**Critical Failures Detected:** [Number] (BLOCKER)
**Non-Critical Failures Documented:** [Number] / [Total Non-Critical]

**BLOCKER:** Cannot proceed to Stage 8 (PR Creation) until:
- All critical test failures are fixed
- All non-critical failures are documented as accepted in review-findings.md

**Required Actions:**
1. Fix all critical test failures (see list above)
2. For non-critical failures:
   - Option A: Fix the test or code
   - Option B: Document as "Accepted" in review-findings.md with rationale
3. Re-run `npm test` to verify fixes
4. Update verification-report.md with new test results
5. Re-run this validation hook
6. Once PASS, proceed to Stage 8

**Return to:** Stage 5 (Implementation Agent) to fix failing tests
```

### Output Template on PASS with Exceptions

If pass rate < 100% but all failures are accepted, update Section 6 (Summary) in `verification-report.md`:

```markdown
**Unit Tests:** ✅ [M]/[N] passed ([N-M] failures documented as accepted in review-findings.md)

**Accepted Test Failures:**
- backend/server.test.js > maxPrice with a decimal value (Finding #3, Low severity, deferred to KT-XX)

**Final verdict:** ✅ All verifications passed (test failures documented and accepted) — ready for PR
```

### Success Criteria Summary

| Criterion | Required Value |
|-----------|----------------|
| Pass rate | 100% OR < 100% with documented exceptions |
| Critical failures | 0 |
| Undocumented failures | 0 |
| Pass rate minimum | ≥ 80% (even with exceptions) |
| Ready for next stage | ✅ YES |

---

## General Validation Principles

### When to Apply Validations

1. **After implementation** — Use Test Coverage Validation
2. **After verification** — Use Test Pass Rate Validation
3. **As quality gates** — Block progression if validation fails
4. **Before PR** — Ensure all validations passed throughout pipeline

### How to Use This Skill

**For Agents:**
1. Read this skill file at the validation checkpoint
2. Apply the relevant validation section
3. Follow the validation steps exactly
4. Use the provided output templates on FAIL
5. Do not proceed to next stage if validation fails

**For Manual Review:**
- Use the verification tables to audit pipeline runs
- Confirm all validation checkpoints were executed
- Verify FAIL outputs were properly documented
- Ensure blockers were resolved before proceeding

### Customization Guidance

**To adjust validation strictness:**
- Test Coverage: Change "Test count > 0" to minimum test count per file type
- Pass Rate: Change 100% requirement to 95% or 90% based on project needs
- Add validation for test coverage percentage thresholds

**To add new validations:**
- Follow the same structure: Inputs, Steps, Decision Gate, Output Template
- Keep validations focused on single quality criteria
- Provide clear PASS/FAIL criteria
- Include actionable failure messages

---

## Validation Checklist for Agents

Use this checklist when applying validation hooks:

- [ ] Read the relevant validation section from this skill
- [ ] Gather all required inputs (artifacts, file system, command outputs)
- [ ] Execute all validation steps in order
- [ ] Record results in verification table format
- [ ] Apply decision gate criteria
- [ ] If PASS: Document validation success, proceed to next stage
- [ ] If FAIL: Use output template, append to artifact, DO NOT PROCEED
- [ ] If FAIL: Clearly state which stage to return to
