# Faculty Demonstration Guide

A step-by-step live walkthrough of every main requirement, for the final evaluation.

## 1. Start the application

1. Start **Docker Desktop**.
2. In the project folder run:

   ```powershell
   docker compose down -v
   docker compose up --build
   ```

3. Open **http://localhost:3000**.

Full set-up help and troubleshooting: [`../5-deployment/DEPLOYMENT_GUIDE.md`](../5-deployment/DEPLOYMENT_GUIDE.md).

**Demo accounts** (also available as one-click buttons on the sign-in page):

| Role | Email | Password |
|---|---|---|
| Student | `student@example.test` | `Student@123456` |
| Teacher | `teacher@example.test` | `Teacher@123456` |
| Admin | `admin@example.test` | `Admin@123456` |

**Sample data loaded on first start:**

- Group *CSE Section H* with 6 students.
- 4 exams:
  - *Data Structures — Unit 1 Quiz* (open)
  - *Computer Networks — Weekly Test* (open, 25 % negative marking, 5 results already submitted)
  - *DBMS — Normalisation Test* (upcoming)
  - *Operating Systems — Mid-term* (draft)
- A question bank.

## 2. Walkthrough (about 10 minutes)

| # | Show | Steps | Requirements shown |
|---|---|---|---|
| 1 | Registration rules | Sign-in page → **Create account**. Try the weak password `abc` (rejected), then a strong one. | FR-01 |
| 2 | Lockout | Sign out. Enter the student email with a wrong password 5 times; the account locks for 15 minutes. | FR-03, SR-06 |
| 3 | Teacher: question bank | Sign in as Teacher → **Question bank**. Add an MCQ with 4 options and pick the correct one. | FR-07 |
| 4 | Teacher: create exam | **Exams → New exam**. Try a duration of 300 min (rejected; the limit is 5–240), then set 10 min, marks and 25 % negative marking. | FR-06, FR-08 |
| 5 | Publish checklist | Add bank questions and assign *CSE Section H*. The checklist turns green; click **Publish**. | FR-09 |
| 6 | Student dashboard | Sign in as Student. Show **Open now / Upcoming / Completed**. The new exam appears under Open now. | FR-10 |
| 7 | Take the exam | Start it. Answer questions, flag one, use the question palette. Turn Wi-Fi off, answer one more, turn it on: "All answers saved". | FR-12–FR-14, NFR-07 |
| 8 | Submit and result | Submit and confirm. The score, percentage, pass/fail and answer review appear at once. | FR-15–FR-17 |
| 9 | Timer auto-submit | *(Optional, needs 5 minutes.)* As Teacher, publish a 5-minute exam; as Student, start it and wait. It submits itself ("Time is up. Your exam was submitted."), and the result page says the saved answers were submitted automatically. | FR-12, SR-09 |
| 10 | Reports | Teacher → **Exams** → *Computer Networks — Weekly Test* → **View report** (chart icon): average, high, low, pass rate, then **Download CSV**. | FR-18 |
| 11 | Admin | Sign in as Admin → **Overview** (totals), **Users** (create user, change role, deactivate, reset password), **Activity log**. | FR-05, FR-19, FR-21 |
| 12 | Security | Sign out: the server deletes the session, so the old token stops working. Mention BCrypt cost 12, the 30-minute idle timeout, and that students never receive answer keys before submitting. | SR-01, SR-04, SR-07 |

## 3. Evidence to show if asked

| Question | Where to point |
|---|---|
| "Which requirements are done?" | [`../1-requirements/SRS_COMPLIANCE.md`](../1-requirements/SRS_COMPLIANCE.md): 18 of 21 FRs met, 2 partial, 1 not built |
| "What is not done, and why?" | [`../1-requirements/DEVIATIONS.md`](../1-requirements/DEVIATIONS.md) |
| "Show the test results." | [`../3-testing/UPDATED_TEST_CASES.md`](../3-testing/UPDATED_TEST_CASES.md): 23 test cases, 15 pass, 6 partial, 1 fail, 1 not run |
| "What is your test coverage?" | [`../3-testing/CODE_COVERAGE_REPORT.md`](../3-testing/CODE_COVERAGE_REPORT.md): 84.49 % with all tests, 36.54 % with unit tests only |
| "Show the design." | [`../2-design/diagrams/`](../2-design/diagrams/README.md): 12 UML and workflow diagrams |
| "Show your sprints." | [`../4-project-management/jira/`](../4-project-management/jira/README.md) |

## 4. Be honest about these limits

- **Password reset by email (FR-04) is not built.** Admins can reset a password from the Users page instead.
- **Admins cannot delete users** or edit a user's name or email (FR-05, partial).
- **The audit log does not store the IP** for exam start, submit and admin actions (FR-21, partial).
- **HTTPS is not set up** in the local Docker demo (SR-02).
- **Load, real-user usability, Firefox/Safari and OWASP scan** results are not available (NFR-01, 04, 05, 06; SR-10).
