# Project diagrams

All UML and design diagrams for the Online Exam Portal, one file per diagram.

## Folders

| Folder | What is inside |
|---|---|
| `current/` | Diagrams of the system **as it is built now**. Each one is a PNG (for reports and slides) and an SVG (sharp at any zoom). |
| `original-from-documents/` | The four diagrams copied out of [`SRS.pdf`](../../1-requirements/SRS.pdf) and [`Architecture_Design.pdf`](../Architecture_Design.pdf), kept unchanged for reference. |
| `source/` | PlantUML source (`.puml`) for every diagram in `current/`. Edit these, then re-render. |

## Current diagrams

| # | File | Type | What it shows |
|---|---|---|---|
| 01 | `01_use_case_diagram` | Use case | What students, teachers, administrators and the exam timer can do. Use-case numbers match SRS section 3.3. |
| 02 | `02_component_diagram` | Component / architecture | The three layers (browser, Spring Boot API, data) and how the main parts connect. |
| 03 | `03_deployment_diagram` | Deployment | The Docker Compose containers, ports, volumes and the optional backup container. |
| 04 | `04_class_diagram` | Class | Backend classes in `edu.pes.exam`, grouped by package, with their main methods. |
| 05 | `05_er_diagram` | Entity relationship | All 11 PostgreSQL tables from the Flyway migrations, with keys and relationships. |
| 06 | `06_sequence_diagram_user_login` | Sequence | Sign-in: rate limit, account lockout, password check, token issue, audit log. |
| 07 | `07_sequence_diagram_attempt_and_submit_exam` | Sequence | Starting or resuming an attempt, autosave, manual submit or timer auto-submit, grading. |
| 08 | `08_activity_diagram_student_takes_exam` | Activity | The student's path from sign-in to the result page. |
| 09 | `09_activity_diagram_teacher_publishes_exam` | Activity | The teacher's path from question bank to publishing, unpublishing and the CSV report. |
| 10 | `10_state_diagram_exam_attempt` | State | Attempt states: IN_PROGRESS, SUBMITTED, TIMED_OUT. |
| 11 | `11_state_diagram_exam` | State | Exam states: DRAFT and PUBLISHED (upcoming, open, ended). |
| 12 | `12_system_workflow_diagram` | Workflow (activity) | The whole exam life cycle across Administrator, Teacher, System and Student, from accounts to reports. |

## Original diagrams (from the PDFs)

| File | Taken from |
|---|---|
| `01_use_case_diagram_SRS_figure1.png` | SRS.pdf, Figure 1 |
| `02_component_diagram_Architecture_figure1.png` | Architecture_Design.pdf, Figure 1 |
| `03_sequence_diagram_user_login_Architecture_figure2.png` | Architecture_Design.pdf, Figure 2 |
| `04_sequence_diagram_attempt_and_submit_exam_Architecture_figure3.png` | Architecture_Design.pdf, Figure 3 |

### How the originals differ from the built system

- **Use case:** the original shows UC-11 Reset Password by email. It is not built; administrators reset passwords from the user list instead.
- **Component:** the original shows an Email/SMTP service and a separate API gateway. Neither exists; nginx is the only proxy.
- **Login sequence:** the original uses JWT and `/api/v1/...`. The app uses an HMAC-signed opaque token stored in Redis, and paths start with `/api/...`.
- **Attempt sequence:** the original has no autosave queue, no timer auto-submit and no negative marking. The current diagram 07 includes all three.

## Re-rendering

You need Java 17 and Graphviz. Download `plantuml.jar` from <https://plantuml.com/download>, then run from this folder:

```bash
java -jar plantuml.jar -tpng -o ../current source/*.puml
java -jar plantuml.jar -tsvg -o ../current source/*.puml
```

If a large diagram comes out cut off, set `PLANTUML_LIMIT_SIZE=8192` first. Colours and fonts for every diagram are in `source/_style.iuml`.
