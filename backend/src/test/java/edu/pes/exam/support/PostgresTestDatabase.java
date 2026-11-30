package edu.pes.exam.support;

import java.util.UUID;
import javax.sql.DataSource;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Assumptions;
import org.postgresql.ds.PGSimpleDataSource;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.containers.PostgreSQLContainer;

/**
 * Gives integration tests a migrated PostgreSQL schema.
 * <ul>
 *   <li>If TEST_DATABASE_URL is set (with TEST_DATABASE_USERNAME / TEST_DATABASE_PASSWORD), that database is used.</li>
 *   <li>Otherwise a Testcontainers PostgreSQL 15 container is started when Docker is available (as in CI).</li>
 *   <li>Otherwise the test is skipped.</li>
 * </ul>
 * Every call creates a fresh, uniquely named schema so tests never see each other's data.
 */
public final class PostgresTestDatabase {
    private static PostgreSQLContainer<?> container;

    private PostgresTestDatabase() { }

    public static DataSource freshSchema() {
        String url = System.getenv("TEST_DATABASE_URL");
        String user = System.getenv().getOrDefault("TEST_DATABASE_USERNAME", "exam");
        String password = System.getenv().getOrDefault("TEST_DATABASE_PASSWORD", "exam");
        if (url == null || url.isBlank()) {
            Assumptions.assumeTrue(dockerAvailable(), "Set TEST_DATABASE_URL or start Docker to run PostgreSQL integration tests.");
            synchronized (PostgresTestDatabase.class) {
                if (container == null) {
                    container = new PostgreSQLContainer<>("postgres:15-alpine")
                            .withDatabaseName("exam_test").withUsername("exam_test").withPassword("test-only-password");
                    container.start();
                }
            }
            url = container.getJdbcUrl();
            user = container.getUsername();
            password = container.getPassword();
        }
        String schema = "t_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
        PGSimpleDataSource admin = source(url, user, password, null);
        new org.springframework.jdbc.core.JdbcTemplate(admin).execute("CREATE SCHEMA " + schema);
        PGSimpleDataSource source = source(url, user, password, schema);
        Flyway.configure().dataSource(source).schemas(schema).defaultSchema(schema).load().migrate();
        return source;
    }

    private static PGSimpleDataSource source(String url, String user, String password, String schema) {
        PGSimpleDataSource source = new PGSimpleDataSource();
        source.setURL(url);
        source.setUser(user);
        source.setPassword(password);
        if (schema != null) source.setCurrentSchema(schema + ",public");
        return source;
    }

    private static boolean dockerAvailable() {
        try { return DockerClientFactory.instance().isDockerAvailable(); }
        catch (Throwable ex) { return false; }
    }
}
