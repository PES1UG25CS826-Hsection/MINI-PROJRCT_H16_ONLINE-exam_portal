package edu.pes.exam.web;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Grades stored answers against answer keys. Answers and keys may be stored either as a single
 * JSON string ("B") or as a JSON array (["B"]); both are normalised to a set of choices first.
 */
@Component
public class AnswerGrader {
    private final ObjectMapper json;
    public AnswerGrader(ObjectMapper json) { this.json = json; }

    public Grade grade(List<QuestionSubmission> questions, BigDecimal penaltyFactor, BigDecimal passingMarks) {
        BigDecimal maximum = BigDecimal.ZERO, score = BigDecimal.ZERO;
        BigDecimal penalty = penaltyFactor == null ? BigDecimal.ZERO : penaltyFactor;
        for (QuestionSubmission question : questions) {
            maximum = maximum.add(question.points());
            if (!isAnswered(question.answerJson())) continue;
            score = score.add(isCorrect(question.answerJson(), question.correctAnswerJson())
                    ? question.points() : question.points().multiply(penalty).negate());
        }
        if (maximum.signum() <= 0) throw new IllegalArgumentException("An exam must contain at least one positive-mark question");
        BigDecimal roundedMaximum = maximum.setScale(2, RoundingMode.HALF_UP);
        BigDecimal roundedScore = score.max(BigDecimal.ZERO).min(maximum).setScale(2, RoundingMode.HALF_UP);
        BigDecimal percentage = roundedScore.multiply(BigDecimal.valueOf(100)).divide(roundedMaximum, 2, RoundingMode.HALF_UP);
        return new Grade(roundedScore, roundedMaximum, percentage, roundedScore.compareTo(passingMarks) >= 0);
    }

    public boolean isAnswered(String answerJson) {
        return !choices(answerJson).isEmpty();
    }

    public boolean isCorrect(String answer, String correctAnswer) {
        Set<String> given = choices(answer);
        return !given.isEmpty() && given.equals(choices(correctAnswer));
    }

    /** Normalises a JSON answer to a set of trimmed, case-insensitive choices. */
    public Set<String> choices(String value) {
        var normalized = new LinkedHashSet<String>();
        if (value == null || value.isBlank() || "null".equals(value.trim())) return normalized;
        try {
            JsonNode node = json.readTree(value);
            if (node == null || node.isNull()) return normalized;
            if (node.isArray()) node.forEach(item -> add(normalized, item));
            else add(normalized, node);
        } catch (Exception ex) {
            add(normalized, value);
        }
        return normalized;
    }

    private void add(Set<String> target, JsonNode node) {
        if (node == null || node.isNull()) return;
        add(target, node.isTextual() ? node.asText() : node.toString());
    }

    private void add(Set<String> target, String value) {
        String clean = value.trim().toLowerCase(Locale.ROOT);
        if (!clean.isEmpty()) target.add(clean);
    }

    public record QuestionSubmission(BigDecimal points, String answerJson, String correctAnswerJson) {}
    public record Grade(BigDecimal score, BigDecimal maxScore, BigDecimal percentage, boolean passed) {}
}
