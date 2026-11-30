# System Validation Report

**Run date:** 30 November 2026
**Status:** **Executed.** The 23 test-plan cases ran against the running system: 15 pass, 6 partial, 1 fail, 1 not run.
**Detailed results:** [`UPDATED_TEST_CASES.md`](UPDATED_TEST_CASES.md)

> This replaces the 19 November version, which recorded that validation was **blocked** because Docker was not available on that machine.

## Environment

| Part | Version used |
|---|---|
| API | Spring Boot 3.5.16 on Java 17 (`online-exam-api-0.1.0-SNAPSHOT.jar`) |
| Database | PostgreSQL, empty database, schema created by Flyway migrations V1–V3 |
| Cache / sessions | Redis 7 |
| Browser | Chrome for Testing 153 (headless, through Playwright 1.65) |
| Accounts | Demo Admin, Teacher and Student accounts seeded by `DemoAccountSeeder` |

The services ran directly on a Linux machine rather than in Docker Compose. The application code, configuration and database schema are the same ones the Compose stack uses.

## Results by area

| Area | What was validated | Result |
|---|---|---|
| Service startup and migrations | API starts; Flyway creates all 11 tables in an empty database; `/api/health` returns UP | Pass |
| Registration, login, lockout | Registration rules, role dashboards, 15-minute lockout after 5 failures, 5-per-minute IP limit | Pass |
| Password reset | Forgot-password email link | **Fail**: not built (FR-04) |
| Teacher exam authoring | Draft exam, 5–240 min duration, question bank, negative marking, publish rules | Pass |
| Group eligibility | Only assigned groups see a published exam | Pass |
| Student attempt | Exam window, attempt limit, autosave, review flags, server timer, auto-submit, recovery after reload | Pass |
| Grading and results | Negative marking arithmetic, pass/fail, result speed, answer review setting | Pass |
| Reports | Teacher statistics and CSV; admin totals | Pass |
| Administration | Create user, change role, deactivate, reset password | Partial: delete and name/email edit missing |
| Security | BCrypt 12, role checks, no answer keys sent, SQL-injection and XSS inputs, token expiry | Pass. HTTPS and the OWASP scan are not done |
| Audit log | All required actions logged; admins only | Partial: IP missing on some entries |
| Backup and restore | Encrypted backup and verified restore | Pass (see the NFR-09 report) |
| Load and availability | 500 / 1,000 users; monthly uptime | Not run (needs a staging server) |

## Conclusion

The core exam workflow works end to end against the real database: register, publish, take the exam, auto-submit, grade, report. The open items are the ones listed in [`../1-requirements/DEVIATIONS.md`](../1-requirements/DEVIATIONS.md): password reset, user delete, audit IPs, HTTPS, and the measurements that need a staging server or real users.
