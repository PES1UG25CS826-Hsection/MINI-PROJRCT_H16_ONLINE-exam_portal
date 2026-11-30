# Code Coverage Report (Line Coverage)

**Run date:** 30 November 2026
**Tool:** JaCoCo, through `mvn -B clean verify` in `backend/`
**Classes analysed:** 44 (no classes excluded)

## Results

| Test set | Lines covered | Total lines | Line coverage |
|---|---:|---:|---:|
| All 80 tests (70 unit + 10 PostgreSQL integration) | 904 | 1,070 | **84.49 %** |
| 70 unit tests only (integration tests skipped) | 391 | 1,070 | **36.54 %** |

## What this means for NFR-08

NFR-08 asks for "automated unit-test coverage of at least 70 %".

- With the full automated suite, coverage is **84.49 %**, well above 70 %. CI enforces this with `-Dcoverage.enforce=true`.
- The unit tests alone reach **36.54 %**. Most of the business logic (`PortalService`, `AdminController`, parts of `ExamController`) runs SQL directly through `JdbcTemplate`, so it is exercised by the PostgreSQL integration tests rather than by mocked unit tests.

We report both numbers so the result is not overstated. NFR-08 is marked **Partial** in [`SRS_COMPLIANCE.md`](../1-requirements/SRS_COMPLIANCE.md) until either more mocked unit tests are added or the faculty accepts integration-test coverage.

## How to reproduce

```bash
cd backend
mvn -B clean verify -Dcoverage.enforce=true        # needs Docker or TEST_DATABASE_URL
```

Open `backend/target/site/jacoco/index.html` for the per-class report.

> Always use `clean`. JaCoCo adds to its old data file, so a run without `clean` can show coverage from an earlier run.

Branch coverage is in [`BRANCH_COVERAGE_REPORT.md`](BRANCH_COVERAGE_REPORT.md).
