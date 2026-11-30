package edu.pes.exam.web;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;

/** Converts the different timestamp types JDBC drivers return into {@link Instant}. */
public final class Times {
    private Times() { }

    public static Instant instant(Object value) {
        if (value == null) return null;
        if (value instanceof Instant instant) return instant;
        if (value instanceof OffsetDateTime offset) return offset.toInstant();
        if (value instanceof ZonedDateTime zoned) return zoned.toInstant();
        if (value instanceof Timestamp timestamp) return timestamp.toInstant();
        if (value instanceof LocalDateTime local) return local.toInstant(ZoneOffset.UTC);
        if (value instanceof java.util.Date date) return date.toInstant();
        return OffsetDateTime.parse(String.valueOf(value)).toInstant();
    }

    public static String iso(Object value) {
        Instant instant = instant(value);
        return instant == null ? null : instant.toString();
    }
}
