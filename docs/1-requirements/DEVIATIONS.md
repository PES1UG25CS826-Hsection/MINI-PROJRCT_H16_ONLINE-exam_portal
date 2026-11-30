# Requirement Deviations and Open Gaps

**Review date:** 30 November 2026
**Full requirement-by-requirement status:** [`SRS_COMPLIANCE.md`](SRS_COMPLIANCE.md)

This page lists only the requirements that are **not fully met**, why, and what would close each gap. Everything not listed here is met and tested.

## 1. Features not built

| Requirement | Gap | Why | What would close it |
|---|---|---|---|
| FR-04 Password reset by email | No "Forgot password" link and no email service. | Needs an SMTP server and a reset-token table. This was out of scope for the time available. | Add a reset-token table, an email sender (a local test inbox such as Mailpit is enough for the demo) and a single-use link that expires after 30 minutes. **Workaround today:** an administrator can set a new password from Admin → Users. |
| FR-05 Delete user; edit name/email | Admins can create users, change roles, deactivate them and reset passwords, but cannot delete a user or change a name or email. | Deleting a user who has attempts or exams would break results and audit history. | Allow delete only for users with no attempts or exams, and add an edit form for name and email. |
| FR-21 IP address in every audit entry | IP is recorded for login, logout and registration only. Timer auto-submits are not logged. | IP was only passed into the authentication audit calls. | Pass the request IP into the exam and admin audit calls, and log `EXAM_AUTO_SUBMIT` from the scheduler. |

## 2. Environment and deployment gaps

| Requirement | Gap | Why | What would close it |
|---|---|---|---|
| SR-02 HTTPS / TLS 1.2+ | The Docker setup serves plain HTTP on port 3000. | HTTPS needs a public domain and a certificate. Neither exists for a local college project. | On a real server, put nginx or a cloud load balancer in front with a Let's Encrypt certificate, and redirect port 80 to 443. |
| SR-08 Append-only audit log | The API cannot edit or delete audit entries, but the database table itself allows UPDATE and DELETE. | Not enforced at the database level. | Add a trigger that rejects UPDATE and DELETE on `audit_log`, or revoke those rights from the application's database user. |
| NFR-03 99.5 % monthly availability | Not measured. | There is no live deployment and no month of monitoring data. | See [`NFR-03_DEVIATION.md`](NFR-03_DEVIATION.md). The monitoring probe in `ops/monitoring/` can record uptime once a server exists. |

## 3. Measurements not taken

| Requirement | What is missing | How to run it |
|---|---|---|
| NFR-01 / NFR-04 Load (500 and 1,000 users) | No load test run. | `ops/performance/exam-load.js` with k6 against a staging server. |
| NFR-05 Usability (5 first-time students) | Only a **simulated** example exists. | Use [`NFR05_REAL_STUDY_TEMPLATE.md`](../3-testing/nfr-evidence/NFR05_REAL_STUDY_TEMPLATE.md) with 5 real students. |
| NFR-06 Browsers | Firefox and Safari not tested. | Run `npm run test:browser` with `PW_CHANNEL` set for each browser, and do a quick manual check on a Mac for Safari. |
| NFR-08 Unit-test coverage | Unit tests alone cover 36.54 % of lines. Unit and integration tests together cover 84.49 %. | Update the team's earlier `PortalServiceTest` (on `main`, see [`CHANGES.md`](../CHANGES.md)) to the new answer format, and add mocked-`JdbcTemplate` unit tests for `AdminController` and `ExamController`. Or ask the faculty to accept integration-test coverage. |
| NFR-10 Full WCAG 2.1 AA audit | Manual keyboard, contrast and screen-reader checks not done. | Walk through every student page with keyboard only and NVDA, and measure contrast with a contrast checker. |
| SR-10 OWASP Top 10 scan | Not run. | Run OWASP ZAP baseline against the app and OWASP Dependency-Check on `backend/`. |

## 4. Design differences from the Architecture document

These were deliberate changes, not missing features.

| Architecture document | Built system | Reason |
|---|---|---|
| `/api/v1/...` paths | `/api/...` paths | Kept the paths the frontend already used. |
| JWT tokens | HMAC-signed opaque token with the session in Redis | Logout revokes the token immediately (SR-04). |
| JPA / Hibernate | Spring `JdbcTemplate` | Simple, explicit, parameterised SQL (SR-05). |
| TypeScript frontend | JavaScript (React 19 + Vite) | Team familiarity and time. |
| SMTP service and API gateway | Neither; nginx is the only proxy | Password reset was not built (FR-04). |
| Error `code` / `correlationId`, pagination, `Retry-After` | Not built | Lower priority for this release. |
