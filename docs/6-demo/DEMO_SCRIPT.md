# Two-Minute Demo Script

A timed script for recording or presenting the final build. It uses the sample data that loads on first start, so no setup is needed beyond `docker compose up --build`.

**Before you start**

- Run `docker compose down -v` and then `docker compose up --build`, so the data is fresh.
- Open http://localhost:3000 in a normal browser window at full screen.
- Have three tabs ready, or sign out and back in between roles.

| Time | Screen | Do | Say |
|---|---|---|---|
| 0:00–0:10 | Sign-in page | — | "This is our Online Exam Portal, with three roles: student, teacher and administrator." |
| 0:10–0:35 | Teacher | Click **Teacher**. Open **Data Structures — Unit 1 Quiz**, then show its settings, questions and the **publish checklist**. | "Teachers build timed exams from a question bank, with negative marking and shuffling. The checklist blocks publishing until marks add up and a group is assigned." |
| 0:35–1:10 | Student | Sign out, click **Student**. Show **Open now / Upcoming / Completed**. Start the Data Structures quiz, answer two questions, flag one for review, then submit and confirm. | "Students only see exams for their group. Every answer is saved instantly, even offline, and the server's timer auto-submits when time runs out." |
| 1:10–1:25 | Result | Show the score, pass bar and answer review. | "Grading is automatic and the result appears immediately." |
| 1:25–1:45 | Teacher report | Sign in as Teacher. **Exams** → **Computer Networks — Weekly Test** → **View report**, then click **Download CSV**. | "Teachers see average, highest, lowest and pass rate, and can export to CSV." |
| 1:45–2:00 | Admin | Sign in as **Admin**. Show **Overview**, **Users** and **Activity log**. | "Admins manage accounts and can see every sign-in and exam action in the audit log." |

**Do not say** that password reset by email or HTTPS is built. Both are listed as open items in [`../1-requirements/DEVIATIONS.md`](../1-requirements/DEVIATIONS.md).
