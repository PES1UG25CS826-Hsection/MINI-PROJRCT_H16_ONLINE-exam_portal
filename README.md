# Online Exam Portal

A role-based online examination system: teachers build and publish timed exams, students take them with autosave and instant results, and administrators manage accounts and monitor activity.

**Stack:** React 19 + Vite · Spring Boot 3 (Java 17) · PostgreSQL 15 with Flyway · Redis 7 · Docker Compose

## Team

| Name | SRN |
|---|---|
| Manoj A C | PES1UG25CS826 |
| Manoj Gaonkar | PES1UG25CS827 |
| Ruthik | PES1UG25CS837 |

---

## Quick start (Docker — recommended)

1. Install **Docker Desktop** and start it.
2. From this folder run:

   ```bash
   docker compose up --build
   ```

3. Open **http://localhost:3000** (the first build takes a few minutes).

No `.env` file is needed. To change passwords or ports, copy `.env.example` to `.env` and edit it.
Stop with `docker compose down` (add `-v` to also delete the database).

### Demo accounts

The sign-in page has one-click **Student / Teacher / Admin** buttons. The same accounts can be typed in:

| Role | Email | Password |
|---|---|---|
| Student | `student@example.test` | `Student@123456` |
| Teacher | `teacher@example.test` | `Teacher@123456` |
| Admin | `admin@example.test` | `Admin@123456` |

On first start the portal also loads sample data: a class group (*CSE Section H*) with five more students, four exams (two open, one upcoming, one draft), a question bank, and submitted results so reports have real numbers.
Set `DEMO_ACCOUNTS_ENABLED=false` before deploying anywhere shared.

---

## Run without Docker (development)

**Needs:** JDK 17+, Maven 3.9+, Node.js 22+, PostgreSQL 15+, Redis 7.

```bash
# 1. Database (once)
psql -U postgres -c "CREATE ROLE exam LOGIN PASSWORD 'exam';"
psql -U postgres -c "CREATE DATABASE online_exam OWNER exam;"

# 2. Backend  → http://localhost:8080   (Flyway creates the tables automatically)
cd backend
mvn spring-boot:run

# 3. Frontend → http://localhost:5173   (proxies /api to :8080)
cd frontend
npm ci
npm run dev
```

The backend's defaults (`application.yml`) match the commands above: database `online_exam`, user/password `exam`, Redis on `localhost:6379`. Override with `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `REDIS_HOST`, `REDIS_PORT`.
On Windows, Redis can run as `docker run -p 6379:6379 redis:7-alpine` or via Memurai.

---

## Features

### Student
- Dashboard grouped into **Open now**, **Upcoming** (with countdown) and **Completed** (with score), plus a resume banner for unfinished exams.
- Exam briefing (duration, marks, pass mark, negative marking, attempts) before the timer starts.
- Distraction-free exam screen: server-synchronised timer, answer-sheet navigator, mark for review, clear answer, keyboard shortcuts (A–F to answer, ← → to move, M to flag).
- **Autosave** of every answer; works offline (answers queue on the device and sync on reconnect) and survives page reloads.
- **Automatic submission** when time runs out.
- Result page with score, pass-mark bar, correct/answered counts, time taken, and a per-question answer review when the teacher allows it.
- Results history with averages.

### Teacher
- Overview with published/draft counts, latest submissions and drafts still to finish.
- Exam builder: schedule, duration, total and pass marks, negative marking, attempts, answer review, question/option shuffling.
- Questions: write single-choice, multiple-choice or true/false questions (click a bubble to mark the right answer) or reuse them from the **question bank**.
- **Publish checklist** that shows exactly what is missing (questions, marks matching the total, a student group, a future closing time).
- Student groups: create, add students by email (single or bulk paste), remove, assign to exams.
- Reports: submissions, average, highest/lowest, pass rate, score distribution, per-question accuracy, student table, CSV export.

### Administrator
- Portal overview (users by role, exams, submissions in progress, pass rate) and live activity feed.
- User management: create students/teachers/admins, change roles, deactivate/reactivate, reset passwords.
- Full activity log, plus access to every exam, group, question and result.

### Everyone
- Profile page with password change.
- Sessions expire after 30 minutes idle (12 hours maximum); sign-in throttling and a 15-minute lock after 5 wrong passwords.
- Responsive down to 360 px phones; keyboard accessible; automated axe (WCAG 2 AA) scans find no serious or critical issues on the sign-in, student dashboard and teacher exam pages.

---

## Project structure

```
backend/                      Spring Boot API
  src/main/java/edu/pes/exam/
    auth/        sign-in, registration, demo accounts + sample data seeders
    security/    bearer tokens (Redis sessions), role checks
    exam/        exams, questions, question bank, groups, reports, CSV
    web/         student exam engine (PortalService), grading, timer expiry, error handling
    admin/       users, overview, activity log
  src/main/resources/db/migration/   Flyway SQL migrations
frontend/                     React app (Vite)
  src/lib/         API client, session, router, formatting
  src/components/  UI kit, app shell, question editor
  src/pages/       student/, teacher/, admin/ screens
  tests/browser/   Playwright end-to-end + accessibility tests
docker-compose.yml            db, redis, api, web (+ optional encrypted backups)
docs/                         all project documents and diagrams (see docs/README.md)
ops/                          backup, monitoring, load test, Kubernetes, system test runner
```

## Main API endpoints

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password` |
| Student | `GET /api/student/exams`, `POST /api/exams/{id}/attempts`, `GET /api/attempts/{id}`, `PUT /api/attempts/{id}/answers/{questionId}`, `POST /api/attempts/{id}/submit`, `GET /api/attempts/{id}/result` |
| Exams | `GET/POST /api/exams`, `GET/PUT/DELETE /api/exams/{id}`, `POST /api/exams/{id}/questions`, `POST /api/exams/{id}/publish`, `POST /api/exams/{id}/unpublish` |
| Question bank | `GET/POST /api/questions`, `PUT/DELETE /api/questions/{id}`, `POST /api/exams/{id}/question-bank/{questionId}`, `DELETE /api/exams/{id}/questions/{questionId}` |
| Groups | `GET/POST /api/groups`, `DELETE /api/groups/{id}`, `GET /api/groups/students`, `GET/POST /api/groups/{id}/members`, `POST /api/groups/{id}/members/bulk`, `DELETE /api/groups/{id}/members/{studentId}`, `PUT/DELETE /api/exams/{id}/groups/{groupId}` |
| Results | `GET /api/results`, `GET /api/reports/exams/{id}`, `GET /api/reports/exams/{id}/results.csv` |
| Admin | `GET/POST /api/admin/users`, `PATCH /api/admin/users/{id}`, `GET /api/admin/overview`, `GET /api/admin/activity` |
| Health | `GET /api/health`, `GET /actuator/health` |

Errors always return JSON `{ "status": 409, "message": "…" }` with a readable message.

---

## Testing

```bash
# Backend: unit tests + PostgreSQL integration tests of the full exam workflow
cd backend
mvn verify                                    # integration tests use Docker (Testcontainers) if available
TEST_DATABASE_URL=jdbc:postgresql://localhost:5432/exam_test mvn verify   # or point at a local database

# Frontend production build
cd frontend && npm run build

# Browser end-to-end + accessibility tests (backend must be running with demo data)
cd frontend && npx playwright install chromium && npm run test:browser
```

Verified on 30 Nov 2026:

- **80 backend tests pass**: 84.49 % line and 62.22 % branch coverage with the PostgreSQL integration tests (36.54 % lines with unit tests alone).
- **5 Playwright browser tests pass** in Chrome.
- The **23 test-plan cases** give 15 pass, 6 partial, 1 fail (password reset) and 1 not run (OWASP scan). Details are in [`docs/3-testing/UPDATED_TEST_CASES.md`](docs/3-testing/UPDATED_TEST_CASES.md). Rerun them with `ops/testing/system-testplan.py`.

CI enforces the 70 % coverage gate (`-Dcoverage.enforce=true`).

---

## Fixes and improvements in this version

See [`docs/CHANGES.md`](docs/CHANGES.md) for the full list. The most important:

- **Student side crashed (HTTP 500)** on the exam list and when starting an exam — timestamps from PostgreSQL were cast to the wrong Java type.
- **Correct single-choice and true/false answers were marked wrong** — answers were stored as text but answer keys as lists; grading now normalises both.
- **Error messages never reached the UI** — Spring hid them; a global handler now returns readable JSON messages, and an expired session returns 401.
- **Registration left users in a broken signed-in state** with no token; it now signs the new student in.
- **Docker Compose failed without a hand-written `.env`** and silently disabled demo accounts; it now works out of the box.
- Frontend rebuilt from a single 380-line file into a structured app with a new design, plus exam editing/deletion, question editing, publish checklist, reports, user management and more.

## Project documents

All documents are in [`docs/`](docs/README.md), in numbered folders:

| Folder | Contents |
|---|---|
| [`docs/1-requirements/`](docs/1-requirements/) | SRS, **[SRS compliance matrix](docs/1-requirements/SRS_COMPLIANCE.md)**, deviations |
| [`docs/2-design/`](docs/2-design/) | Architecture document and [12 UML / workflow diagrams](docs/2-design/diagrams/README.md) (use case, component, deployment, class, ER, sequence, activity, state, system workflow) |
| [`docs/3-testing/`](docs/3-testing/) | Test plan, test-case results, unit test and coverage reports, NFR evidence |
| [`docs/4-project-management/`](docs/4-project-management/) | Jira Sprint 1 and 2, GitHub evidence, task and commit records |
| [`docs/5-deployment/`](docs/5-deployment/DEPLOYMENT_GUIDE.md) | Deployment guide and troubleshooting |
| [`docs/6-demo/`](docs/6-demo/) | Faculty walkthrough, demo script, screenshots, demo video |
| [`docs/7-ai-assistance/`](docs/7-ai-assistance/) | Copilot and AI-tool evidence |

Operations scripts (backups, monitoring, load test, Kubernetes, system test runner) are in [`ops/`](ops/).
