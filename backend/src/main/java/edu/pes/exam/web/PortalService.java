package edu.pes.exam.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Student exam workflow: list assigned exams, start/resume attempts, autosave, submit and view results. */
@Service
public class PortalService {
    static final long GRACE_SECONDS = 10;
    private static final String ATTEMPT_SQL = """
        SELECT a.id,a.exam_id,a.student_id,a.attempt_number,a.status,a.started_at,a.submitted_at,
               e.title,e.subject,e.duration_minutes,e.ends_at,e.negative_mark_percent,
               e.negative_mark_percent::numeric / 100 AS negative_marking,e.passing_marks,
               e.randomize_questions,e.randomize_options,e.show_answers_after_submit
        FROM attempts a JOIN exams e ON e.id=a.exam_id
        WHERE a.id=? AND a.student_id=?""";

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final AnswerGrader grader;

    public PortalService(JdbcTemplate jdbc, ObjectMapper json, AnswerGrader grader) {
        this.jdbc = jdbc; this.json = json; this.grader = grader;
    }

    public Map<String, List<Map<String, Object>>> exams(UUID studentId) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
            SELECT e.id::text AS id,e.title,e.subject,e.description,e.starts_at,e.ends_at,e.duration_minutes,
                   e.total_marks,e.passing_marks,e.max_attempts,e.negative_mark_percent,
                   (SELECT count(*) FROM exam_questions eq WHERE eq.exam_id=e.id) AS question_count,
                   (SELECT a.id::text FROM attempts a WHERE a.exam_id=e.id AND a.student_id=? AND a.status='IN_PROGRESS' ORDER BY a.attempt_number DESC LIMIT 1) AS active_attempt,
                   (SELECT a.id::text FROM attempts a WHERE a.exam_id=e.id AND a.student_id=? AND a.status IN ('SUBMITTED','TIMED_OUT') ORDER BY a.attempt_number DESC LIMIT 1) AS latest_attempt,
                   (SELECT count(*) FROM attempts a WHERE a.exam_id=e.id AND a.student_id=?) AS attempt_count
            FROM exams e
            WHERE e.status='PUBLISHED'
              AND EXISTS(SELECT 1 FROM exam_groups eg JOIN group_members gm ON gm.group_id=eg.group_id WHERE eg.exam_id=e.id AND gm.student_id=?)
              AND (e.ends_at IS NULL OR e.ends_at>now()
                   OR EXISTS(SELECT 1 FROM attempts done WHERE done.exam_id=e.id AND done.student_id=? AND done.status IN ('SUBMITTED','TIMED_OUT')))
            ORDER BY e.starts_at NULLS FIRST,e.title
            """, studentId, studentId, studentId, studentId, studentId);
        Instant now = databaseNow();
        var upcoming = new ArrayList<Map<String, Object>>();
        var available = new ArrayList<Map<String, Object>>();
        var completed = new ArrayList<Map<String, Object>>();
        for (var row : rows) {
            Instant startsAt = Times.instant(row.get("starts_at"));
            Instant endsAt = Times.instant(row.get("ends_at"));
            int used = number(row.get("attempt_count")).intValue();
            int max = number(row.get("max_attempts")).intValue();
            boolean open = (startsAt == null || !now.isBefore(startsAt)) && (endsAt == null || now.isBefore(endsAt));
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", row.get("id"));
            item.put("title", row.get("title"));
            item.put("subject", row.get("subject"));
            item.put("description", row.get("description"));
            item.put("startsAt", Times.iso(startsAt));
            item.put("endsAt", Times.iso(endsAt));
            item.put("durationMinutes", row.get("duration_minutes"));
            item.put("totalMarks", row.get("total_marks"));
            item.put("passingMarks", row.get("passing_marks"));
            item.put("negativeMarkPercent", row.get("negative_mark_percent"));
            item.put("questionCount", number(row.get("question_count")).intValue());
            item.put("maxAttempts", max);
            item.put("attemptsUsed", used);
            item.put("activeAttempt", row.get("active_attempt"));
            item.put("latestAttempt", row.get("latest_attempt"));
            item.put("canRetake", row.get("latest_attempt") != null && used < max && open);
            if (row.get("active_attempt") != null) {
                item.put("status", "IN_PROGRESS");
                available.add(item);
            } else if (row.get("latest_attempt") != null) {
                item.put("status", "COMPLETED");
                item.put("latestResult", resultSummary(UUID.fromString(String.valueOf(row.get("latest_attempt")))));
                completed.add(item);
            } else if (startsAt != null && now.isBefore(startsAt)) {
                item.put("status", "UPCOMING");
                upcoming.add(item);
            } else {
                item.put("status", "AVAILABLE");
                available.add(item);
            }
        }
        Map<String, List<Map<String, Object>>> groups = new LinkedHashMap<>();
        groups.put("upcoming", upcoming);
        groups.put("available", available);
        groups.put("completed", completed);
        return groups;
    }

    @Transactional
    public Map<String, Object> start(UUID studentId, UUID examId) {
        // Lock only this student's exam slot so starts for different students remain concurrent.
        jdbc.queryForObject("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", (rs, rowNum) -> Boolean.TRUE, examId + ":" + studentId);
        List<Map<String, Object>> exams = jdbc.queryForList("SELECT id,status,starts_at,ends_at,duration_minutes,max_attempts FROM exams WHERE id=?", examId);
        if (exams.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Exam not found.");
        Map<String, Object> exam = exams.get(0);
        if (!"PUBLISHED".equals(exam.get("status"))) throw new ResponseStatusException(HttpStatus.CONFLICT, "This exam is not available.");
        Long assigned = jdbc.queryForObject("SELECT count(*) FROM exam_groups eg JOIN group_members gm ON gm.group_id=eg.group_id WHERE eg.exam_id=? AND gm.student_id=?", Long.class, examId, studentId);
        if (assigned == null || assigned == 0) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This exam is not assigned to your account.");
        List<Map<String, Object>> active = jdbc.queryForList("SELECT id::text AS id FROM attempts WHERE exam_id=? AND student_id=? AND status='IN_PROGRESS' ORDER BY attempt_number DESC LIMIT 1", examId, studentId);
        if (!active.isEmpty()) return attempt(studentId, UUID.fromString(String.valueOf(active.get(0).get("id"))));
        Instant now = databaseNow();
        Instant start = Times.instant(exam.get("starts_at"));
        Instant end = Times.instant(exam.get("ends_at"));
        if (start != null && now.isBefore(start)) throw new ResponseStatusException(HttpStatus.CONFLICT, "This exam has not started yet.");
        if (end != null && !now.isBefore(end)) throw new ResponseStatusException(HttpStatus.CONFLICT, "This exam has ended.");
        Integer questions = jdbc.queryForObject("SELECT count(*) FROM exam_questions WHERE exam_id=?", Integer.class, examId);
        if (questions == null || questions == 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "This exam has no questions yet.");
        Integer count = jdbc.queryForObject("SELECT count(*) FROM attempts WHERE exam_id=? AND student_id=?", Integer.class, examId, studentId);
        int used = count == null ? 0 : count;
        if (used >= number(exam.get("max_attempts")).intValue()) throw new ResponseStatusException(HttpStatus.CONFLICT, "You have used all of your attempts for this exam.");
        UUID attemptId = jdbc.queryForObject("INSERT INTO attempts(exam_id,student_id,attempt_number) VALUES (?,?,?) RETURNING id", UUID.class,
                examId, studentId, used + 1);
        audit(studentId, "EXAM_START", "ATTEMPT", String.valueOf(attemptId));
        return attempt(studentId, attemptId);
    }

    @Transactional
    public Map<String, Object> attempt(UUID studentId, UUID attemptId) {
        expireIfNecessary(attemptId, studentId);
        Map<String, Object> a = ownedAttempt(studentId, attemptId);
        List<Map<String, Object>> rows = jdbc.queryForList("""
            SELECT q.id::text AS id,q.prompt,q.question_type,q.options::text AS options,
                   COALESCE(eq.points_override,q.points) AS points,aa.answer::text AS answer,
                   COALESCE(aa.marked_for_review,FALSE) AS marked_for_review
            FROM attempts a JOIN exam_questions eq ON eq.exam_id=a.exam_id
            JOIN questions q ON q.id=eq.question_id
            LEFT JOIN attempt_answers aa ON aa.attempt_id=a.id AND aa.question_id=q.id
            WHERE a.id=? ORDER BY eq.position
            """, attemptId);
        boolean shuffleOptions = Boolean.TRUE.equals(a.get("randomize_options"));
        List<Map<String, Object>> questions = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            Map<String, Object> question = new LinkedHashMap<>();
            String questionId = String.valueOf(row.get("id"));
            Object options = sanitizeOptions(parseJson(row.get("options")));
            if (shuffleOptions && options instanceof List<?> list) {
                List<Object> copy = new ArrayList<>(list);
                Collections.shuffle(copy, new Random(attemptId.hashCode() ^ questionId.hashCode()));
                options = copy;
            }
            question.put("id", questionId);
            question.put("prompt", row.get("prompt"));
            question.put("type", row.get("question_type"));
            question.put("options", options);
            question.put("points", row.get("points"));
            question.put("answer", answerList(row.get("answer")));
            question.put("markedForReview", Boolean.TRUE.equals(row.get("marked_for_review")));
            questions.add(question);
        }
        if (Boolean.TRUE.equals(a.get("randomize_questions"))) Collections.shuffle(questions, new Random(attemptId.hashCode()));
        Instant now = databaseNow();
        Instant deadline = deadline(a);
        var view = new LinkedHashMap<String, Object>();
        view.put("id", attemptId.toString());
        view.put("examId", String.valueOf(a.get("exam_id")));
        view.put("examTitle", a.get("title"));
        view.put("subject", a.get("subject"));
        view.put("status", a.get("status"));
        view.put("attemptNumber", a.get("attempt_number"));
        view.put("durationMinutes", a.get("duration_minutes"));
        view.put("negativeMarkPercent", a.get("negative_mark_percent"));
        view.put("startedAt", Times.iso(a.get("started_at")));
        view.put("deadline", deadline.toString());
        view.put("serverTime", now.toString());
        view.put("remainingSeconds", Math.max(0, deadline.getEpochSecond() - now.getEpochSecond()));
        view.put("questions", questions);
        if (!"IN_PROGRESS".equals(a.get("status"))) view.put("result", resultFor(studentId, attemptId));
        return view;
    }

    @Transactional
    public Map<String, Object> saveAnswer(UUID studentId, UUID attemptId, UUID questionId, AnswerRequest request) {
        Map<String, Object> a = ownedAttempt(studentId, attemptId);
        ensureAnswerWindow(a);
        Integer linked = jdbc.queryForObject("SELECT count(*) FROM exam_questions WHERE exam_id=? AND question_id=?", Integer.class, a.get("exam_id"), questionId);
        if (linked == null || linked == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Question is not part of this attempt.");
        List<String> answer = normaliseAnswer(request == null ? null : request.answer());
        String stored = answer.isEmpty() ? null : writeJson(answer);
        boolean marked = request != null && request.markedForReview();
        jdbc.update("""
            INSERT INTO attempt_answers(attempt_id,question_id,answer,marked_for_review,saved_at)
            VALUES (?,?,CAST(? AS jsonb),?,now())
            ON CONFLICT (attempt_id,question_id) DO UPDATE SET answer=EXCLUDED.answer,
              marked_for_review=EXCLUDED.marked_for_review,saved_at=now()
            """, attemptId, questionId, stored, marked);
        return Map.of("saved", true, "savedAt", databaseNow().toString());
    }

    @Transactional
    public Map<String, Object> submit(UUID studentId, UUID attemptId) {
        List<Map<String, Object>> rows = jdbc.queryForList(ATTEMPT_SQL + " FOR UPDATE OF a", attemptId, studentId);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Attempt not found.");
        Map<String, Object> a = rows.get(0);
        if (!"IN_PROGRESS".equals(a.get("status"))) return resultFor(studentId, attemptId);
        Map<String, Object> result = gradeLocked(studentId, attemptId, a, databaseNow());
        audit(studentId, "EXAM_SUBMIT", "ATTEMPT", attemptId.toString());
        return result;
    }

    @Transactional
    public Map<String, Object> result(UUID studentId, UUID attemptId) {
        expireIfNecessary(attemptId, studentId);
        Map<String, Object> a = ownedAttempt(studentId, attemptId);
        if ("IN_PROGRESS".equals(a.get("status"))) throw new ResponseStatusException(HttpStatus.CONFLICT, "This attempt has not been submitted yet.");
        return resultFor(studentId, attemptId);
    }

    @Transactional
    public void expireIfNecessary(UUID attemptId, UUID studentId) {
        List<Map<String, Object>> rows = jdbc.queryForList(ATTEMPT_SQL + " AND a.status='IN_PROGRESS' FOR UPDATE OF a", attemptId, studentId);
        if (!rows.isEmpty()) {
            Map<String, Object> a = rows.get(0);
            Instant now = databaseNow();
            if (!now.isBefore(deadline(a))) gradeLocked(studentId, attemptId, a, now);
        }
    }

    private Map<String, Object> gradeLocked(UUID studentId, UUID attemptId, Map<String, Object> a, Instant now) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
            SELECT q.id::text AS question_id,q.correct_answer::text AS correct_answer,
                   COALESCE(eq.points_override,q.points) AS points,aa.answer::text AS answer
            FROM exam_questions eq JOIN questions q ON q.id=eq.question_id
            LEFT JOIN attempt_answers aa ON aa.attempt_id=? AND aa.question_id=q.id
            WHERE eq.exam_id=? ORDER BY eq.position
            """, attemptId, a.get("exam_id"));
        var submissions = new ArrayList<AnswerGrader.QuestionSubmission>();
        var answerUpdates = new ArrayList<Object[]>();
        for (Map<String, Object> row : rows) {
            BigDecimal points = decimal(row.get("points"));
            String answer = row.get("answer") == null ? null : String.valueOf(row.get("answer"));
            String correctAnswer = String.valueOf(row.get("correct_answer"));
            submissions.add(new AnswerGrader.QuestionSubmission(points, answer, correctAnswer));
            if (grader.isAnswered(answer)) {
                boolean correct = grader.isCorrect(answer, correctAnswer);
                answerUpdates.add(new Object[]{correct, correct ? points : BigDecimal.ZERO, attemptId, UUID.fromString(String.valueOf(row.get("question_id")))});
            }
        }
        if (!answerUpdates.isEmpty()) jdbc.batchUpdate("UPDATE attempt_answers SET is_correct=?,awarded_points=? WHERE attempt_id=? AND question_id=?", answerUpdates);
        AnswerGrader.Grade grade;
        try { grade = grader.grade(submissions, decimal(a.get("negative_marking")), decimal(a.get("passing_marks"))); }
        catch (IllegalArgumentException ex) { throw new ResponseStatusException(HttpStatus.CONFLICT, "This exam has no questions."); }
        Instant deadline = deadline(a);
        Instant submittedAt = now.isAfter(deadline) ? deadline : now;
        String status = now.isBefore(deadline) ? "SUBMITTED" : "TIMED_OUT";
        Instant started = Times.instant(a.get("started_at"));
        if (started != null && submittedAt.isBefore(started)) submittedAt = started;
        jdbc.update("UPDATE attempts SET status=?,submitted_at=? WHERE id=?", status, java.sql.Timestamp.from(submittedAt), attemptId);
        jdbc.update("INSERT INTO results(attempt_id,score,max_score,passed,graded_at) VALUES (?,?,?,?,?) ON CONFLICT (attempt_id) DO NOTHING",
                attemptId, grade.score(), grade.maxScore(), grade.passed(), java.sql.Timestamp.from(now));
        return resultFor(studentId, attemptId);
    }

    private Map<String, Object> resultSummary(UUID attemptId) {
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT score,max_score,percentage,passed FROM results WHERE attempt_id=?", attemptId);
        if (rows.isEmpty()) return null;
        Map<String, Object> row = rows.get(0), output = new LinkedHashMap<>();
        output.put("score", row.get("score"));
        output.put("maxScore", row.get("max_score"));
        output.put("percentage", row.get("percentage"));
        output.put("passed", row.get("passed"));
        return output;
    }

    private Map<String, Object> resultFor(UUID studentId, UUID attemptId) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
            SELECT r.score,r.max_score,r.percentage,r.passed,r.graded_at,a.status,a.started_at,a.submitted_at,a.exam_id,
                   e.title,e.subject,e.passing_marks,e.show_answers_after_submit,e.negative_mark_percent
            FROM results r JOIN attempts a ON a.id=r.attempt_id JOIN exams e ON e.id=a.exam_id
            WHERE r.attempt_id=? AND a.student_id=?""", attemptId, studentId);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.CONFLICT, "This attempt has not been submitted yet.");
        Map<String, Object> row = rows.get(0);
        var output = new LinkedHashMap<String, Object>();
        output.put("attemptId", attemptId.toString());
        output.put("examId", String.valueOf(row.get("exam_id")));
        output.put("examTitle", row.get("title"));
        output.put("subject", row.get("subject"));
        output.put("status", row.get("status"));
        output.put("score", row.get("score"));
        output.put("maxScore", row.get("max_score"));
        output.put("percentage", row.get("percentage"));
        output.put("passed", row.get("passed"));
        output.put("passingMarks", row.get("passing_marks"));
        output.put("negativeMarkPercent", row.get("negative_mark_percent"));
        output.put("startedAt", Times.iso(row.get("started_at")));
        output.put("submittedAt", Times.iso(row.get("submitted_at")));
        output.put("gradedAt", Times.iso(row.get("graded_at")));

        List<Map<String, Object>> review = jdbc.queryForList("""
            SELECT q.id::text AS question_id,q.prompt,q.question_type,q.options::text AS options,q.correct_answer::text AS correct_answer,
                   COALESCE(eq.points_override,q.points) AS points,aa.answer::text AS answer,aa.is_correct,aa.awarded_points
            FROM attempts a JOIN exam_questions eq ON eq.exam_id=a.exam_id JOIN questions q ON q.id=eq.question_id
            LEFT JOIN attempt_answers aa ON aa.attempt_id=a.id AND aa.question_id=q.id
            WHERE a.id=? ORDER BY eq.position""", attemptId);
        int answered = 0, correct = 0;
        for (var q : review) {
            if (grader.isAnswered(q.get("answer") == null ? null : String.valueOf(q.get("answer")))) answered++;
            if (Boolean.TRUE.equals(q.get("is_correct"))) correct++;
        }
        output.put("questionCount", review.size());
        output.put("answeredCount", answered);
        output.put("correctCount", correct);
        boolean showAnswers = Boolean.TRUE.equals(row.get("show_answers_after_submit"));
        output.put("showAnswers", showAnswers);
        if (showAnswers) {
            List<Map<String, Object>> questions = new ArrayList<>();
            for (var q : review) {
                Map<String, Object> item = new LinkedHashMap<>();
                List<String> given = answerList(q.get("answer"));
                item.put("id", q.get("question_id"));
                item.put("prompt", q.get("prompt"));
                item.put("type", q.get("question_type"));
                item.put("options", sanitizeOptions(parseJson(q.get("options"))));
                item.put("points", q.get("points"));
                item.put("answer", given);
                item.put("correctAnswers", answerList(q.get("correct_answer")));
                item.put("answered", !given.isEmpty());
                item.put("correct", Boolean.TRUE.equals(q.get("is_correct")));
                item.put("awardedPoints", q.get("awarded_points") == null ? BigDecimal.ZERO : q.get("awarded_points"));
                questions.add(item);
            }
            output.put("questions", questions);
        }
        return output;
    }

    private Map<String, Object> ownedAttempt(UUID studentId, UUID attemptId) {
        List<Map<String, Object>> rows = jdbc.queryForList(ATTEMPT_SQL, attemptId, studentId);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Attempt not found.");
        return rows.get(0);
    }

    private void ensureAnswerWindow(Map<String, Object> attempt) {
        if (!"IN_PROGRESS".equals(attempt.get("status"))) throw new ResponseStatusException(HttpStatus.CONFLICT, "This attempt has already been submitted.");
        if (databaseNow().isAfter(deadline(attempt).plusSeconds(GRACE_SECONDS))) throw new ResponseStatusException(HttpStatus.CONFLICT, "Time is up — answers can no longer be changed.");
    }

    private Instant deadline(Map<String, Object> a) {
        Instant started = Times.instant(a.get("started_at"));
        Instant due = started.plusSeconds(number(a.get("duration_minutes")).longValue() * 60);
        Instant end = Times.instant(a.get("ends_at"));
        if (end != null && end.isBefore(due)) due = end;
        return due;
    }

    private Instant databaseNow() {
        return Times.instant(jdbc.queryForObject("SELECT now()", java.time.OffsetDateTime.class));
    }

    private void audit(UUID actor, String action, String type, String entity) {
        jdbc.update("INSERT INTO audit_log(actor_id,action,entity_type,entity_id) VALUES (?,?,?,?)", actor, action, type, entity);
    }

    private List<String> answerList(Object stored) {
        return normaliseAnswer(parseJson(stored));
    }

    /** Accepts a string, number, list or {"choice": ...} style object and returns a clean list of choices. */
    static List<String> normaliseAnswer(Object answer) {
        List<String> values = new ArrayList<>();
        if (answer == null) return values;
        if (answer instanceof Collection<?> items) {
            for (Object item : items) values.addAll(normaliseAnswer(item));
        } else if (answer instanceof Map<?, ?> map) {
            for (Object item : map.values()) values.addAll(normaliseAnswer(item));
        } else {
            String text = String.valueOf(answer).trim();
            if (!text.isEmpty()) values.add(text);
        }
        return values.stream().distinct().toList();
    }

    private Object parseJson(Object value) {
        if (value == null || "null".equals(value)) return null;
        try { return json.readValue(String.valueOf(value), Object.class); } catch (Exception ex) { return null; }
    }

    private Object sanitizeOptions(Object options) {
        if (options instanceof List<?> list) return list.stream().map(this::sanitizeOptions).toList();
        if (options instanceof Map<?, ?> map) {
            var clean = new LinkedHashMap<String, Object>();
            for (var entry : map.entrySet()) {
                String key = String.valueOf(entry.getKey());
                if (List.of("correct", "iscorrect", "correctanswer", "answerkey", "explanation").contains(key.replaceAll("[^A-Za-z]", "").toLowerCase())) continue;
                clean.put(key, sanitizeOptions(entry.getValue()));
            }
            return clean;
        }
        return options;
    }

    private String writeJson(Object value) {
        try { return json.writeValueAsString(value); }
        catch (Exception ex) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Answer must be valid JSON."); }
    }

    private static Number number(Object value) {
        if (value instanceof Number n) return n;
        return value == null ? 0 : Long.parseLong(String.valueOf(value));
    }

    private static BigDecimal decimal(Object value) {
        if (value == null) return BigDecimal.ZERO;
        if (value instanceof BigDecimal d) return d;
        return new BigDecimal(String.valueOf(value));
    }

    public record AnswerRequest(Object answer, boolean markedForReview) {}
}
