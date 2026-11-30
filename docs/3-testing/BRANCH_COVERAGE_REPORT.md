# Branch Coverage Report

**Run date:** 30 November 2026
**Tool:** JaCoCo, through `mvn -B clean verify` in `backend/`

| Test set | Branches covered | Total branches | Branch coverage |
|---|---:|---:|---:|
| All 80 tests (unit + PostgreSQL integration) | 359 | 577 | **62.22 %** |
| 70 unit tests only | 192 | 577 | **33.28 %** |

A **branch** is one side of an `if`, `switch` or `?:` decision. The SRS sets no branch-coverage target. The 70 % target in NFR-08 is for line coverage, reported in [`CODE_COVERAGE_REPORT.md`](CODE_COVERAGE_REPORT.md).

The uncovered branches are mostly error paths, such as database failures and rare validation combinations in the admin and group controllers.
