package edu.pes.exam.auth;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.pes.exam.web.AnswerGrader;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds a small, realistic data set (group, question bank, exams and a few submitted results) the first
 * time the portal starts with demo accounts enabled, so every dashboard has something to show.
 * It runs once: a DEMO_SEED entry in the audit log marks it as done.
 */
@Component
@Order(2)
public class DemoDataSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwords;
    private final Environment environment;
    private final ObjectMapper json;
    private final AnswerGrader grader;

    public DemoDataSeeder(JdbcTemplate jdbc, PasswordEncoder passwords, Environment environment, ObjectMapper json, AnswerGrader grader) {
        this.jdbc = jdbc; this.passwords = passwords; this.environment = environment; this.json = json; this.grader = grader;
    }

    private record Q(String prompt, String type, List<String> options, List<String> correct, int points) { }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!environment.getProperty("DEMO_ACCOUNTS_ENABLED", Boolean.class, false)) return;
        if (!environment.getProperty("DEMO_DATA_ENABLED", Boolean.class, true)) return;
        Integer seeded = jdbc.queryForObject("SELECT COUNT(*) FROM audit_log WHERE action='DEMO_SEED'", Integer.class);
        if (seeded != null && seeded > 0) return;
        UUID teacher = userId(environment.getProperty("DEMO_TEACHER_EMAIL", ""));
        UUID student = userId(environment.getProperty("DEMO_STUDENT_EMAIL", ""));
        if (teacher == null || student == null) return;
        Integer existing = jdbc.queryForObject("SELECT COUNT(*) FROM exams WHERE created_by=?", Integer.class, teacher);
        if (existing != null && existing > 0) { marker(teacher); return; }

        // Classmates so reports and groups look like a real section.
        String[][] classmates = {
                {"Ananya Rao", "ananya@example.test"}, {"Rahul Verma", "rahul@example.test"},
                {"Priya Nair", "priya@example.test"}, {"Karthik S", "karthik@example.test"},
                {"Meera Iyer", "meera@example.test"}};
        List<UUID> students = new ArrayList<>();
        students.add(student);
        String sharedHash = passwords.encode("Student@123456");
        for (String[] person : classmates) {
            jdbc.update("INSERT INTO users(id,email,password_hash,full_name,role) VALUES (?,?,?,?,'STUDENT') ON CONFLICT (email) DO NOTHING",
                    UUID.randomUUID(), person[1], sharedHash, person[0]);
            students.add(userId(person[1]));
        }

        UUID group = UUID.randomUUID();
        jdbc.update("INSERT INTO student_groups(id,name,description,created_by) VALUES (?,?,?,?)", group, "CSE Section H", "Semester 3 · B.Tech CSE", teacher);
        for (UUID s : students) jdbc.update("INSERT INTO group_members(group_id,student_id) VALUES (?,?) ON CONFLICT DO NOTHING", group, s);

        Instant now = Instant.now();
        // 1. Open now: Data Structures quiz (review answers enabled).
        UUID ds = exam(teacher, "Data Structures — Unit 1 Quiz", "Data Structures", "Arrays, stacks, queues and complexity basics.",
                20, now.minus(Duration.ofHours(2)), now.plus(Duration.ofDays(30)), 10, 5, 0, true, 1, false, true, "PUBLISHED", group, List.of(
                        new Q("What is the time complexity of accessing an element by index in an array?", "MCQ", List.of("O(1)", "O(log n)", "O(n)", "O(n log n)"), List.of("O(1)"), 2),
                        new Q("Which data structure follows the Last-In-First-Out (LIFO) principle?", "MCQ", List.of("Queue", "Stack", "Linked list", "Heap"), List.of("Stack"), 2),
                        new Q("A queue removes elements from the front and inserts them at the rear.", "TRUE_FALSE", List.of("True", "False"), List.of("True"), 2),
                        new Q("Select all linear data structures.", "MULTI_SELECT", List.of("Array", "Stack", "Binary tree", "Queue", "Graph"), List.of("Array", "Stack", "Queue"), 2),
                        new Q("What is the worst-case time complexity of binary search?", "MCQ", List.of("O(n)", "O(log n)", "O(1)", "O(n²)"), List.of("O(log n)"), 2)));

        // 2. Open now, with completed results from classmates: Computer Networks.
        List<Q> cnQuestions = List.of(
                new Q("How many layers does the OSI reference model have?", "MCQ", List.of("4", "5", "7", "9"), List.of("7"), 2),
                new Q("Which protocol is connection-oriented?", "MCQ", List.of("UDP", "TCP", "IP", "ICMP"), List.of("TCP"), 2),
                new Q("HTTP uses port 80 by default.", "TRUE_FALSE", List.of("True", "False"), List.of("True"), 2),
                new Q("Select the protocols that work at the application layer.", "MULTI_SELECT", List.of("HTTP", "DNS", "TCP", "SMTP"), List.of("HTTP", "DNS", "SMTP"), 2),
                new Q("Which device works mainly at the network layer?", "MCQ", List.of("Hub", "Switch", "Router", "Repeater"), List.of("Router"), 2));
        UUID cn = exam(teacher, "Computer Networks — Weekly Test", "Computer Networks", "OSI model, TCP/IP and common protocols.",
                15, now.minus(Duration.ofDays(2)), now.plus(Duration.ofDays(7)), 10, 4, 25, true, 2, true, true, "PUBLISHED", group, cnQuestions);
        String[][] answerSheets = {
                {"7", "TCP", "True", "HTTP|DNS|SMTP", "Router"},
                {"7", "TCP", "True", "HTTP|DNS", "Router"},
                {"5", "TCP", "False", "HTTP|DNS|SMTP", "Switch"},
                {"7", "UDP", "True", "HTTP|TCP", "Router"},
                {"4", "UDP", "False", "TCP", "Hub"}};
        for (int i = 0; i < answerSheets.length; i++) submitted(cn, students.get(i + 1), answerSheets[i], now.minus(Duration.ofHours(30 - i * 5)));

        // 3. Upcoming: DBMS.
        exam(teacher, "DBMS — Normalisation Test", "Database Systems", "Functional dependencies and normal forms.",
                30, now.plus(Duration.ofDays(3)), now.plus(Duration.ofDays(4)), 6, 3, 0, false, 1, false, false, "PUBLISHED", group, List.of(
                        new Q("A relation in BCNF is always in 3NF.", "TRUE_FALSE", List.of("True", "False"), List.of("True"), 2),
                        new Q("Which normal form removes partial dependencies?", "MCQ", List.of("1NF", "2NF", "3NF", "BCNF"), List.of("2NF"), 2),
                        new Q("Which SQL command removes all rows but keeps the table?", "MCQ", List.of("DROP", "DELETE", "TRUNCATE", "ALTER"), List.of("TRUNCATE"), 2)));

        // 4. Draft the teacher is still building.
        exam(teacher, "Operating Systems — Mid-term", "Operating Systems", "Processes, scheduling and deadlocks.",
                45, now.plus(Duration.ofDays(10)), now.plus(Duration.ofDays(10)).plus(Duration.ofHours(3)), 20, 8, 0, true, 1, true, true, "DRAFT", null, List.of(
                        new Q("Which scheduling algorithm can cause starvation?", "MCQ", List.of("Round robin", "FCFS", "Shortest job first", "None of these"), List.of("Shortest job first"), 2),
                        new Q("A deadlock requires mutual exclusion, hold and wait, no preemption and circular wait.", "TRUE_FALSE", List.of("True", "False"), List.of("True"), 2)));

        // Spare bank questions that are not in any exam yet.
        bank(teacher, new Q("What does CPU stand for?", "MCQ", List.of("Central Processing Unit", "Computer Personal Unit", "Central Program Utility"), List.of("Central Processing Unit"), 1));
        bank(teacher, new Q("Select all valid Java primitive types.", "MULTI_SELECT", List.of("int", "String", "boolean", "char"), List.of("int", "boolean", "char"), 2));
        marker(teacher);
        log.info("Demo data created: exams {}, {} and sample results.", ds, cn);
    }

    private UUID exam(UUID teacher, String title, String subject, String description, int minutes, Instant starts, Instant ends,
                      int total, int pass, int negative, boolean showAnswers, int attempts, boolean shuffleQuestions, boolean shuffleOptions,
                      String status, UUID group, List<Q> questions) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO exams(id,created_by,title,subject,description,status,duration_minutes,starts_at,ends_at,total_marks,passing_marks,negative_mark_percent,show_answers_after_submit,max_attempts,randomize_questions,randomize_options) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                id, teacher, title, subject, description, status, minutes, Timestamp.from(starts), Timestamp.from(ends), total, pass, negative, showAnswers, attempts, shuffleQuestions, shuffleOptions);
        int position = 0;
        for (Q q : questions) {
            UUID question = bank(teacher, q);
            jdbc.update("INSERT INTO exam_questions(exam_id,question_id,position) VALUES (?,?,?)", id, question, position++);
        }
        if (group != null) jdbc.update("INSERT INTO exam_groups(exam_id,group_id) VALUES (?,?)", id, group);
        return id;
    }

    private UUID bank(UUID teacher, Q q) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO questions(id,author_id,prompt,question_type,options,correct_answer,points) VALUES (?,?,?,?,?::jsonb,?::jsonb,?)",
                id, teacher, q.prompt(), q.type(), write(q.options()), write(q.correct()), q.points());
        return id;
    }

    private void submitted(UUID exam, UUID student, String[] sheet, Instant submittedAt) {
        UUID attempt = UUID.randomUUID();
        Instant started = submittedAt.minus(Duration.ofMinutes(9));
        jdbc.update("INSERT INTO attempts(id,exam_id,student_id,attempt_number,status,started_at,submitted_at) VALUES (?,?,?,1,'SUBMITTED',?,?)",
                attempt, exam, student, Timestamp.from(started), Timestamp.from(submittedAt));
        var rows = jdbc.queryForList("SELECT q.id,q.correct_answer::text correct,q.points FROM exam_questions eq JOIN questions q ON q.id=eq.question_id WHERE eq.exam_id=? ORDER BY eq.position", exam);
        Integer negative = jdbc.queryForObject("SELECT negative_mark_percent FROM exams WHERE id=?", Integer.class, exam);
        BigDecimal passing = jdbc.queryForObject("SELECT passing_marks FROM exams WHERE id=?", BigDecimal.class, exam);
        List<AnswerGrader.QuestionSubmission> submissions = new ArrayList<>();
        for (int i = 0; i < rows.size(); i++) {
            var row = rows.get(i);
            String answer = write(List.of(sheet[i].split("\\|")));
            String correct = String.valueOf(row.get("correct"));
            BigDecimal points = (BigDecimal) row.get("points");
            boolean ok = grader.isCorrect(answer, correct);
            jdbc.update("INSERT INTO attempt_answers(attempt_id,question_id,answer,is_correct,awarded_points,saved_at) VALUES (?,?,?::jsonb,?,?,?)",
                    attempt, row.get("id"), answer, ok, ok ? points : BigDecimal.ZERO, Timestamp.from(submittedAt));
            submissions.add(new AnswerGrader.QuestionSubmission(points, answer, correct));
        }
        BigDecimal penalty = BigDecimal.valueOf(negative == null ? 0 : negative).divide(BigDecimal.valueOf(100), 4, RoundingMode.HALF_UP);
        AnswerGrader.Grade grade = grader.grade(submissions, penalty, passing);
        jdbc.update("INSERT INTO results(attempt_id,score,max_score,passed,graded_at) VALUES (?,?,?,?,?)",
                attempt, grade.score(), grade.maxScore(), grade.passed(), Timestamp.from(submittedAt));
    }

    private UUID userId(String email) {
        var ids = jdbc.query("SELECT id FROM users WHERE email=?", (rs, n) -> rs.getObject("id", UUID.class), email.trim().toLowerCase(Locale.ROOT));
        return ids.isEmpty() ? null : ids.get(0);
    }

    private void marker(UUID actor) {
        jdbc.update("INSERT INTO audit_log(actor_id,action,entity_type,entity_id) VALUES (?,'DEMO_SEED','SYSTEM','demo')", actor);
    }

    private String write(Object value) {
        try { return json.writeValueAsString(value); } catch (Exception e) { throw new IllegalStateException(e); }
    }
}
