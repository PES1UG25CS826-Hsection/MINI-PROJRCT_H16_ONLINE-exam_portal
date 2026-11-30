package edu.pes.exam.exam;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.pes.exam.admin.AdminController;
import edu.pes.exam.auth.DemoAccountSeeder;
import edu.pes.exam.auth.DemoDataSeeder;
import edu.pes.exam.security.PortalPrincipal;
import edu.pes.exam.support.PostgresTestDatabase;
import edu.pes.exam.web.AnswerGrader;
import edu.pes.exam.web.PortalService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

/** End-to-end exam workflow against a real, migrated PostgreSQL schema. */
class ExamWorkflowPostgresTest {
    private JdbcTemplate jdbc;
    private final ObjectMapper json = new ObjectMapper();
    private PortalService portal;
    private ExamController exams;
    private GroupController groups;
    private ExamGroupController examGroups;
    private QuestionBankController bank;
    private ReportController reports;
    private AdminController admin;
    private PortalPrincipal teacher;
    private PortalPrincipal student;
    private PortalPrincipal outsider;

    @BeforeEach
    void setUp() {
        jdbc = new JdbcTemplate(PostgresTestDatabase.freshSchema());
        AnswerGrader grader = new AnswerGrader(json);
        portal = new PortalService(jdbc, json, grader);
        exams = new ExamController(jdbc, json, new ExamScoringService());
        groups = new GroupController(jdbc);
        examGroups = new ExamGroupController(jdbc);
        bank = new QuestionBankController(jdbc, json);
        reports = new ReportController(jdbc);
        admin = new AdminController(jdbc, new BCryptPasswordEncoder(4));
        teacher = user("TEACHER", "Tara Teacher");
        student = user("STUDENT", "Sam Student");
        outsider = user("STUDENT", "Olive Outsider");
    }

    @Test
    void teacherBuildsPublishesAndStudentCompletesExamWithCorrectGrading() {
        UUID examId = createExam(4, 2, 0, true, false);
        exams.addQuestion(examId, question("MCQ", List.of("A", "B", "C"), List.of("B"), 2), teacher);
        exams.addQuestion(examId, question("TRUE_FALSE", List.of("True", "False"), List.of("True"), 1), teacher);
        exams.addQuestion(examId, question("MULTI_SELECT", List.of("x", "y", "z"), List.of("x", "z"), 1), teacher);

        var noGroup = assertThrows(ResponseStatusException.class, () -> exams.publish(examId, teacher));
        assertTrue(noGroup.getReason().contains("student group"));
        assignGroupWith(examId, student);
        assertEquals("PUBLISHED", exams.publish(examId, teacher).get("status"));

        Map<String, Object> detail = exams.exam(examId, teacher);
        assertEquals(3, detail.get("questionCount"));
        assertEquals(0, new BigDecimal("4").compareTo((BigDecimal) detail.get("questionMarks")));

        Map<String, Object> listed = only(portal.exams(student.id()).get("available"));
        assertEquals("AVAILABLE", listed.get("status"));
        assertEquals(3, listed.get("questionCount"));

        Map<String, Object> attempt = portal.start(student.id(), examId);
        UUID attemptId = UUID.fromString((String) attempt.get("id"));
        List<Map<String, Object>> questions = questions(attempt);
        assertEquals("IN_PROGRESS", attempt.get("status"));
        assertTrue((Long) attempt.get("remainingSeconds") > 0);
        questions.forEach(q -> assertFalse(q.containsKey("correctAnswers")));

        // MCQ answered as a plain string (as older clients sent it) must still be graded correctly.
        portal.saveAnswer(student.id(), attemptId, id(questions.get(0)), new PortalService.AnswerRequest("B", false));
        portal.saveAnswer(student.id(), attemptId, id(questions.get(1)), new PortalService.AnswerRequest(List.of("True"), true));
        portal.saveAnswer(student.id(), attemptId, id(questions.get(2)), new PortalService.AnswerRequest(List.of("z", "x"), false));

        List<Map<String, Object>> resumed = questions(portal.attempt(student.id(), attemptId));
        assertEquals(List.of("B"), resumed.get(0).get("answer"));
        assertEquals(Boolean.TRUE, resumed.get(1).get("markedForReview"));
        assertEquals(List.of("z", "x"), resumed.get(2).get("answer"));
        assertEquals(attempt.get("id"), portal.start(student.id(), examId).get("id"), "starting again resumes the open attempt");

        Map<String, Object> result = portal.submit(student.id(), attemptId);
        assertEquals(0, new BigDecimal("4").compareTo((BigDecimal) result.get("score")));
        assertEquals(Boolean.TRUE, result.get("passed"));
        assertEquals(3, result.get("correctCount"));
        assertEquals("SUBMITTED", result.get("status"));
        @SuppressWarnings("unchecked") List<Map<String, Object>> review = (List<Map<String, Object>>) result.get("questions");
        assertEquals(List.of("B"), review.get(0).get("correctAnswers"));
        assertTrue(review.stream().allMatch(q -> Boolean.TRUE.equals(q.get("correct"))));

        assertEquals(result.get("score"), portal.submit(student.id(), attemptId).get("score"), "submitting twice returns the stored result");
        var again = assertThrows(ResponseStatusException.class, () -> portal.start(student.id(), examId));
        assertEquals(HttpStatus.CONFLICT, again.getStatusCode());

        Map<String, Object> completed = only(portal.exams(student.id()).get("completed"));
        assertNotNull(completed.get("latestResult"));

        Map<String, Object> report = reports.examReport(examId, teacher);
        assertEquals(1L, report.get("attempts"));
        assertEquals(1, ((List<?>) report.get("students")).size());
        assertEquals(10, ((List<?>) report.get("distribution")).size());
        assertEquals("Sam Student", exams.results(teacher).get(0).get("studentName"));
        assertTrue(exams.reportCsv(examId, teacher).getBody().contains("\"Sam Student\""));
    }

    @Test
    void studentOutsideTheAssignedGroupCannotStart() {
        UUID examId = publishedExam(2, 0, false);
        var error = assertThrows(ResponseStatusException.class, () -> portal.start(outsider.id(), examId));
        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        assertTrue(portal.exams(outsider.id()).values().stream().allMatch(List::isEmpty));
    }

    @Test
    void randomisedOrderIsStableForAnAttempt() {
        UUID examId = createExam(6, 3, 0, false, true);
        for (int i = 0; i < 6; i++) exams.addQuestion(examId, question("MCQ", List.of("a" + i, "b" + i, "c" + i, "d" + i), List.of("a" + i), 1), teacher);
        assignGroupWith(examId, student);
        exams.publish(examId, teacher);
        UUID attemptId = UUID.fromString((String) portal.start(student.id(), examId).get("id"));
        var first = questions(portal.attempt(student.id(), attemptId));
        var second = questions(portal.attempt(student.id(), attemptId));
        assertEquals(first.stream().map(q -> q.get("id")).toList(), second.stream().map(q -> q.get("id")).toList());
        assertEquals(first.get(0).get("options"), second.get(0).get("options"));
    }

    @Test
    void expiredAttemptIsSubmittedAutomaticallyAndLocked() {
        UUID examId = publishedExam(2, 0, true);
        Map<String, Object> attempt = portal.start(student.id(), examId);
        UUID attemptId = UUID.fromString((String) attempt.get("id"));
        UUID questionId = id(questions(attempt).get(0));
        portal.saveAnswer(student.id(), attemptId, questionId, new PortalService.AnswerRequest(List.of("right"), false));
        jdbc.update("UPDATE attempts SET started_at=now()-interval '2 hours' WHERE id=?", attemptId);

        var late = assertThrows(ResponseStatusException.class,
                () -> portal.saveAnswer(student.id(), attemptId, questionId, new PortalService.AnswerRequest(List.of("wrong"), false)));
        assertEquals(HttpStatus.CONFLICT, late.getStatusCode());
        Map<String, Object> result = portal.result(student.id(), attemptId);
        assertEquals("TIMED_OUT", result.get("status"));
        assertEquals(0, new BigDecimal("1").compareTo((BigDecimal) result.get("score")));
    }

    @Test
    void negativeMarkingDeductsForWrongAnswersButNotForBlanks() {
        UUID examId = createExam(6, 1, 50, false, false);
        for (int i = 0; i < 3; i++) exams.addQuestion(examId, question("MCQ", List.of("right", "wrong"), List.of("right"), 2), teacher);
        assignGroupWith(examId, student);
        exams.publish(examId, teacher);
        Map<String, Object> attempt = portal.start(student.id(), examId);
        UUID attemptId = UUID.fromString((String) attempt.get("id"));
        var qs = questions(attempt);
        portal.saveAnswer(student.id(), attemptId, id(qs.get(0)), new PortalService.AnswerRequest(List.of("right"), false));
        portal.saveAnswer(student.id(), attemptId, id(qs.get(1)), new PortalService.AnswerRequest(List.of("wrong"), false));
        portal.saveAnswer(student.id(), attemptId, id(qs.get(2)), new PortalService.AnswerRequest(List.of(), false));

        Map<String, Object> result = portal.submit(student.id(), attemptId);
        assertEquals(0, new BigDecimal("1").compareTo((BigDecimal) result.get("score")), "2 for the right answer minus 1 for the wrong one");
        assertEquals(2, result.get("answeredCount"));
    }

    @Test
    void draftCanBeEditedAndDeletedButStartedExamCannotBeUnpublished() {
        UUID draft = createExam(2, 1, 0, false, false);
        exams.updateExam(draft, request("Renamed", 30, 2, 1, 0, false, false), teacher);
        assertEquals("Renamed", exams.exam(draft, teacher).get("title"));
        assertEquals(Boolean.TRUE, exams.deleteExam(draft, teacher).get("deleted"));

        UUID live = publishedExam(2, 0, false);
        portal.start(student.id(), live);
        var error = assertThrows(ResponseStatusException.class, () -> exams.unpublish(live, teacher));
        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
    }

    @Test
    void questionBankQuestionsCanBeReusedAndAdminSeesOverview() {
        UUID examId = createExam(3, 1, 0, false, false);
        UUID reusable = (UUID) bank.create(new QuestionBankController.QuestionRequest("Reusable?", "TRUE_FALSE", List.of("True", "False"), List.of("True"), new BigDecimal("3")), teacher).get("id");
        bank.addToExam(examId, reusable, null, teacher);
        assertEquals(1, bank.list(teacher).get(0).get("usedIn"));
        assignGroupWith(examId, student);
        assertEquals("PUBLISHED", exams.publish(examId, teacher).get("status"));

        Map<String, Object> overview = admin.overview();
        assertEquals(1L, overview.get("publishedExams"));
        assertEquals(2L, overview.get("students"));
    }

    @Test
    void demoDataIsSeededOnceWithExamsGroupsAndResults() throws Exception {
        var env = new MockEnvironment()
                .withProperty("DEMO_ACCOUNTS_ENABLED", "true")
                .withProperty("DEMO_ADMIN_EMAIL", "demo-admin@example.test").withProperty("DEMO_ADMIN_PASSWORD", "Admin@123456")
                .withProperty("DEMO_TEACHER_EMAIL", "demo-teacher@example.test").withProperty("DEMO_TEACHER_PASSWORD", "Teacher@123456")
                .withProperty("DEMO_STUDENT_EMAIL", "demo-student@example.test").withProperty("DEMO_STUDENT_PASSWORD", "Student@123456");
        var encoder = new BCryptPasswordEncoder(4);
        new DemoAccountSeeder(jdbc, encoder, env).run(null);
        var seeder = new DemoDataSeeder(jdbc, encoder, env, json, new AnswerGrader(json));
        seeder.run(null);
        seeder.run(null);
        UUID demoStudent = jdbc.queryForObject("SELECT id FROM users WHERE email='demo-student@example.test'", UUID.class);
        assertEquals(4, jdbc.queryForObject("SELECT COUNT(*) FROM exams", Integer.class));
        assertEquals(5, jdbc.queryForObject("SELECT COUNT(*) FROM results", Integer.class));
        var studentView = portal.exams(demoStudent);
        assertEquals(2, studentView.get("available").size());
        assertEquals(1, studentView.get("upcoming").size());
    }

    // ---------------------------------------------------------------- helpers

    private PortalPrincipal user(String role, String name) {
        UUID id = UUID.randomUUID();
        String email = name.toLowerCase().replace(' ', '.') + "@example.test";
        jdbc.update("INSERT INTO users(id,email,password_hash,full_name,role) VALUES (?,?,?,?,?)", id, email, "hash", name, role);
        return new PortalPrincipal(id, email, role);
    }

    private ExamController.ExamRequest request(String title, int minutes, int total, int pass, int negative, boolean showAnswers, boolean shuffle) {
        Instant now = Instant.now();
        return new ExamController.ExamRequest(title, "Testing", minutes, now.minus(Duration.ofHours(1)), now.plus(Duration.ofHours(3)),
                new BigDecimal(total), new BigDecimal(pass), negative, showAnswers, 1, shuffle, shuffle, null);
    }

    private UUID createExam(int total, int pass, int negative, boolean showAnswers, boolean shuffle) {
        return (UUID) exams.createExam(request("Workflow exam", 30, total, pass, negative, showAnswers, shuffle), teacher).get("id");
    }

    private UUID publishedExam(int total, int negative, boolean showAnswers) {
        UUID examId = createExam(total, 1, negative, showAnswers, false);
        exams.addQuestion(examId, question("MCQ", List.of("right", "wrong"), List.of("right"), 1), teacher);
        exams.addQuestion(examId, question("TRUE_FALSE", List.of("True", "False"), List.of("False"), total - 1), teacher);
        assignGroupWith(examId, student);
        exams.publish(examId, teacher);
        return examId;
    }

    private void assignGroupWith(UUID examId, PortalPrincipal member) {
        UUID groupId = (UUID) groups.create(new GroupController.GroupRequest("Group " + UUID.randomUUID().toString().substring(0, 6), ""), teacher).get("id");
        groups.addMember(groupId, new GroupController.MemberRequest(member.email()), teacher);
        examGroups.assign(examId, groupId, teacher);
    }

    private static ExamController.QuestionRequest question(String type, List<String> options, List<String> correct, int points) {
        return new ExamController.QuestionRequest("Question " + UUID.randomUUID(), type, options, correct, new BigDecimal(points));
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> questions(Map<String, Object> attempt) {
        return (List<Map<String, Object>>) attempt.get("questions");
    }

    private static UUID id(Map<String, Object> question) { return UUID.fromString(String.valueOf(question.get("id"))); }

    private static Map<String, Object> only(List<Map<String, Object>> items) {
        assertEquals(1, items.size());
        return items.get(0);
    }
}
