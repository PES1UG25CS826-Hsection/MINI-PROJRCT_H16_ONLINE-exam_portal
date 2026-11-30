# Changes — 29 Nov 2026

This release fixes the defects found when the project was built and run end to end, and replaces the web client.

## Bugs fixed (backend)

| Problem | Effect | Fix |
|---|---|---|
| `PortalService` cast `java.sql.Timestamp` to `OffsetDateTime` | Every student request (`/api/student/exams`, starting an exam, timer expiry) failed with HTTP 500 | Added `Times` helper that converts any JDBC timestamp type safely |
| Answers saved as `"B"` but answer keys stored as `["B"]` | Correct single-choice and true/false answers scored zero | `AnswerGrader` normalises strings and arrays to a case-insensitive set before comparing |
| `server.error.include-message` was off | The UI showed "request failed" instead of the reason | `ApiExceptionHandler` returns `{status, message}` for every error, including validation errors |
| Anonymous requests got 403 | The UI could not tell an expired session from a permission error | Security now returns 401 (session expired) and 403 (no permission) with JSON bodies |
| Registration returned no token | New students were stuck in a broken session | Registration signs the student in and returns a session |
| Submitting after the deadline threw an error | Late submissions failed instead of being graded | Past-deadline submissions are graded as `TIMED_OUT` using the saved answers |
| Question/option shuffle flags ignored on the live exam route | Settings had no effect | Shuffling is applied per attempt with a stable seed |
| Two CSV/report routes overlapped (`{id}` and `{id}.csv`) | Ambiguous routing | CSV moved to `/api/reports/exams/{id}/results.csv` |
| Login rate limit could be bypassed with a fake `X-Forwarded-For` header (introduced by the 29 Nov fix that trusted forwarded headers) | A client could avoid the SR-06 limit of 5 sign-ins per minute per IP | nginx now overwrites `X-Forwarded-For` with the real client address; the API port is not published in Docker Compose |
| Audit insert cast the client address to `inet` | Unusual proxy addresses could break sign-in | Audit falls back to logging without the address |
| Docker Compose required a `.env`, passed empty demo emails | `docker compose up` failed; demo accounts never appeared | Working defaults, API health check, web waits for a healthy API |

## New backend features

- Exam detail, edit and delete (drafts) endpoints; exam list includes readiness and statistics.
- Readable publish errors (e.g. "Question marks add up to 3 but the exam total is 4").
- Question bank shows where each question is used and whether it is locked.
- Groups: delete, bulk add by email, student directory.
- Reports: score distribution, per-question accuracy, per-student rows.
- Admin: overview statistics, activity log, change role, deactivate/reactivate, reset password.
- Change-password endpoint for every user.
- Demo data seeder (runs once) so every dashboard has realistic content.

## Web client

Rebuilt as a structured React app (`src/lib`, `src/components`, `src/pages/{student,teacher,admin}`) with a new "answer sheet" visual design. Highlights: exam briefing, distraction-free exam screen with offline-safe autosave and auto-submit, result review, exam builder with publish checklist, question editor with click-to-mark correct answers, reports, user management, profile, responsive layout and WCAG 2 AA colour contrast.

## Tests

- Mock-based tests that depended on old SQL text for the student engine were replaced by `ExamWorkflowPostgresTest`, which runs the real workflow against a migrated PostgreSQL schema (create → questions → group → publish → start → autosave → resume → submit → grade → report, plus randomisation, expiry, negative marking, permissions and seeding).
- `PostgresTestDatabase` uses `TEST_DATABASE_URL` if set, otherwise Testcontainers, otherwise skips.
- Existing unit tests updated to the new messages and behaviour. 80 tests, 0 failures.
- Playwright suite rewritten to run against the live API, including axe accessibility scans.

## Documentation and project structure (30 November 2026)

**Cleaner project root.** It now holds only `backend/`, `frontend/`, `ops/`, `docs/`, `docker-compose.yml`, `.env.example` and `README.md`.

- Removed the empty placeholder files `Copilot code ss`, `Deployment steps`, `Project ss in github and Jira`, `Vibe coding` and `Video clips`, and the leftover `GITHUB_PUSH_TEST.txt`. Each placeholder now has a real folder in `docs/`.
- Moved `SRS.pdf`, `Architecture_Design.pdf` and `Test_Plan.pdf` into `docs/`.

**`docs/` reorganised into numbered folders.** The folders are `1-requirements`, `2-design`, `3-testing`, `4-project-management`, `5-deployment`, `6-demo` and `7-ai-assistance`, with an index in [`docs/README.md`](README.md).

**12 diagrams of the final system** are in `docs/2-design/diagrams/current/`, each as PNG and SVG with its PlantUML source:

- use case
- component
- deployment
- class
- ER
- 2 sequence diagrams
- 2 activity diagrams
- 2 state diagrams
- an end-to-end system workflow diagram

The 4 diagrams inside the PDFs are saved separately in `original-from-documents/`, with notes on where they differ from the build.

**New documents:**

- `SRS_COMPLIANCE.md`, with the status of all 41 requirements.
- `DEPLOYMENT_GUIDE.md`.
- Jira Sprint 1 and Sprint 2 folders with screenshot checklists.
- GitHub evidence and AI-assistance folders.
- The Sprint 2 demo video, brought over from the `docs/task-04-final-demo` branch.

**Out-of-date reports rewritten with fresh results from 30 November:**

- The test plan was run: 15 pass, 6 partial, 1 fail, 1 not run.
- 80 / 80 backend tests pass, with coverage now reported both with and without the integration tests.
- 5 / 5 browser tests pass.
- A real encrypted backup and restore was carried out.

The previous system-validation report said "blocked".

**Test runner added** as `ops/testing/system-testplan.py`, so the 23 test cases can be repeated.

**Three old unit-test classes are not in this build** (12 tests): `AttemptRandomizationTest`, `ExamStudentEligibilityTest` and `PortalServiceTest` from `main`. They were removed during the 29 November rebuild, and this note records that.

- The first two call `ExamController` methods that no longer exist, because exam-taking moved to `PortalService`.
- `PortalServiceTest` compiles, but 5 of its 8 tests fail. They expect the old answer format, where a single answer was stored as `A`. The fix that stopped correct answers being marked wrong stores it as `["A"]`.

Their behaviour is covered today by `ExamWorkflowPostgresTest` (randomisation, group eligibility, submit, auto-submit, grading) and by system test cases TC-08, TC-09, TC-13, TC-18 and TC-21. The exact 10-second grace boundary is not tested. Updating these tests for the new code is the quickest way to raise unit-test-only coverage (NFR-08).

## Diagrams

- New diagrams folder (now `docs/2-design/diagrams/`): 11 diagrams drawn from the current code (use case, component, deployment, class, ER, two sequence, two activity, two state), each as its own PNG and SVG, with PlantUML sources.
- The four diagrams inside SRS.pdf and Architecture_Design.pdf are also saved as separate files in `docs/2-design/diagrams/original-from-documents/`, with notes on where they differ from the built system.
