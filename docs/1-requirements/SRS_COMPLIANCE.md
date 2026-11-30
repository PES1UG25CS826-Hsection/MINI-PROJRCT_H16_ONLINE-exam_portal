# SRS Compliance Matrix

**Project:** Online Exam Portal (Team H16)
**Checked against:** [`SRS.pdf`](SRS.pdf) v1.0 and the final code in this repository
**Date checked:** 30 November 2026
**Evidence:** the system test run in [`../3-testing/UPDATED_TEST_CASES.md`](../3-testing/UPDATED_TEST_CASES.md), the automated tests in [`../3-testing/UNIT_TEST_REPORT.md`](../3-testing/UNIT_TEST_REPORT.md), and code inspection.

## Summary

| Group | Total | Met | Partial | Not met | Not measured |
|---|---:|---:|---:|---:|---:|
| Functional requirements (FR) | 21 | 18 | 2 | 1 | 0 |
| Security requirements (SR) | 10 | 7 | 1 | 1 | 1 |
| Non-functional requirements (NFR) | 10 | 3 | 4 | 0 | 3 |

**Status meanings**

- **Met:** built and checked by a test.
- **Partial:** built, but part of the requirement is missing or not proven.
- **Not met:** not built.
- **Not measured:** may work, but the measurement the SRS asks for was never taken.

---

## Functional requirements

| ID | Requirement (short) | Status | How it is met / what is missing | Test |
|---|---|---|---|---|
| FR-01 | Student registration with password policy | Met | Name, unique email, policy of 8+ characters with an upper-case letter, a digit and a symbol. Duplicates get 409, weak passwords get 400. | TC-01 |
| FR-02 | Login and redirect to role dashboard within 3 s | Met | All three roles land on their own dashboard. The slowest login measured was 394 ms. | TC-02 |
| FR-03 | Lock account for 15 min after 5 failures | Met | The 5th wrong password returns 423 and locks the account for 15 minutes, even if the right password is then entered. | TC-03 |
| FR-04 | Password reset by single-use email link | **Not met** | No email service or reset link. As a stop-gap, an administrator can set a new password from the Users page. | TC-04 |
| FR-05 | Admin creates, edits, deactivates and deletes users; assigns one role | Partial | Create, change role, deactivate/reactivate and reset password all work. **Delete user** and **edit name/email** are not built. | TC-17 |
| FR-06 | Teacher creates exam (title, subject, 5–240 min, window, total and pass marks) | Met | The duration limits are enforced on the server (4 and 241 are rejected) and in the form. | TC-05 |
| FR-07 | Question bank: MCQ (2–6 options), multi-select, true/false | Met | Add, edit and delete work. Option count and the correct answer are validated. | TC-06 |
| FR-08 | Select bank questions; negative marking 0–100 % | Met | Questions are linked from the bank, and negative marking is applied during grading. | TC-05, TC-09 |
| FR-09 | Publish or unpublish; assign to groups; only published exams visible | Met | Only students in assigned groups see the exam, and only after it is published. | TC-18 |
| FR-10 | Student list grouped as Upcoming, Available, Completed | Met | The student dashboard has these three groups. | TC-18 |
| FR-11 | Start only inside the window and under the attempt limit | Met | Starting before the window, after it, or over the limit returns 409. | TC-07 |
| FR-12 | Countdown timer; auto-submit on expiry | Met | The timer shown is based on the server deadline. A scheduler auto-submits within 5 s, marked TIMED_OUT. | TC-08 |
| FR-13 | Autosave at least every 30 s | Met | Each answer is saved the moment it changes. Failed saves are queued in the browser and retried every 5 s. | TC-15 |
| FR-14 | Navigate, change answers, mark for review | Met | Question palette, answer changes and review flags all work, and flags are kept after reload. | TC-21 |
| FR-15 | Manual submit with confirmation; no edits after | Met | A review dialog asks for confirmation. Saving an answer after submit returns 409. | TC-09 |
| FR-16 | Automatic evaluation with marks and negative marking | Met | 6 correct, 2 wrong and 2 unanswered at 25 % negative gives 5.5 / 10, as expected. | TC-09 |
| FR-17 | Score, % and pass/fail within 5 s; answer review only if enabled | Met | The result is ready in under 40 ms. Answer review follows the teacher's setting. | TC-09 |
| FR-18 | Teacher report (average, high, low, pass %) and CSV export | Met | The report figures match a manual calculation, and the CSV downloads. | TC-20 |
| FR-19 | Admin summary of users, exams, attempts | Met | The totals match the database. | TC-20 |
| FR-20 | Randomise questions and options per student | Met | Two students get different orders, and grading still maps answers correctly. | TC-21 |
| FR-21 | Audit log with user, action, time and IP for login, logout, start, submit and user changes | Partial | Every listed action is logged with user and time. **IP is stored only for login, logout and registration.** It is missing for exam start, exam submit and user-management entries. Timer auto-submits are not logged. | TC-19 |

## Security requirements

| ID | Requirement (short) | Status | How it is met / what is missing | Test |
|---|---|---|---|---|
| SR-01 | BCrypt cost ≥ 12, no plaintext | Met | Hashes start with `$2a$12$`, and passwords are never logged. | TC-16 |
| SR-02 | HTTPS with TLS 1.2+, HTTP redirects to HTTPS | **Not met** | The Docker setup serves plain HTTP on port 3000. HTTPS needs a real domain and certificate on the deployment server. | TC-16 |
| SR-03 | Role check on every API call; 403 when not allowed | Met | A student calling a teacher or admin API gets 403, and another student's attempt gives 404 with no data. A malformed request gets 400 before the role check, and still returns no data. | TC-12 |
| SR-04 | Token expires after 30 min idle and on logout | Met | The idle timeout is 30 minutes and slides with each request; logout removes the session. Deviation: the token is an HMAC-signed opaque token kept in Redis, not a JWT. This meets the same goal and can be revoked at once. | TC-22 |
| SR-05 | Server-side validation; parameterised queries | Met | Bean Validation on all inputs, and every query is parameterised through JdbcTemplate. A SQL-injection login fails, and script text is stored and shown as plain text. | TC-11 |
| SR-06 | 5 logins per minute per IP; HTTP 429 | Met | The 6th request in a minute gets 429. nginx passes the real client IP, so the limit cannot be bypassed with a fake `X-Forwarded-For` header. | TC-03 |
| SR-07 | No correct answers sent before submit | Met | The attempt payload has no answer-key fields. | TC-13 |
| SR-08 | Audit log append-only, kept ≥ 1 year, admins only | Partial | Only admins can read it, the API has no edit or delete, and nothing purges it. However, the database table itself does not block UPDATE or DELETE. | TC-19 |
| SR-09 | Server clock is the timer; answers after end + 10 s rejected | Met | An answer sent 15 s after the end gets 409. | TC-08 |
| SR-10 | OWASP Top 10 scan with no open High/Critical findings | Not measured | No OWASP ZAP or Dependency-Check scan was run. | TC-23 |

## Non-functional requirements

| ID | Requirement (short) | Status | Evidence / what is missing | Test |
|---|---|---|---|---|
| NFR-01 | 95 % of requests within 2 s at 500 users | Not measured | A k6 load script is in `ops/performance/`, but it was never run against a staging server. | TC-10 |
| NFR-02 | Result for 100 questions within 5 s | Met | A 100-question exam was graded and stored in 15–37 ms. | TC-10 |
| NFR-03 | 99.5 % monthly availability | Not measured | There is no deployed server and no month of monitoring data. A deviation request is written in [`NFR-03_DEVIATION.md`](NFR-03_DEVIATION.md). | — |
| NFR-04 | 1,000 concurrent attempts by adding instances | Partial | The API is stateless (sessions are in Redis), so more instances can be added, and Kubernetes manifests are in `ops/kubernetes/`. A 1,000-user load test was not run. | TC-10 |
| NFR-05 | 90 % of first-time students start an exam within 3 min | Not measured | Only a clearly labelled **simulated** study exists. A real 5-student session is still needed. | TC-14 |
| NFR-06 | Latest two Chrome, Firefox, Edge, Safari; usable from 360 px | Partial | Automated tests pass in Chrome (and earlier in Edge 157). The 360 px layout has no horizontal scroll. Firefox and Safari were not tested. | TC-14 |
| NFR-07 | Resume after a 5-min network drop with no lost answers | Met | Saved answers and remaining time come back after reload, and offline answers are queued and sent on reconnect. | TC-15 |
| NFR-08 | ≥ 70 % unit-test coverage; layered structure | Partial | All 80 automated tests give **84.49 %** line coverage, but unit tests alone give **36.54 %**. The 70 % gate in CI counts the PostgreSQL integration tests too. The code is layered (controller → service → JdbcTemplate). | [Coverage](../3-testing/CODE_COVERAGE_REPORT.md) |
| NFR-09 | Backup every 24 h; restore within 4 h | Met | The encrypted backup and restore scripts were run for real: backup 0.15 s, restore check 0.46 s, all 12 tables back. Copying backups off the server is not set up. | [NFR-09 report](../3-testing/nfr-evidence/NFR09_BACKUP_RESTORE_REPORT.md) |
| NFR-10 | WCAG 2.1 AA on student pages | Partial | axe scans found 0 serious or critical issues on sign-in, the student dashboard and the exam editor. A manual keyboard, contrast and screen-reader audit was not done. | TC-14 |

---

## Where the build differs from the Architecture document

These are design differences, not missing features. They are also recorded in [`DEVIATIONS.md`](DEVIATIONS.md).

| Architecture document says | Built system | Reason |
|---|---|---|
| REST paths under `/api/v1/...` | Paths under `/api/...` | Kept the paths the team's frontend already used. |
| JWT access tokens | HMAC-signed opaque token, session in Redis | Can be revoked instantly on logout (SR-04). |
| JPA / Hibernate entities | Spring `JdbcTemplate` with plain SQL | Simpler, and every query is visibly parameterised (SR-05). |
| TypeScript frontend | JavaScript (React 19 + Vite) | Team familiarity and time. |
| Email/SMTP service and separate API gateway | Neither; nginx is the only proxy | Password reset by email was not built (FR-04). |
| Error body with `code` and `correlationId`; paginated lists; `Retry-After` on 429 | Error body has `status`, `message`, `timestamp`; lists not paginated; no `Retry-After` header | Not built for this release. |
| Question categories | Questions have no category field | Not built for this release. |
