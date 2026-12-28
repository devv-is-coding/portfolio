# Disaster recovery

How the site comes back after losing its data or a service. Read it once now, not for the first time during an outage.

## Targets

- **Data loss:** at most what changed since the last backup. Back up after every admin session that changes content, and at least once a week (contact messages arrive on their own).
- **Time to recover:** about one hour from a backup to a working site.

## Where everything lives

| What | Where | If it's gone |
|---|---|---|
| Content, accounts, contact messages | MariaDB on Layerbase | Restore a backup (below) |
| Pictures and PDFs | ImageKit (the database only stores their ids) | Upload the originals again; keep them on your computer |
| API | FastAPI Cloud | Deploy the Docker image elsewhere: `docs/deployment.md` |
| Website | Vercel | Redeploy from GitHub |
| Code | GitHub | Your local clone |
| Settings and secrets | `backend/.env.production`, FastAPI Cloud, Vercel | Keep a copy of `backend/.env.production` in your password manager |

## Backups

Two kinds, because Layerbase's own backup is lost together with the Layerbase account:

1. **Layerbase snapshot:** the dashboard's manual backup (one slot on the free plan). Quickest to restore after a bad admin change.
2. **Encrypted copy outside Layerbase:** from the repository root (Git Bash on Windows; Docker must be running):

   ```bash
   deploy/database/backup.sh
   ```

   It reads the connection from `backend/.env.production`, dumps over TLS with the certificate checked, and writes `backups/portfolio-<UTC time>.sql.gz.enc` (AES-256, gitignored) after checking the file decrypts to a complete dump. It asks for a passphrase: keep it in your password manager, or no one can read the backups.

   Then copy the file **off this computer** (cloud drive, USB stick). Keep the last four; delete older ones. The file holds personal data (contact messages, emails), which is why it's encrypted.

Run backups by hand, not on a timer: each one wakes the sleeping database, and keeping it awake breaks Layerbase's free plan.

## Restore into a new database

For a lost or broken database, or a move to another host.

1. **Create an empty database:** a new Layerbase database (or any MariaDB 11 with TLS). Note its host, port, name, user and password.
2. **Write the target settings** to `backend/.env.restore` (gitignored):

   ```
   DB_HOST=<new host>
   DB_PORT=<port>
   DB_NAME=<database name>
   DB_USER=<user>
   DB_PASSWORD=<password>
   DB_SSL=true
   ```

3. **Restore the newest backup:**

   ```bash
   deploy/database/restore.sh backups/portfolio-<time>.sql.gz.enc backend/.env.restore
   ```

   It refuses a database that already has tables, so it can't overwrite live data.
4. **Check the schema** is at the latest migration (the backup carries the migration state):

   ```bash
   docker build --target runtime -t portfolio-backend-runtime backend
   docker run --rm --env-file backend/.env.restore portfolio-backend-runtime alembic current
   docker run --rm --env-file backend/.env.restore portfolio-backend-runtime alembic upgrade head
   ```

   `current` shows the revision; `upgrade head` applies any newer migration (nothing to do when it's already at head).
5. **Point the API at it:** in FastAPI Cloud, set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` to the new values (`DB_SSL=true` stays), then redeploy. Update `backend/.env.production` the same way.
6. **Check the site:**
   - `https://portfolio-backend-d84362e9.fastapicloud.dev/health` answers `{"status":"ok"}`.
   - The home page, a project and the about page show content. Pages come from Vercel's cache for up to an hour; redeploy the frontend on Vercel to refresh them at once.
   - Sign in at `https://admin.example.com` and send yourself a message through `/contact`.
7. **Back up the new database** (`deploy/database/backup.sh`) and delete `backend/.env.restore`.

## Undo a bad admin change

When the database is fine but content was deleted or overwritten:

- **Fastest:** restore the Layerbase snapshot in its dashboard. Everything after the snapshot is lost, contact messages included.
- **Selective:** restore the newest backup into a separate empty database (steps 1-3), copy back only what was lost through the admin, then drop that database.

## Test the plan

Twice a year, restore the newest backup into a local database and check it, without touching production:

```bash
# Empty local database (dev stack running; MSYS_NO_PATHCONV=1 is for Git Bash)
MSYS_NO_PATHCONV=1 docker compose exec mariadb sh -c 'mariadb -uroot -p"$MARIADB_ROOT_PASSWORD" -e "CREATE DATABASE portfolio_restore"'
# backend/.env.restore: DB_HOST=host.docker.internal, DB_PORT=3307, DB_NAME=portfolio_restore,
# DB_USER=root, DB_PASSWORD=<the dev root password>, DB_SSL=false
deploy/database/restore.sh backups/<newest>.sql.gz.enc backend/.env.restore
# ... compare the content, then drop it: it holds real personal data
MSYS_NO_PATHCONV=1 docker compose exec mariadb sh -c 'mariadb -uroot -p"$MARIADB_ROOT_PASSWORD" -e "DROP DATABASE portfolio_restore"'
```

Last test: 2026-12-01. Backup of production (28 KB), restored into an empty local database: all 20 tables matched production row for row, migrations at head with no drift, the API served the profile, projects, posts and skills from it; a second restore into the now full database was refused.
