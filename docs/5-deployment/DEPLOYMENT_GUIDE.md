# Deployment Guide

How to run the Online Exam Portal on your own computer (for a demo) and what to change for a shared server.

Diagram of the running system: [`03_deployment_diagram.png`](../2-design/diagrams/current/03_deployment_diagram.png)

---

## 1. Run with Docker (recommended)

### What you need

- **Docker Desktop**, installed and **running** (the whale icon in the taskbar should be steady, not animating).
- About 3 GB of free disk space for the first build.

### Steps (Windows PowerShell, macOS or Linux)

1. Open a terminal in the project folder, the one that contains `docker-compose.yml`:

   ```powershell
   cd "D:\path\to\MINI-PROJRCT_H16_ONLINE-exam_portal"
   ```

2. Build and start all four containers:

   ```powershell
   docker compose up --build
   ```

   The first build takes 3–10 minutes because it downloads Maven, Node, PostgreSQL and Redis images. Later starts take seconds.

3. Wait until the log shows the API has started (`Started OnlineExamApplication`), then open:

   **http://localhost:3000**

4. Sign in with a demo account (or click the Student / Teacher / Admin buttons on the sign-in page):

   | Role | Email | Password |
   |---|---|---|
   | Student | `student@example.test` | `Student@123456` |
   | Teacher | `teacher@example.test` | `Teacher@123456` |
   | Admin | `admin@example.test` | `Admin@123456` |

5. To stop: press `Ctrl + C`, then run

   ```powershell
   docker compose down        # keeps the database
   docker compose down -v     # also deletes the database (fresh start next time)
   ```

### What starts

| Container | Image | Port | Job |
|---|---|---|---|
| `web` | nginx 1.27 | **3000** → 80 | Serves the React app and forwards `/api` to the API |
| `api` | Java 17 JRE | 8080 (inside Docker only) | Spring Boot REST API |
| `db` | PostgreSQL 15 | 5432 | Database; tables are created automatically by Flyway |
| `redis` | Redis 7 | 6379 | Login sessions and sign-in counters |
| `backup` *(optional)* | PostgreSQL 15 + age | — | Encrypted daily backup; start with `docker compose --profile backup up -d` |

---

## 2. Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine` | Docker Desktop is not running | Start Docker Desktop, wait until it says "Engine running", then run the command again. `docker info` should print server details. |
| `port is already allocated` for 3000 or 5432 | Another program or old container uses the port | Stop the old containers in Docker Desktop. Or copy `.env.example` to `.env`, set `WEB_PORT=3001` (or `POSTGRES_PORT=5433`), and open `http://localhost:3001` |
| Old version of the app appears | Old images or containers from an earlier copy | `docker compose down -v` then `docker compose up --build` |
| Sign-in says "Too many sign-in attempts" | More than 5 sign-ins from your computer in one minute (SR-06) | Wait one minute |
| Sign-in says the account is locked | 5 wrong passwords in a row (FR-03) | Wait 15 minutes, or run `docker compose restart redis` on a demo machine |
| Page loads but every action fails | The API is still starting or crashed | Check `docker compose logs api` for the error |

---

## 3. Run without Docker (for development)

**Needs:** JDK 17+, Maven 3.9+, Node.js 22+, PostgreSQL 15+, Redis 7.

```bash
# 1. Database (once)
psql -U postgres -c "CREATE ROLE exam LOGIN PASSWORD 'exam';"
psql -U postgres -c "CREATE DATABASE online_exam OWNER exam;"

# 2. Backend  → http://localhost:8080
cd backend
mvn spring-boot:run

# 3. Frontend → http://localhost:5173 (forwards /api to :8080)
cd frontend
npm ci
npm run dev
```

On Windows, Redis can run as `docker run -p 6379:6379 redis:7-alpine`, or install Memurai.

---

## 4. Before putting it on a shared server

The default settings are made for a **local demo**. On any server other people can reach:

1. **Turn off demo accounts and sample data:** set `DEMO_ACCOUNTS_ENABLED=false` and `DEMO_DATA_ENABLED=false` in `.env`.
2. **Set real secrets** in `.env` (copy `.env.example` first): `POSTGRES_PASSWORD` and `TOKEN_SECRET`, a long random string. Never commit `.env` to Git.
3. **Add HTTPS (SR-02):** put the site behind a domain with a TLS certificate, for example Let's Encrypt with nginx or Caddy, or a cloud load balancer, and redirect HTTP to HTTPS.
4. **Turn on backups (NFR-09):** set `BACKUP_AGE_RECIPIENT` and run `docker compose --profile backup up -d`. Keep the private age key off the server. See [`ops/backup/README.md`](../../ops/backup/README.md).
5. **Monitor uptime (NFR-03):** run `ops/monitoring/probe.py` against `/api/health`.

For Kubernetes, sample manifests are in [`ops/kubernetes/`](../../ops/kubernetes/).
