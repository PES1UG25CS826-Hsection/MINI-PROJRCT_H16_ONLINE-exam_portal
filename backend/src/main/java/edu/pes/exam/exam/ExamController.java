package edu.pes.exam.exam;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.pes.exam.security.PortalPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Teacher/Admin exam management: drafts, questions, publishing, results and CSV export. */
@RestController
@RequestMapping("/api")
public class ExamController {
    private static final String EXAM_COLUMNS = "e.id,e.title,e.subject,e.description,e.status,e.duration_minutes,e.starts_at,e.ends_at,e.total_marks,e.passing_marks,e.negative_mark_percent,e.max_attempts,e.show_answers_after_submit,e.randomize_questions,e.randomize_options,e.created_at,e.created_by";
    private static final String EXAM_STATS = """
        (SELECT COUNT(*) FROM exam_questions eq WHERE eq.exam_id=e.id) question_count,
        (SELECT COALESCE(SUM(COALESCE(eq.points_override,q.points)),0) FROM exam_questions eq JOIN questions q ON q.id=eq.question_id WHERE eq.exam_id=e.id) question_marks,
        (SELECT COUNT(*) FROM exam_groups eg WHERE eg.exam_id=e.id) group_count,
        (SELECT COUNT(DISTINCT gm.student_id) FROM exam_groups eg JOIN group_members gm ON gm.group_id=eg.group_id WHERE eg.exam_id=e.id) student_count,
        (SELECT COUNT(*) FROM attempts a WHERE a.exam_id=e.id) attempt_count,
        (SELECT COUNT(*) FROM attempts a WHERE a.exam_id=e.id AND a.status IN ('SUBMITTED','TIMED_OUT')) submitted_count,
        (SELECT ROUND(AVG(r.percentage),2) FROM results r JOIN attempts a ON a.id=r.attempt_id WHERE a.exam_id=e.id) average_percentage,
        u.full_name author_name""";

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final ExamScoringService scoring;

    public ExamController(JdbcTemplate jdbc, ObjectMapper json, ExamScoringService scoring) { this.jdbc = jdbc; this.json = json; this.scoring = scoring; }

    public record ExamRequest(@NotBlank @Size(max=200) String title, @NotBlank @Size(max=160) String subject,
                              @Min(5) @Max(240) int durationMinutes, @NotNull Instant startsAt, @NotNull Instant endsAt,
                              @NotNull @DecimalMin("0.01") BigDecimal totalMarks, @NotNull @DecimalMin("0") BigDecimal passingMarks,
                              @Min(0) @Max(100) int negativeMarkPercent, boolean showAnswersAfterSubmit,
                              @Min(1) @Max(10) int maxAttempts, boolean randomizeQuestions, boolean randomizeOptions,
                              @Size(max=2000) String description) {
        public ExamRequest(String title, String subject, int durationMinutes, Instant startsAt, Instant endsAt,
                           BigDecimal totalMarks, BigDecimal passingMarks, int negativeMarkPercent, boolean showAnswersAfterSubmit,
                           int maxAttempts, boolean randomizeQuestions, boolean randomizeOptions) {
            this(title, subject, durationMinutes, startsAt, endsAt, totalMarks, passingMarks, negativeMarkPercent,
                    showAnswersAfterSubmit, maxAttempts, randomizeQuestions, randomizeOptions, null);
        }
    }
    public record QuestionRequest(@NotBlank @Size(max=4000) String prompt, @NotBlank String type,
                                  @NotEmpty List<@NotBlank @Size(max=500) String> options,
                                  @NotEmpty List<@NotBlank String> correctAnswers,
                                  @NotNull @DecimalMin("0.01") BigDecimal points) { }
    private record ExamRow(UUID id, String title, String subject, String status, int duration,
                           Instant startsAt, Instant endsAt, BigDecimal total, BigDecimal pass,
                           int negative, int maxAttempts, boolean review) { }

    // ---------------------------------------------------------------- listing & detail

    @GetMapping("/exams")
    public List<Map<String, Object>> exams(@AuthenticationPrincipal PortalPrincipal user) {
        String base = "SELECT " + EXAM_COLUMNS + "," + EXAM_STATS + " FROM exams e JOIN users u ON u.id=e.created_by ";
        if (user.role().equals("TEACHER")) {
            return jdbc.query(base + "WHERE e.created_by=? ORDER BY e.created_at DESC", (rs, n) -> examSummary(rs), user.id());
        }
        if (user.role().equals("ADMIN")) {
            return jdbc.query(base + "ORDER BY e.created_at DESC", (rs, n) -> examSummary(rs));
        }
        return jdbc.query("SELECT DISTINCT e.id,e.title,e.subject,e.duration_minutes,e.starts_at,e.ends_at,e.total_marks FROM exams e JOIN exam_groups eg ON eg.exam_id=e.id JOIN group_members gm ON gm.group_id=eg.group_id WHERE e.status='PUBLISHED' AND gm.student_id=? ORDER BY e.starts_at",
                (rs, n) -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", rs.getObject("id", UUID.class)); map.put("title", rs.getString("title")); map.put("subject", rs.getString("subject"));
                    map.put("durationMinutes", rs.getInt("duration_minutes")); map.put("startsAt", instant(rs.getTimestamp("starts_at")));
                    map.put("endsAt", instant(rs.getTimestamp("ends_at"))); map.put("totalMarks", rs.getBigDecimal("total_marks"));
                    return map;
                }, user.id());
    }

    @GetMapping("/exams/{examId}")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public Map<String, Object> exam(@PathVariable UUID examId, @AuthenticationPrincipal PortalPrincipal user) {
        ownedExam(examId, user);
        Map<String, Object> exam = jdbc.queryForObject("SELECT " + EXAM_COLUMNS + "," + EXAM_STATS + " FROM exams e JOIN users u ON u.id=e.created_by WHERE e.id=?",
                (rs, n) -> examSummary(rs), examId);
        List<Map<String, Object>> questions = jdbc.query("""
                SELECT q.id,q.prompt,q.question_type,q.options::text options,q.correct_answer::text correct,q.points base_points,
                       COALESCE(eq.points_override,q.points) points,eq.position
                FROM exam_questions eq JOIN questions q ON q.id=eq.question_id WHERE eq.exam_id=? ORDER BY eq.position""",
                (rs, n) -> {
                    Map<String, Object> q = new LinkedHashMap<>();
                    q.put("id", rs.getObject("id", UUID.class)); q.put("prompt", rs.getString("prompt")); q.put("type", rs.getString("question_type"));
                    q.put("options", parseList(rs.getString("options"))); q.put("correctAnswers", parseList(rs.getString("correct")));
                    q.put("points", rs.getBigDecimal("points")); q.put("position", rs.getInt("position"));
                    return q;
                }, examId);
        List<Map<String, Object>> groups = jdbc.query("SELECT g.id,g.name,g.description,(SELECT COUNT(*) FROM group_members gm WHERE gm.group_id=g.id) members FROM exam_groups eg JOIN student_groups g ON g.id=eg.group_id WHERE eg.exam_id=? ORDER BY lower(g.name)",
                (rs, n) -> {
                    Map<String, Object> g = new LinkedHashMap<>();
                    g.put("id", rs.getObject("id", UUID.class)); g.put("name", rs.getString("name"));
                    g.put("description", rs.getString("description")); g.put("memberCount", rs.getLong("members"));
                    return g;
                }, examId);
        Map<String, Object> detail = new LinkedHashMap<>(exam);
        detail.put("questions", questions);
        detail.put("groups", groups);
        return detail;
    }

    // ---------------------------------------------------------------- create / update / delete

    @PostMapping("/exams")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public Map<String, Object> createExam(@Valid @RequestBody ExamRequest req, @AuthenticationPrincipal PortalPrincipal user) {
        validateExam(req);
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO exams(id,created_by,title,subject,duration_minutes,starts_at,ends_at,total_marks,passing_marks,negative_mark_percent,show_answers_after_submit,max_attempts,randomize_questions,randomize_options,status,description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,'DRAFT',?)",
                id, user.id(), req.title().trim(), req.subject().trim(), req.durationMinutes(), Timestamp.from(req.startsAt()), Timestamp.from(req.endsAt()), req.totalMarks(), req.passingMarks(), req.negativeMarkPercent(), req.showAnswersAfterSubmit(), req.maxAttempts(), req.randomizeQuestions(), req.randomizeOptions(), clean(req.description()));
        audit(user.id(), "EXAM_CREATE", "EXAM", id.toString());
        return Map.of("id", id, "status", "DRAFT");
    }

    @PutMapping("/exams/{examId}")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public Map<String, Object> updateExam(@PathVariable UUID examId, @Valid @RequestBody ExamRequest req, @AuthenticationPrincipal PortalPrincipal user) {
        ExamRow exam = ownedExam(examId, user);
        if (!exam.status().equals("DRAFT")) throw conflict("Unpublish the exam before editing its settings.");
        validateExam(req);
        jdbc.update("UPDATE exams SET title=?,subject=?,duration_minutes=?,starts_at=?,ends_at=?,total_marks=?,passing_marks=?,negative_mark_percent=?,show_answers_after_submit=?,max_attempts=?,randomize_questions=?,randomize_options=?,description=?,updated_at=now() WHERE id=?",
                req.title().trim(), req.subject().trim(), req.durationMinutes(), Timestamp.from(req.startsAt()), Timestamp.from(req.endsAt()), req.totalMarks(), req.passingMarks(), req.negativeMarkPercent(), req.showAnswersAfterSubmit(), req.maxAttempts(), req.randomizeQuestions(), req.randomizeOptions(), clean(req.description()), examId);
        audit(user.id(), "EXAM_UPDATE", "EXAM", examId.toString());
        return Map.of("id", examId, "status", "DRAFT", "updated", true);
    }

    @DeleteMapping("/exams/{examId}")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public Map<String, Object> deleteExam(@PathVariable UUID examId, @AuthenticationPrincipal PortalPrincipal user) {
        ExamRow exam = ownedExam(examId, user);
        if (!exam.status().equals("DRAFT")) throw conflict("Only draft exams can be deleted. Unpublish it first.");
        Integer attempts = jdbc.queryForObject("SELECT COUNT(*) FROM attempts WHERE exam_id=?", Integer.class, examId);
        if (attempts != null && attempts > 0) throw conflict("This exam already has student attempts and cannot be deleted.");
        jdbc.update("DELETE FROM exams WHERE id=?", examId);
        audit(user.id(), "EXAM_DELETE", "EXAM", examId.toString());
        return Map.of("id", examId, "deleted", true);
    }

    @PostMapping("/exams/{examId}/questions")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public Map<String, Object> addQuestion(@PathVariable UUID examId, @Valid @RequestBody QuestionRequest req,
                                          @AuthenticationPrincipal PortalPrincipal user) {
        ExamRow exam = ownedExam(examId, user);
        if (!exam.status().equals("DRAFT")) throw conflict("Questions can only be added to a draft exam.");
        String type = req.type().trim().toUpperCase(Locale.ROOT);
        List<String> options = trimmed(req.options());
        List<String> correct = trimmed(req.correctAnswers());
        validateQuestion(type, options, correct);
        UUID questionId = UUID.randomUUID();
        jdbc.update("INSERT INTO questions(id,author_id,prompt,question_type,options,correct_answer,points) VALUES (?,?,?,?,?::jsonb,?::jsonb,?)",
                questionId, user.id(), req.prompt().trim(), type, stringify(options), stringify(correct), req.points());
        Integer pos = jdbc.queryForObject("SELECT COALESCE(MAX(position),-1)+1 FROM exam_questions WHERE exam_id=?", Integer.class, examId);
        jdbc.update("INSERT INTO exam_questions(exam_id,question_id,position) VALUES (?,?,?)", examId, questionId, pos);
        audit(user.id(), "QUESTION_CREATE", "QUESTION", questionId.toString());
        return Map.of("id", questionId, "position", pos);
    }

    static void validateQuestion(String type, List<String> options, List<String> correct) {
        if (!Set.of("MCQ", "MULTI_SELECT", "TRUE_FALSE").contains(type)) throw bad("Question type must be MCQ, MULTI_SELECT, or TRUE_FALSE.");
        if (type.equals("TRUE_FALSE") && !options.equals(List.of("True", "False"))) throw bad("True/False questions must have True and False options.");
        if (!type.equals("TRUE_FALSE") && (options.size() < 2 || options.size() > 6)) throw bad("Multiple-choice questions need 2 to 6 options.");
        if (new HashSet<>(options).size() != options.size()) throw bad("Each option must be different.");
        if (new HashSet<>(correct).size() != correct.size() || !options.containsAll(correct)) throw bad("Every correct answer must match one of the options exactly.");
        if (!type.equals("MULTI_SELECT") && correct.size() != 1) throw bad("Single-choice and True/False questions need exactly one correct answer.");
        if (type.equals("MULTI_SELECT") && correct.isEmpty()) throw bad("Choose at least one correct answer.");
    }

    // ---------------------------------------------------------------- publishing

    @PostMapping("/exams/{examId}/publish")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public Map<String, Object> publish(@PathVariable UUID examId, @AuthenticationPrincipal PortalPrincipal user) {
        ExamRow exam = ownedExam(examId, user);
        if (!exam.status().equals("DRAFT")) throw conflict("Only a draft exam can be published.");
        BigDecimal sum = jdbc.queryForObject("SELECT COALESCE(SUM(COALESCE(eq.points_override,q.points)),0) FROM exam_questions eq JOIN questions q ON q.id=eq.question_id WHERE eq.exam_id=?", BigDecimal.class, examId);
        if (sum == null || sum.signum() <= 0) throw bad("Add at least one question before publishing.");
        if (sum.compareTo(exam.total()) != 0) throw bad("Question marks add up to " + sum.stripTrailingZeros().toPlainString() + " but the exam total is " + exam.total().stripTrailingZeros().toPlainString() + ". Make them equal before publishing.");
        Integer assigned = jdbc.queryForObject("SELECT COUNT(*) FROM exam_groups WHERE exam_id=?", Integer.class, examId);
        if (assigned == null || assigned == 0) throw bad("Assign the exam to at least one student group before publishing.");
        if (exam.endsAt() != null && !exam.endsAt().isAfter(Instant.now())) throw bad("The exam window has already ended. Move the end time into the future first.");
        jdbc.update("UPDATE exams SET status='PUBLISHED',updated_at=now() WHERE id=?", examId);
        audit(user.id(), "EXAM_PUBLISH", "EXAM", examId.toString());
        return Map.of("id", examId, "status", "PUBLISHED");
    }

    @PostMapping("/exams/{examId}/unpublish")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public Map<String, Object> unpublish(@PathVariable UUID examId, @AuthenticationPrincipal PortalPrincipal user) {
        ownedExam(examId, user);
        int n = jdbc.update("UPDATE exams SET status='DRAFT',updated_at=now() WHERE id=? AND status='PUBLISHED' AND NOT EXISTS(SELECT 1 FROM attempts WHERE exam_id=? AND status IN ('IN_PROGRESS','SUBMITTED','TIMED_OUT'))", examId, examId);
        if (n == 0) throw conflict("This exam cannot be unpublished after a student has started it.");
        audit(user.id(), "EXAM_UNPUBLISH", "EXAM", examId.toString());
        return Map.of("id", examId, "status", "DRAFT");
    }

    // ---------------------------------------------------------------- results

    @GetMapping("/results")
    @PreAuthorize("hasAnyRole('STUDENT','TEACHER','ADMIN')")
    public List<Map<String, Object>> results(@AuthenticationPrincipal PortalPrincipal user) {
        String select = "SELECT r.id,r.attempt_id,a.exam_id,a.status attempt_status,e.title,e.subject,r.score,r.max_score,r.percentage,r.passed,r.graded_at,u.full_name student_name,u.email student_email FROM results r JOIN attempts a ON a.id=r.attempt_id JOIN exams e ON e.id=a.exam_id JOIN users u ON u.id=a.student_id ";
        return switch (user.role()) {
            case "ADMIN" -> jdbc.query(select + "ORDER BY r.graded_at DESC", (rs, n) -> resultMap(rs));
            case "TEACHER" -> jdbc.query(select + "WHERE e.created_by=? ORDER BY r.graded_at DESC", (rs, n) -> resultMap(rs), user.id());
            default -> jdbc.query(select + "WHERE a.student_id=? ORDER BY r.graded_at DESC", (rs, n) -> resultMap(rs), user.id());
        };
    }

    @GetMapping({"/reports/exams/{examId}/results.csv", "/reports/exams/{examId}/csv"})
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<String> reportCsv(@PathVariable UUID examId, @AuthenticationPrincipal PortalPrincipal user) {
        ExamRow exam = ownedExam(examId, user);
        List<Map<String, Object>> rows = jdbc.query("SELECT u.full_name,u.email,a.attempt_number,a.status,r.score,r.max_score,r.percentage,r.passed,r.graded_at FROM results r JOIN attempts a ON a.id=r.attempt_id JOIN users u ON u.id=a.student_id WHERE a.exam_id=? ORDER BY lower(u.full_name),a.attempt_number",
                (rs, n) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("name", rs.getString("full_name")); m.put("email", rs.getString("email")); m.put("attempt", rs.getInt("attempt_number"));
                    m.put("status", rs.getString("status")); m.put("score", rs.getBigDecimal("score")); m.put("max", rs.getBigDecimal("max_score"));
                    m.put("percentage", rs.getBigDecimal("percentage")); m.put("passed", rs.getBoolean("passed")); m.put("date", rs.getTimestamp("graded_at").toInstant());
                    return m;
                }, examId);
        StringBuilder csv = new StringBuilder("Name,Email,Attempt,Status,Score,Maximum,Percentage,Result,Submitted at\r\n");
        for (var r : rows) {
            csv.append(csv(r.get("name"))).append(',').append(csv(r.get("email"))).append(',').append(r.get("attempt")).append(',')
               .append(r.get("status")).append(',').append(r.get("score")).append(',').append(r.get("max")).append(',')
               .append(r.get("percentage")).append(',').append(Boolean.TRUE.equals(r.get("passed")) ? "PASS" : "FAIL").append(',')
               .append(r.get("date")).append("\r\n");
        }
        String filename = exam.title().replaceAll("[^A-Za-z0-9]+", "-").replaceAll("(^-|-$)", "").toLowerCase(Locale.ROOT);
        if (filename.isBlank()) filename = "exam";
        return ResponseEntity.ok().header("Content-Type", "text/csv; charset=utf-8")
                .header("Content-Disposition", "attachment; filename=" + filename + "-results.csv").body(csv.toString());
    }

    // ---------------------------------------------------------------- helpers

    private Map<String, Object> examSummary(java.sql.ResultSet rs) throws java.sql.SQLException {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", rs.getObject("id", UUID.class));
        map.put("title", rs.getString("title"));
        map.put("subject", rs.getString("subject"));
        map.put("description", rs.getString("description"));
        map.put("status", rs.getString("status"));
        map.put("durationMinutes", rs.getInt("duration_minutes"));
        map.put("startsAt", instant(rs.getTimestamp("starts_at")));
        map.put("endsAt", instant(rs.getTimestamp("ends_at")));
        map.put("totalMarks", rs.getBigDecimal("total_marks"));
        map.put("passingMarks", rs.getBigDecimal("passing_marks"));
        map.put("negativeMarkPercent", rs.getInt("negative_mark_percent"));
        map.put("maxAttempts", rs.getInt("max_attempts"));
        map.put("showAnswersAfterSubmit", rs.getBoolean("show_answers_after_submit"));
        map.put("randomizeQuestions", rs.getBoolean("randomize_questions"));
        map.put("randomizeOptions", rs.getBoolean("randomize_options"));
        map.put("createdAt", instant(rs.getTimestamp("created_at")));
        map.put("authorName", rs.getString("author_name"));
        map.put("questionCount", rs.getInt("question_count"));
        map.put("questionMarks", rs.getBigDecimal("question_marks"));
        map.put("groupCount", rs.getInt("group_count"));
        map.put("studentCount", rs.getInt("student_count"));
        map.put("attemptCount", rs.getInt("attempt_count"));
        map.put("submittedCount", rs.getInt("submitted_count"));
        map.put("averagePercentage", rs.getBigDecimal("average_percentage"));
        return map;
    }

    private Map<String, Object> resultMap(java.sql.ResultSet rs) throws java.sql.SQLException {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", rs.getObject("id", UUID.class));
        r.put("attemptId", rs.getObject("attempt_id", UUID.class));
        r.put("examId", rs.getObject("exam_id", UUID.class));
        r.put("examTitle", rs.getString("title"));
        r.put("subject", rs.getString("subject"));
        r.put("status", rs.getString("attempt_status"));
        r.put("score", rs.getBigDecimal("score"));
        r.put("maxScore", rs.getBigDecimal("max_score"));
        r.put("percentage", rs.getBigDecimal("percentage"));
        r.put("passed", rs.getBoolean("passed"));
        r.put("gradedAt", rs.getTimestamp("graded_at").toInstant());
        r.put("studentName", rs.getString("student_name"));
        r.put("studentEmail", rs.getString("student_email"));
        return r;
    }

    private ExamRow ownedExam(UUID id, PortalPrincipal user) {
        ExamRow e = exam(id);
        if (!user.role().equals("ADMIN")) {
            Integer owned = jdbc.queryForObject("SELECT COUNT(*) FROM exams WHERE id=? AND created_by=?", Integer.class, id, user.id());
            if (owned == null || owned != 1) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot manage this exam.");
        }
        return e;
    }

    private ExamRow exam(UUID id) {
        var rows = jdbc.query("SELECT id,title,subject,status,duration_minutes,starts_at,ends_at,total_marks,passing_marks,negative_mark_percent,max_attempts,show_answers_after_submit FROM exams WHERE id=?",
                (rs, n) -> new ExamRow(rs.getObject("id", UUID.class), rs.getString("title"), rs.getString("subject"), rs.getString("status"), rs.getInt("duration_minutes"), instant(rs.getTimestamp("starts_at")), instant(rs.getTimestamp("ends_at")), rs.getBigDecimal("total_marks"), rs.getBigDecimal("passing_marks"), rs.getInt("negative_mark_percent"), rs.getInt("max_attempts"), rs.getBoolean("show_answers_after_submit")), id);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Exam not found.");
        return rows.get(0);
    }

    private void validateExam(ExamRequest e) {
        if (!e.startsAt().isBefore(e.endsAt())) throw bad("The exam end time must be after the start time.");
        if (e.passingMarks().compareTo(e.totalMarks()) > 0) throw bad("Passing marks cannot be more than total marks.");
    }

    private void audit(UUID actor, String action, String type, String entity) {
        jdbc.update("INSERT INTO audit_log(actor_id,action,entity_type,entity_id) VALUES (?,?,?,?)", actor, action, type, entity);
    }

    private String stringify(Object value) { try { return json.writeValueAsString(value); } catch (JsonProcessingException e) { throw new IllegalArgumentException("Invalid JSON data.", e); } }
    private List<String> parseList(String value) {
        try { return json.readValue(value, new TypeReference<List<String>>() { }); }
        catch (Exception e) {
            try { return List.of(json.readValue(value, String.class)); } catch (Exception ignored) { return List.of(); }
        }
    }
    private static List<String> trimmed(List<String> values) { List<String> out = new ArrayList<>(); for (String v : values) out.add(v.trim()); return out; }
    private static String clean(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    private Instant instant(Timestamp value) { return value == null ? null : value.toInstant(); }
    private static ResponseStatusException bad(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
    private static ResponseStatusException conflict(String message) { return new ResponseStatusException(HttpStatus.CONFLICT, message); }
    private String csv(Object value) { String s = String.valueOf(value); return "\"" + s.replace("\"", "\"\"") + "\""; }
}
