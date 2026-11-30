package edu.pes.exam.admin;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import edu.pes.exam.auth.AuthController;
import edu.pes.exam.security.PortalPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Administrator tools: user accounts, portal summary and activity log. */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {
    private static final List<String> ROLES = List.of("STUDENT", "TEACHER", "ADMIN");
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwords;
    public AdminController(JdbcTemplate jdbc, PasswordEncoder passwords) { this.jdbc = jdbc; this.passwords = passwords; }

    public record CreateUser(@NotBlank @Size(max=160) String fullName, @Email @NotBlank @Size(max=254) String email,
                             @NotBlank @Size(min=8,max=128) String password, @NotBlank String role) { }
    public record UpdateUser(String role, Boolean active, @Size(min=8,max=128) String password) { }

    @GetMapping("/users")
    public List<Map<String, Object>> users() {
        return jdbc.query("""
                SELECT u.id,u.full_name,u.email,u.role,u.is_active,u.created_at,
                       (SELECT MAX(l.created_at) FROM audit_log l WHERE l.actor_id=u.id AND l.action='LOGIN') last_login
                FROM users u ORDER BY u.created_at DESC""",
                (rs, n) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getObject("id", UUID.class));
                    m.put("fullName", rs.getString("full_name"));
                    m.put("email", rs.getString("email"));
                    m.put("role", rs.getString("role"));
                    m.put("active", rs.getBoolean("is_active"));
                    m.put("createdAt", rs.getTimestamp("created_at").toInstant());
                    m.put("lastLogin", rs.getTimestamp("last_login") == null ? null : rs.getTimestamp("last_login").toInstant());
                    return m;
                });
    }

    @PostMapping("/users")
    public Map<String, Object> createUser(@Valid @RequestBody CreateUser request, @AuthenticationPrincipal PortalPrincipal actor) {
        String role = request.role().trim().toUpperCase(Locale.ROOT);
        if (!ROLES.contains(role)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Role must be STUDENT, TEACHER, or ADMIN.");
        if (!AuthController.isStrongPassword(request.password())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, AuthController.PASSWORD_RULE);
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        Integer existing = jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE email=?", Integer.class, email);
        if (existing != null && existing > 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists.");
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,full_name,role) VALUES (?,?,?,?,?)", id, email, passwords.encode(request.password()), request.fullName().trim(), role);
        jdbc.update("INSERT INTO audit_log(actor_id,action,entity_type,entity_id) VALUES (?,'USER_CREATE','USER',?)", actor.id(), id.toString());
        return Map.of("id", id, "email", email, "role", role, "active", true);
    }

    @PatchMapping("/users/{userId}")
    public Map<String, Object> updateUser(@PathVariable UUID userId, @Valid @RequestBody UpdateUser request, @AuthenticationPrincipal PortalPrincipal actor) {
        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE id=?", Integer.class, userId);
        if (exists == null || exists == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found.");
        boolean self = userId.equals(actor.id());
        if (request.role() != null) {
            String role = request.role().trim().toUpperCase(Locale.ROOT);
            if (!ROLES.contains(role)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Role must be STUDENT, TEACHER, or ADMIN.");
            if (self && !role.equals("ADMIN")) throw new ResponseStatusException(HttpStatus.CONFLICT, "You cannot remove your own administrator role.");
            jdbc.update("UPDATE users SET role=?,updated_at=now() WHERE id=?", role, userId);
        }
        if (request.active() != null) {
            if (self && !request.active()) throw new ResponseStatusException(HttpStatus.CONFLICT, "You cannot deactivate your own account.");
            jdbc.update("UPDATE users SET is_active=?,updated_at=now() WHERE id=?", request.active(), userId);
        }
        if (request.password() != null && !request.password().isBlank()) {
            if (!AuthController.isStrongPassword(request.password())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, AuthController.PASSWORD_RULE);
            jdbc.update("UPDATE users SET password_hash=?,updated_at=now() WHERE id=?", passwords.encode(request.password()), userId);
        }
        jdbc.update("INSERT INTO audit_log(actor_id,action,entity_type,entity_id) VALUES (?,'USER_UPDATE','USER',?)", actor.id(), userId.toString());
        return Map.of("id", userId, "updated", true);
    }

    @GetMapping("/summary")
    public Map<String, Long> summary() {
        Map<String, Long> summary = new LinkedHashMap<>();
        summary.put("users", count("SELECT COUNT(*) FROM users WHERE is_active=TRUE"));
        summary.put("exams", count("SELECT COUNT(*) FROM exams"));
        summary.put("attempts", count("SELECT COUNT(*) FROM attempts"));
        summary.put("submittedAttempts", count("SELECT COUNT(*) FROM attempts WHERE status IN ('SUBMITTED','TIMED_OUT')"));
        return summary;
    }

    @GetMapping("/overview")
    public Map<String, Object> overview() {
        Map<String, Object> overview = new LinkedHashMap<>(summary());
        overview.put("students", count("SELECT COUNT(*) FROM users WHERE role='STUDENT' AND is_active=TRUE"));
        overview.put("teachers", count("SELECT COUNT(*) FROM users WHERE role='TEACHER' AND is_active=TRUE"));
        overview.put("admins", count("SELECT COUNT(*) FROM users WHERE role='ADMIN' AND is_active=TRUE"));
        overview.put("publishedExams", count("SELECT COUNT(*) FROM exams WHERE status='PUBLISHED'"));
        overview.put("draftExams", count("SELECT COUNT(*) FROM exams WHERE status='DRAFT'"));
        overview.put("questions", count("SELECT COUNT(*) FROM questions"));
        overview.put("groups", count("SELECT COUNT(*) FROM student_groups"));
        overview.put("inProgress", count("SELECT COUNT(*) FROM attempts WHERE status='IN_PROGRESS'"));
        overview.put("averagePercentage", jdbc.queryForObject("SELECT COALESCE(ROUND(AVG(percentage),2),0) FROM results", java.math.BigDecimal.class));
        overview.put("passRate", jdbc.queryForObject("SELECT COALESCE(ROUND(100.0*AVG(CASE WHEN passed THEN 1 ELSE 0 END),2),0) FROM results", java.math.BigDecimal.class));
        return overview;
    }

    @GetMapping("/activity")
    public List<Map<String, Object>> activity() {
        return jdbc.query("""
                SELECT l.id,l.action,l.entity_type,l.entity_id,l.created_at,u.full_name,u.email,u.role
                FROM audit_log l LEFT JOIN users u ON u.id=l.actor_id ORDER BY l.created_at DESC,l.id DESC LIMIT 60""",
                (rs, n) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getLong("id"));
                    m.put("action", rs.getString("action"));
                    m.put("entityType", rs.getString("entity_type"));
                    m.put("entityId", rs.getString("entity_id"));
                    m.put("createdAt", rs.getTimestamp("created_at").toInstant());
                    m.put("actorName", rs.getString("full_name"));
                    m.put("actorEmail", rs.getString("email"));
                    m.put("actorRole", rs.getString("role"));
                    return m;
                });
    }

    private long count(String sql) {
        Long value = jdbc.queryForObject(sql, Long.class);
        return value == null ? 0 : value;
    }
}
