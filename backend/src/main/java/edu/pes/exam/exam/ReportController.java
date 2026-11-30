package edu.pes.exam.exam;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import edu.pes.exam.security.PortalPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Exam analytics for teachers and administrators. */
@RestController
@RequestMapping("/api/reports")
@PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
public class ReportController {
    private final JdbcTemplate jdbc;
    public ReportController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping("/exams/{examId}")
    public Map<String, Object> examReport(@PathVariable UUID examId, @AuthenticationPrincipal PortalPrincipal user) {
        Integer owned = jdbc.queryForObject("SELECT COUNT(*) FROM exams WHERE id=? AND (?='ADMIN' OR created_by=?)", Integer.class, examId, user.role(), user.id());
        if (owned == null || owned == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Exam not found.");

        Map<String, Object> report = new LinkedHashMap<>(jdbc.queryForObject(
                "SELECT COUNT(r.id) attempts,COALESCE(AVG(r.score),0) average,COALESCE(MAX(r.score),0) highest,COALESCE(MIN(r.score),0) lowest,COALESCE(100.0*AVG(CASE WHEN r.passed THEN 1.0 ELSE 0.0 END),0) pass_percentage,COALESCE(AVG(r.percentage),0) average_percentage,COUNT(*) FILTER (WHERE r.passed) passed_count FROM results r JOIN attempts a ON a.id=r.attempt_id WHERE a.exam_id=?",
                (rs, n) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("attempts", rs.getLong("attempts"));
                    m.put("average", scale(rs.getBigDecimal("average")));
                    m.put("highest", scale(rs.getBigDecimal("highest")));
                    m.put("lowest", scale(rs.getBigDecimal("lowest")));
                    m.put("passPercentage", scale(rs.getBigDecimal("pass_percentage")));
                    m.put("averagePercentage", scale(rs.getBigDecimal("average_percentage")));
                    m.put("passedCount", rs.getLong("passed_count"));
                    return m;
                }, examId));

        report.put("exam", jdbc.queryForObject("SELECT title,subject,status,total_marks,passing_marks,(SELECT COUNT(DISTINCT gm.student_id) FROM exam_groups eg JOIN group_members gm ON gm.group_id=eg.group_id WHERE eg.exam_id=e.id) eligible,(SELECT COUNT(*) FROM attempts a WHERE a.exam_id=e.id AND a.status='IN_PROGRESS') in_progress FROM exams e WHERE id=?",
                (rs, n) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("title", rs.getString("title"));
                    m.put("subject", rs.getString("subject"));
                    m.put("status", rs.getString("status"));
                    m.put("totalMarks", rs.getBigDecimal("total_marks"));
                    m.put("passingMarks", rs.getBigDecimal("passing_marks"));
                    m.put("eligibleStudents", rs.getLong("eligible"));
                    m.put("inProgress", rs.getLong("in_progress"));
                    return m;
                }, examId));

        report.put("students", jdbc.query("""
                SELECT u.full_name,u.email,a.attempt_number,a.status,a.started_at,a.submitted_at,r.score,r.max_score,r.percentage,r.passed
                FROM results r JOIN attempts a ON a.id=r.attempt_id JOIN users u ON u.id=a.student_id
                WHERE a.exam_id=? ORDER BY r.percentage DESC,lower(u.full_name)""",
                (rs, n) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("name", rs.getString("full_name"));
                    m.put("email", rs.getString("email"));
                    m.put("attempt", rs.getInt("attempt_number"));
                    m.put("status", rs.getString("status"));
                    m.put("startedAt", rs.getTimestamp("started_at").toInstant());
                    m.put("submittedAt", rs.getTimestamp("submitted_at") == null ? null : rs.getTimestamp("submitted_at").toInstant());
                    m.put("score", rs.getBigDecimal("score"));
                    m.put("maxScore", rs.getBigDecimal("max_score"));
                    m.put("percentage", rs.getBigDecimal("percentage"));
                    m.put("passed", rs.getBoolean("passed"));
                    return m;
                }, examId));

        List<Map<String, Object>> buckets = jdbc.query("""
                SELECT b.bucket,COUNT(r.id) total FROM generate_series(0,9) AS b(bucket)
                LEFT JOIN (SELECT r.id,LEAST(FLOOR(r.percentage/10),9)::int bucket FROM results r JOIN attempts a ON a.id=r.attempt_id WHERE a.exam_id=?) r ON r.bucket=b.bucket
                GROUP BY b.bucket ORDER BY b.bucket""",
                (rs, n) -> Map.<String, Object>of("label", (rs.getInt("bucket") * 10) + "–" + (rs.getInt("bucket") == 9 ? 100 : rs.getInt("bucket") * 10 + 9), "count", rs.getLong("total")), examId);
        report.put("distribution", buckets);

        report.put("questions", jdbc.query("""
                SELECT q.prompt,eq.position,
                       COUNT(aa.id) FILTER (WHERE aa.answer IS NOT NULL) answered,
                       COUNT(aa.id) FILTER (WHERE aa.is_correct) correct
                FROM exam_questions eq JOIN questions q ON q.id=eq.question_id
                LEFT JOIN attempts a ON a.exam_id=eq.exam_id AND a.status IN ('SUBMITTED','TIMED_OUT')
                LEFT JOIN attempt_answers aa ON aa.attempt_id=a.id AND aa.question_id=q.id
                WHERE eq.exam_id=? GROUP BY q.id,q.prompt,eq.position ORDER BY eq.position""",
                (rs, n) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("number", rs.getInt("position") + 1);
                    m.put("prompt", rs.getString("prompt"));
                    m.put("answered", rs.getLong("answered"));
                    m.put("correct", rs.getLong("correct"));
                    return m;
                }, examId));
        return report;
    }

    private static BigDecimal scale(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value.setScale(2, java.math.RoundingMode.HALF_UP);
    }
}
