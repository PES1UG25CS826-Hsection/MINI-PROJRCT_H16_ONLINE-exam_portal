# Test Cases and Results

**Test plan:** [`Test_Plan.pdf`](Test_Plan.pdf) (OEP-TP-001), test cases TC-01 to TC-23
**Run date:** 30 November 2026
**Build:** final code in this repository (Spring Boot API + PostgreSQL + Redis, run locally)
**How it was run:** every case was run against the live API by [`ops/testing/system-testplan.py`](../../ops/testing/system-testplan.py), which sends real HTTP requests and then checks the database. TC-14 used the Playwright browser tests. The raw output of this run is in [`system-test-results-2026-11-30.json`](system-test-results-2026-11-30.json).

## Result summary

| Result | Count | Test cases |
|---|---:|---|
| Pass | 15 | TC-01, 02, 03, 05, 06, 07, 08, 09, 12, 13, 15, 18, 20, 21, 22 |
| Partial | 6 | TC-10, 11, 14, 16, 17, 19 |
| Fail | 1 | TC-04 |
| Not run | 1 | TC-23 |

A **partial** result means the part that could be tested here passed, but part of the expected result is missing or needs equipment we don't have (a staging server, other browsers, real users, a security scanner).

## Results by test case

| TC | Requirement(s) | What was checked | Actual result | Verdict |
|---|---|---|---|---|
| TC-01 | FR-01 | Register a new student; duplicate email; weak password | Register 201; duplicate 409 "An account with this email already exists."; weak password 400; login afterwards 200 | Pass |
| TC-02 | FR-02 | Login as each role; wrong password | Student, Teacher and Admin each reach their dashboard; slowest login 394 ms (limit 3 s); wrong password 401 | Pass |
| TC-03 | FR-03, SR-06 | 5 wrong passwords; then the right one; 6 logins from one IP in a minute | 4 × 401 then 423 (locked); correct password still 423; 6th request from the same IP 429 | Pass |
| TC-04 | FR-04 | Forgot-password link by email | No reset endpoint and no email service (request returns 401) | **Fail** |
| TC-05 | FR-06, FR-08 | Create exam; duration limits; negative marking | Durations 4 / 5 / 240 / 241 min → 400 / 200 / 200 / 400; saved as DRAFT with 10 questions and 25 % negative marking | Pass |
| TC-06 | FR-07 | Add, edit and delete MCQ and True/False questions; MCQ with no correct option | Add MCQ 200, add T/F 200, edit marks 200, delete 200; MCQ without a correct option 400 | Pass |
| TC-07 | FR-11 | Start before the window, inside it, a 2nd time, after it | Before 409 "This exam has not started yet."; inside 200; 2nd attempt 409 "You have used all of your attempts"; after end 409 "This exam has ended." | Pass |
| TC-08 | FR-12, SR-09 | Timer auto-submit; answer sent after the end | Answer 15 s after the end 409; attempt auto-submitted as TIMED_OUT with its 3 saved answers kept | Pass |
| TC-09 | FR-08, FR-15, FR-16, FR-17 | 6 correct, 2 wrong, 2 blank with 25 % negative; edit after submit | Score 5.5 / 10 = 55 %, passed (expected 6 − 2 × 0.25 = 5.5); result in under 40 ms; edit after submit 409 | Pass |
| TC-10 | NFR-01, NFR-02, NFR-04 | Grade a 100-question exam; 500 and 1,000 user load | 100 questions graded and stored in 15–37 ms (limit 5 s). Load test **not run** (no staging server) | Partial |
| TC-11 | SR-05 | SQL injection on login; script tag in a question | `' OR '1'='1` login rejected (400); `<script>` saved as plain text and shown escaped. OWASP ZAP scan not run | Partial |
| TC-12 | SR-03 | Student calls teacher and admin APIs; reads another student's attempt | Student creating an exam (valid request) 403; reading the admin user list 403; another student's attempt 404 with no data. A malformed request gets 400 before the role check, still with no data | Pass |
| TC-13 | SR-07 | Look for answer keys in the attempt payload | The 886-byte start-attempt payload has no correct-answer fields | Pass |
| TC-14 | NFR-05, NFR-06, NFR-10 | Usability with 5 students; browser matrix; accessibility | Playwright: 5 / 5 browser tests pass in Chrome 153; no horizontal scroll at 360 px; axe found 0 serious or critical issues on 3 pages. Firefox, Safari and the real 5-student session **not done** | Partial |
| TC-15 | FR-13, NFR-07 | Autosave; reload and recover mid-attempt | Each answer saved as soon as it changes; after reload all 5 / 5 answers and the remaining time come back; offline answers are queued and sent on reconnect | Pass |
| TC-16 | SR-01, SR-02 | Password storage; HTTPS | Stored as BCrypt cost 12 (`$2a$12$…`), no plaintext. HTTPS **not configured** in the Docker setup | Partial |
| TC-17 | FR-05 | Admin creates, edits role, deactivates, deletes a user | Create 200; change role 200; deactivate 200; deactivated user cannot log in (403). Delete **not available** (405) | Partial |
| TC-18 | FR-09, FR-10 | Publish and group visibility | Group A cannot see the exam before publishing and can after; Group B never sees it | Pass |
| TC-19 | FR-21, SR-08 | Audit log contents and protection | Login, logout, start, submit, user create and user update are all logged; teachers get 403 on the log; no edit or delete API. **IP missing** for start, submit and user-management entries; database table not write-protected | Partial |
| TC-20 | FR-18, FR-19 | Teacher report and CSV; admin summary | Average / high / low / pass % match a manual calculation; CSV downloads; admin totals match the database | Pass |
| TC-21 | FR-14, FR-20 | Randomisation; navigation and review flag | Two students get different question orders; the review flag and answer are kept after moving between questions | Pass |
| TC-22 | SR-04 | Idle timeout and logout | Session expires after 30 min idle (401 afterwards); token rejected after logout (401) | Pass |
| TC-23 | SR-10 | OWASP Top 10 scan | OWASP ZAP and Dependency-Check **not run** | Not run |

## Automated test suites

| Suite | Result | Report |
|---|---|---|
| Backend JUnit tests (unit + PostgreSQL integration) | 80 run, 80 passed, 0 failed, 0 skipped | [`UNIT_TEST_REPORT.md`](UNIT_TEST_REPORT.md) |
| Line coverage (JaCoCo) | 84.49 % with all tests; 36.54 % with unit tests only | [`CODE_COVERAGE_REPORT.md`](CODE_COVERAGE_REPORT.md) |
| Browser tests (Playwright + axe) | 5 run, 5 passed | [`nfr-evidence/NFR06_BROWSER_COMPATIBILITY.md`](nfr-evidence/NFR06_BROWSER_COMPATIBILITY.md) |
| Backup and restore | Backup created and restored successfully | [`nfr-evidence/NFR09_BACKUP_RESTORE_REPORT.md`](nfr-evidence/NFR09_BACKUP_RESTORE_REPORT.md) |

## How to repeat these tests

```bash
# 1. Start the stack
docker compose up --build

# 2. Backend tests with coverage (Docker must be running for the PostgreSQL tests)
cd backend
mvn -B clean verify -Dcoverage.enforce=true

# 3. Browser tests (API on :8080 with demo accounts on)
cd ../frontend
npm ci
npx playwright install chromium
npm run test:browser
```
