package edu.pes.exam.auth;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

import edu.pes.exam.security.PortalPrincipal;
import edu.pes.exam.security.TokenService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    public static final String PASSWORD_RULE = "Password must be at least 8 characters and include an uppercase letter, a number, and a symbol.";
    private static final Pattern PASSWORD = Pattern.compile("^(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,128}$");
    private static final int LOGINS_PER_IP_PER_MINUTE = 5; // SR-06
    private static final int FAILURES_BEFORE_LOCK = 5;

    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwords;
    private final TokenService tokens;
    private final StringRedisTemplate redis;

    public AuthController(JdbcTemplate jdbc, PasswordEncoder passwords, TokenService tokens, StringRedisTemplate redis) {
        this.jdbc = jdbc; this.passwords = passwords; this.tokens = tokens; this.redis = redis;
    }

    public record RegisterRequest(@NotBlank @Size(max = 160) String fullName,
                                  @Email @NotBlank @Size(max = 254) String email,
                                  @NotBlank @Size(min = 8, max = 128) String password) { }
    public record LoginRequest(@Email @NotBlank String email, @NotBlank String password) { }
    public record PasswordChange(@NotBlank String currentPassword, @NotBlank @Size(min = 8, max = 128) String newPassword) { }

    public static boolean isStrongPassword(String password) {
        return password != null && PASSWORD.matcher(password).matches();
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@Valid @RequestBody RegisterRequest request, HttpServletRequest http) {
        if (!isStrongPassword(request.password())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, PASSWORD_RULE);
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        UUID id = UUID.randomUUID();
        int inserted = jdbc.update("INSERT INTO users(id,email,password_hash,full_name,role) VALUES (?,?,?,?, 'STUDENT') ON CONFLICT (email) DO NOTHING",
                id, email, passwords.encode(request.password()), request.fullName().trim());
        if (inserted == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }
        audit(id, "REGISTER", "USER", id.toString(), http.getRemoteAddr());
        Map<String, Object> body = new LinkedHashMap<>(session(id, email, "STUDENT"));
        body.put("message", "Registration successful. Welcome to the portal!");
        return ResponseEntity.status(HttpStatus.CREATED).body(body);
    }

    @PostMapping("/login")
    public Map<String, Object> login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        String ipKey = "portal:login:ip:" + safeKey(http.getRemoteAddr());
        Long hits = redis.opsForValue().increment(ipKey);
        if (hits != null && hits == 1) redis.expire(ipKey, Duration.ofMinutes(1));
        if (hits != null && hits > LOGINS_PER_IP_PER_MINUTE) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many sign-in attempts. Try again in a minute.");

        String email = request.email().trim().toLowerCase(Locale.ROOT);
        String accountKey = "portal:login:account:" + safeKey(email);
        if (Boolean.TRUE.equals(redis.hasKey(accountKey + ":locked"))) {
            throw new ResponseStatusException(HttpStatus.LOCKED, "Account is temporarily locked after repeated failed sign-ins. Try again in 15 minutes.");
        }
        var rows = jdbc.query("SELECT id,email,password_hash,role,is_active FROM users WHERE email=?",
                (rs, row) -> new Account(rs.getObject("id", UUID.class), rs.getString("email"),
                        rs.getString("password_hash"), rs.getString("role"), rs.getBoolean("is_active")), email);
        Account account = rows.isEmpty() ? null : rows.get(0);
        if (account != null && !account.active() && passwords.matches(request.password(), account.hash())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This account has been deactivated. Contact your administrator.");
        }
        boolean accepted = account != null && account.active() && passwords.matches(request.password(), account.hash());
        if (!accepted) {
            Long failures = redis.opsForValue().increment(accountKey + ":failures");
            if (failures != null && failures == 1) redis.expire(accountKey + ":failures", Duration.ofMinutes(15));
            if (failures != null && failures >= FAILURES_BEFORE_LOCK) {
                redis.opsForValue().set(accountKey + ":locked", "1", Duration.ofMinutes(15));
                redis.delete(accountKey + ":failures");
                throw new ResponseStatusException(HttpStatus.LOCKED, "Account is temporarily locked after repeated failed sign-ins. Try again in 15 minutes.");
            }
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }
        redis.delete(accountKey + ":failures");
        audit(account.id(), "LOGIN", "USER", account.id().toString(), http.getRemoteAddr());
        return session(account.id(), account.email(), account.role());
    }

    @PostMapping("/logout")
    public Map<String, String> logout(HttpServletRequest request, @AuthenticationPrincipal PortalPrincipal user) {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) tokens.revoke(header.substring(7).trim());
        if (user != null) audit(user.id(), "LOGOUT", "USER", user.id().toString(), request.getRemoteAddr());
        return Map.of("message", "Signed out.");
    }

    @GetMapping("/me")
    public Map<String, Object> me(@AuthenticationPrincipal PortalPrincipal user) {
        Map<String, Object> me = new LinkedHashMap<>();
        me.put("id", user.id());
        me.put("email", user.email());
        me.put("role", user.role());
        var rows = jdbc.query("SELECT full_name,created_at FROM users WHERE id=?",
                (rs, n) -> new String[]{rs.getString("full_name"), rs.getTimestamp("created_at").toInstant().toString()}, user.id());
        if (!rows.isEmpty()) {
            me.put("name", rows.get(0)[0]);
            me.put("createdAt", rows.get(0)[1]);
        }
        return me;
    }

    @PostMapping("/change-password")
    public Map<String, Object> changePassword(@Valid @RequestBody PasswordChange request, @AuthenticationPrincipal PortalPrincipal user, HttpServletRequest http) {
        String hash = jdbc.queryForObject("SELECT password_hash FROM users WHERE id=?", String.class, user.id());
        if (hash == null || !passwords.matches(request.currentPassword(), hash)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Your current password is not correct.");
        if (!isStrongPassword(request.newPassword())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, PASSWORD_RULE);
        jdbc.update("UPDATE users SET password_hash=?,updated_at=now() WHERE id=?", passwords.encode(request.newPassword()), user.id());
        audit(user.id(), "PASSWORD_CHANGE", "USER", user.id().toString(), http.getRemoteAddr());
        return Map.of("updated", true, "message", "Password updated.");
    }

    private Map<String, Object> session(UUID id, String email, String role) {
        var rows = jdbc.query("SELECT full_name FROM users WHERE id=?", (rs, row) -> rs.getString("full_name"), id);
        String name = rows.isEmpty() ? email : rows.get(0);
        String token = tokens.issue(id, role);
        Map<String, Object> user = new LinkedHashMap<>();
        user.put("id", id); user.put("email", email); user.put("name", name); user.put("role", role);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("token", token); body.put("accessToken", token); body.put("user", user);
        return body;
    }

    private void audit(UUID actor, String action, String type, String entity, String ip) {
        try {
            jdbc.update("INSERT INTO audit_log(actor_id,action,entity_type,entity_id,ip_address) VALUES (?,?,?,?,?::inet)",
                    actor, action, type, entity, ip);
        } catch (DataAccessException invalidAddress) {
            jdbc.update("INSERT INTO audit_log(actor_id,action,entity_type,entity_id) VALUES (?,?,?,?)", actor, action, type, entity);
        }
    }
    private String safeKey(String value) { return value == null ? "unknown" : value.replaceAll("[^a-zA-Z0-9_.-]", "_"); }
    private record Account(UUID id, String email, String hash, String role, boolean active) { }
}
