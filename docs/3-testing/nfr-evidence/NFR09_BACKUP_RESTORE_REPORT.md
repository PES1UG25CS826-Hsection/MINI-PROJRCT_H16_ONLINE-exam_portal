# NFR-09 Backup and Restore

**Requirement:** a full database backup every 24 hours (RPO ≤ 24 h), restorable within 4 hours (RTO ≤ 4 h).
**Status:** **Met.** The backup and restore scripts were run for real; copying backups off the server is not yet set up.

## How it works

| Part | File | What it does |
|---|---|---|
| Scheduler | `ops/backup/backup-scheduler.sh` | Runs a backup at start-up and then every 24 hours at most |
| Backup | `ops/backup/backup-once.sh` | `pg_dump` (custom format) piped into `age` encryption; file saved with owner-only permissions; files older than 30 days deleted |
| Restore check | `ops/backup/restore-test.sh` | Decrypts a backup into a **new temporary database**, restores it, checks the tables and Flyway version, then drops the temporary database |
| Docker service | `docker-compose.yml`, profile `backup` | Runs the scheduler in its own container with a `backup_data` volume |

Set-up and commands: [`ops/backup/README.md`](../../../ops/backup/README.md).

## Verification run (30 November 2026)

The two scripts were run against the project database after the full system test, so it held real test data: 21 users, 52 exams, 37 attempts, 25 results.

| Step | Result |
|---|---|
| Backup | `online_exam_20261130T100737Z.dump.age` created, 134,798 bytes |
| Encryption | The file starts with the `age-encryption.org/v1` header, so no readable SQL is stored |
| Backup time | 0.15 s |
| Restore check | `Restore verification passed: public_tables=12, flyway_version=3` |
| Restore time | 0.46 s (decrypt, create database, restore, check) |
| Clean-up | The temporary restore database was dropped; the live database was not touched |

**RPO:** at most 24 hours while the backup service is running.
**RTO:** under 1 second for this database size, far inside the 4-hour target. Restore time grows with database size, so measure it again on a production-sized copy.

The scripts ran directly on a Linux machine with the PostgreSQL client tools and `age`. The Docker `backup` profile runs the same scripts inside its container, but that container was not started in this run.

## Not yet done

- Copying the encrypted backups to a second location (another server or cloud storage). Today they stay in the `backup_data` Docker volume on the same machine.
- A restore timed on a production-sized database.
