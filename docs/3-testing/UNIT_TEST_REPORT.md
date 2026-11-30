# Automated Test Report (Backend)

**Run date:** 30 November 2026
**Command:** `mvn -B clean verify -Dcoverage.enforce=true` in `backend/`, with `TEST_DATABASE_URL` pointing to a PostgreSQL test database
**Framework:** JUnit 5, Mockito, Spring Boot Test

## Summary

| Metric | Result |
|---|---:|
| Test classes | 20 |
| Tests run | 80 |
| Passed | 80 |
| Failed | 0 |
| Errors | 0 |
| Skipped | 0 |
| JaCoCo 70 % line-coverage gate | Passed (84.49 %) |

## Tests by class

| Package | Test class | Tests | Kind | What it checks |
|---|---|---:|---|---|
| admin | `AdminControllerTest` | 3 | Unit | Create user, change role, deactivate |
| admin | `AdminSummaryControllerTest` | 3 | Unit | Portal totals, empty totals |
| auth | `AuthControllerTest` | 7 | Unit | Registration rules, login, lockout, IP rate limit, logout |
| auth | `DemoAccountSeederTest` | 3 | Unit | Demo accounts created once, only when enabled |
| exam | `ExamControllerTest` | 4 | Unit | Exam validation, duration 5–240 |
| exam | `ExamGroupControllerTest` | 4 | Unit | Assigning and removing groups |
| exam | `ExamReportCsvTest` | 2 | Unit | CSV columns and escaping |
| exam | `ExamScoringServiceTest` | 8 | Unit | Marks, negative marking, blanks, multi-select, score never below 0 |
| exam | `GroupControllerTest` | 5 | Unit | Groups and members |
| exam | `QuestionBankControllerTest` | 9 | Unit | Question CRUD, 2–6 options, ownership |
| exam | `QuestionSelectionControllerTest` | 5 | Unit | Linking bank questions to an exam |
| exam | `ReportControllerTest` | 3 | Unit | Average, highest, lowest, pass rate |
| security | `BearerTokenFilterTest` | 2 | Unit | Valid and invalid tokens |
| security | `RoleAuthorizationTest` | 1 | Unit | Role rules on protected endpoints |
| security | `SecurityConfigTest` | 2 | Unit | BCrypt cost 12, JSON 401 / 403 |
| security | `TokenServiceTest` | 4 | Unit | 30-minute idle expiry, refresh, logout, tampering |
| web | `AnswerGraderTest` | 4 | Unit | Grading of saved answers |
| web | `HealthControllerTest` | 1 | Unit | Health endpoint |
| exam | `ExamControllerPostgresTest` | 2 | Integration | Migrations and exam persistence in real PostgreSQL |
| exam | `ExamWorkflowPostgresTest` | 8 | Integration | Full publish → start → answer → submit → result flow in real PostgreSQL |
| | **Total** | **80** | | 70 unit + 10 integration |

## Running the integration tests

The 10 PostgreSQL integration tests need a database. `PostgresTestDatabase` uses, in order:

1. `TEST_DATABASE_URL` (with `TEST_DATABASE_USERNAME` and `TEST_DATABASE_PASSWORD`, default `exam` / `exam`), if it is set;
2. otherwise a throw-away PostgreSQL container through Testcontainers, if Docker is running;
3. otherwise they are **skipped**, and only the 70 unit tests run.

GitHub Actions CI has Docker, so all 80 tests run there.

Raw results are written to `backend/target/surefire-reports/` and are not committed.
