# Project Documents — Online Exam Portal

Every document for the project is in this folder. The folders are numbered in the order of the software life cycle: requirements → design → testing → project management → deployment → demo.

```
docs/
├── 1-requirements/          What the system must do, and how far it does it
├── 2-design/                Architecture document and all UML / workflow diagrams
├── 3-testing/               Test plan, test cases, test and coverage reports
├── 4-project-management/    Jira sprints, GitHub evidence, task and commit records
├── 5-deployment/            How to install and run the system
├── 6-demo/                  Demo script, faculty walkthrough, screenshots, video
├── 7-ai-assistance/         Copilot and AI-tool screenshots
└── CHANGES.md               What was fixed and added in the final build
```

## 1. Requirements

| Document | What it is |
|---|---|
| [`SRS.pdf`](1-requirements/SRS.pdf) | Software Requirements Specification v1.0: 21 FRs, 10 NFRs, 10 SRs |
| [`SRS_COMPLIANCE.md`](1-requirements/SRS_COMPLIANCE.md) | **Start here.** Status of every requirement against the final code, with the test that proves it |
| [`DEVIATIONS.md`](1-requirements/DEVIATIONS.md) | Requirements not fully met, why, and how to close each one |
| [`NFR-03_DEVIATION.md`](1-requirements/NFR-03_DEVIATION.md) | Deviation request for the 99.5 % monthly availability target |

## 2. Design

| Document | What it is |
|---|---|
| [`Architecture_Design.pdf`](2-design/Architecture_Design.pdf) | Architecture and design document |
| [`diagrams/`](2-design/diagrams/README.md) | 12 diagrams of the final system, each as PNG and SVG, plus the 4 originals from the PDFs |

**Diagrams of the final system** (in `2-design/diagrams/current/`):

| # | Diagram | # | Diagram |
|---|---|---|---|
| 01 | [Use case](2-design/diagrams/current/01_use_case_diagram.png) | 07 | [Sequence: attempt and submit exam](2-design/diagrams/current/07_sequence_diagram_attempt_and_submit_exam.png) |
| 02 | [Component / architecture](2-design/diagrams/current/02_component_diagram.png) | 08 | [Activity: student takes exam](2-design/diagrams/current/08_activity_diagram_student_takes_exam.png) |
| 03 | [Deployment](2-design/diagrams/current/03_deployment_diagram.png) | 09 | [Activity: teacher publishes exam](2-design/diagrams/current/09_activity_diagram_teacher_publishes_exam.png) |
| 04 | [Class](2-design/diagrams/current/04_class_diagram.png) | 10 | [State: exam attempt](2-design/diagrams/current/10_state_diagram_exam_attempt.png) |
| 05 | [Entity relationship (database)](2-design/diagrams/current/05_er_diagram.png) | 11 | [State: exam](2-design/diagrams/current/11_state_diagram_exam.png) |
| 06 | [Sequence: user login](2-design/diagrams/current/06_sequence_diagram_user_login.png) | 12 | [**System workflow** (end to end)](2-design/diagrams/current/12_system_workflow_diagram.png) |

## 3. Testing

| Document | What it is |
|---|---|
| [`Test_Plan.pdf`](3-testing/Test_Plan.pdf) | Test plan OEP-TP-001 with test cases TC-01 to TC-23 |
| [`UPDATED_TEST_CASES.md`](3-testing/UPDATED_TEST_CASES.md) | Result of every test case on the final build: 15 pass, 6 partial, 1 fail, 1 not run |
| [`SYSTEM_VALIDATION_REPORT.md`](3-testing/SYSTEM_VALIDATION_REPORT.md) | End-to-end validation summary by feature area |
| [`UNIT_TEST_REPORT.md`](3-testing/UNIT_TEST_REPORT.md) | 80 backend tests, all passing, listed by class |
| [`CODE_COVERAGE_REPORT.md`](3-testing/CODE_COVERAGE_REPORT.md) | Line coverage: 84.49 % with all tests, 36.54 % with unit tests only |
| [`BRANCH_COVERAGE_REPORT.md`](3-testing/BRANCH_COVERAGE_REPORT.md) | Branch coverage: 62.22 % |
| [`system-test-results-2026-11-30.json`](3-testing/system-test-results-2026-11-30.json) | Raw output of the test-case run |
| [`nfr-evidence/`](3-testing/nfr-evidence/) | Evidence for NFR-05 (usability), NFR-06 (browsers), NFR-09 (backup), NFR-10 (accessibility) |

## 4. Project management

| Document | What it is |
|---|---|
| [`jira/sprint-1/`](4-project-management/jira/sprint-1/README.md) | Jira screenshots for Sprint 1 *(to be added by the team)* |
| [`jira/sprint-2/`](4-project-management/jira/sprint-2/README.md) | Jira screenshots for Sprint 2 *(to be added by the team)* |
| [`github/`](4-project-management/github/README.md) | GitHub issues, PRs, commits and CI screenshots *(to be added by the team)* |
| [`ASSIGNED_ISSUE_STATUS.md`](4-project-management/ASSIGNED_ISSUE_STATUS.md) | Task status by issue (snapshot from 20 Nov) |
| [`COMMIT_SUMMARY.md`](4-project-management/COMMIT_SUMMARY.md) | Commits for each task (snapshot from 20 Nov) |

## 5. Deployment

| Document | What it is |
|---|---|
| [`DEPLOYMENT_GUIDE.md`](5-deployment/DEPLOYMENT_GUIDE.md) | Run with Docker or without; troubleshooting; checklist for a shared server |

## 6. Demo

| Document | What it is |
|---|---|
| [`FACULTY_DEMONSTRATION_GUIDE.md`](6-demo/FACULTY_DEMONSTRATION_GUIDE.md) | 10-minute live walkthrough mapped to requirements |
| [`DEMO_SCRIPT.md`](6-demo/DEMO_SCRIPT.md) | Timed 2-minute script for recording |
| [`screenshots/`](6-demo/screenshots/) | 8 screenshots of the final interface |
| [`video/`](6-demo/video/README.md) | Sprint 2 demo video |

## 7. AI assistance

| Document | What it is |
|---|---|
| [`7-ai-assistance/`](7-ai-assistance/README.md) | Copilot and AI-tool screenshots *(to be added by the team)* |

---

**Code and operations** are outside this folder: `backend/` (Spring Boot API), `frontend/` (React app), `ops/` (backup, monitoring, load test, Kubernetes, system test script). See the main [`README.md`](../README.md).
