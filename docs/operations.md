# Operations

How the live site is deployed, rolled back and watched, on free plans only. Losing data or a whole service: [`disaster-recovery.md`](disaster-recovery.md).

| Part | Host | Free plan limits that matter |
|---|---|---|
| Website (Next.js) | Vercel Hobby | 1M function calls and 100 GB transfer a month; runtime logs kept 1 hour |
| API (FastAPI) | FastAPI Cloud Hobby | 180 replica-hours, 5 GB outbound and 500 build minutes a month; scales to zero when idle |
| Database (MariaDB) | Layerbase free | 5 GB, 20 connections; sleeps 30 minutes after the last connection closes; **keep-alive pings and uptime checks against it are not allowed**; archived after 14 days asleep |
| Pictures and PDFs | ImageKit free | 3 GB storage; 20 GB bandwidth, 500 video units and 650 extension units a month |
| Errors, logs, uptime | Sentry free | One uptime monitor |

Every automatic check below is built so that the database is woken only by real visitors, deploys and the weekly usage report and purge (Mondays, ten minutes apart, so one wake covers both). The purge ([`purge.yml`](../.github/workflows/purge.yml)) deletes personal data past its retention period; production has no Celery worker to do it daily.

## Deploying

A merged pull request deploys itself:

- **Website:** Vercel builds every push to `main` and switches traffic when the build passes.
- **API:** [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) runs after CI passes on `main`: `alembic upgrade head` on the production database (TLS), `alembic check`, `fastapi deploy`, then a smoke test (`/health/live`, `/health`). A merge that doesn't touch `backend/` deploys nothing. To redeploy by hand (e.g. after changing a FastAPI Cloud variable): Actions → **Deploy API** → Run workflow.

Migrations run before the new code goes live, and the old code keeps serving for the minute in between. So a migration must work with both versions: add columns and tables in one release, and drop what the old code still reads only in a later release.

Setup (once):

- In FastAPI Cloud, disconnect the GitHub integration (otherwise every push deploys twice, and the code can go live before its migration) and clear the app's **App directory** setting: the workflow uploads `backend/` itself, so a leftover `backend` makes FastAPI Cloud look for `backend/backend`.
- In the repository's Settings → Secrets and variables → Actions → **Secrets** (repository secrets, not variables), add `FASTAPI_CLOUD_TOKEN`, `FASTAPI_CLOUD_APP_ID`, and `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` from `backend/.env.production`. Make the token from `backend/` with `fastapi cloud tokens create --app-id <app id> --name "GitHub Actions deploy" --output-file <file>` (it lasts a year), and the app id comes from `fastapi cloud apps list`. Without `FASTAPI_CLOUD_APP_ID`, `fastapi deploy` reports "The specified token is not valid".

## Rolling back

First decide what broke. Rolling back the website is instant and touches no data, so try it first when the problem is on the pages.

**Website:** Vercel → project → Deployments → the last good one → **Instant Rollback**. Vercel then stops promoting new pushes automatically; when the fix is merged, promote its deployment (or `vercel promote`) to turn that back on.

**API:** Actions → **Roll back API** → Run workflow, with the last good commit on `main` and `roll back` to confirm ([`rollback.yml`](../.github/workflows/rollback.yml)). It undoes the migrations made since that commit (from `main`'s code, which knows how), deploys the commit, and runs the smoke test. Undoing a migration that added a column or table deletes what was stored in it, so take a backup first (`deploy/database/backup.sh`) and read the `downgrade()` steps of the migrations in between. Without a migration in between, the database is left alone. FastAPI Cloud's dashboard can also switch traffic back to an earlier deployment, but only when the database doesn't need to change with it.

**Afterwards:** `main` still has the bad change, and the next merge deploys it again. Revert it (`git revert <merge commit>` on a branch, then a pull request) or merge the fix.

**Bad data, not bad code:** restore from a backup ([`disaster-recovery.md`](disaster-recovery.md)).

## Watching

| What | How | Tells you |
|---|---|---|
| Errors | Sentry projects `javascript-nextjs` (website server) and `portfolio-backend` (API) | Email for every new or returning issue in production (at most one per issue every 30 minutes), and for high-priority issues |
| Logs | Sentry Logs, both projects | The API's warnings and errors (slow queries over 200 ms, database or Redis outages, ImageKit failures) and the website server's `console.warn` / `console.error`. Kept by Sentry, unlike Vercel's 1-hour runtime logs. Never request bodies, cookies or headers |
| Website up | Sentry uptime monitor on `https://bendanodevinp.online/api/live`, every 5 minutes | Email when the site stops answering. `/api/live` never calls the API, so it wakes neither the API nor the database |
| API up | [`uptime.yml`](../.github/workflows/uptime.yml), daily | `/health/live` answers. It never touches the database; daily, not every few minutes, because each check wakes the API (replica-hours). A failed run emails you |
| Free-plan usage | [`usage.yml`](../.github/workflows/usage.yml), Mondays (`python -m app.commands.usage` by hand) | Database size and ImageKit storage, bandwidth and units this month against the free limits; the run fails at 80% of any of them and GitHub emails you |
| CPU, memory, replicas | FastAPI Cloud → app → Metrics (last day) | Whether the API runs out of memory or keeps replicas busy |
| Function calls, transfer | Vercel → Usage | The website's share of the Hobby limits. Going over pauses the feature for 30 days |
| Replica-hours, outbound, builds | FastAPI Cloud → Usage | The API's share of the Hobby limits |
| Database storage, sleep | Layerbase dashboard | Whether it still sleeps (it must, for at least 25% of any 7 days) |

Vercel's Bot Protection answers every request that isn't from a browser with a challenge (429), Sentry's checker included, so the website monitor needs a Vercel Firewall custom rule: Request Path equals `/api/live` → Bypass (published). Bot Protection stays on for everything else. The monitor emails through the Sentry alert connected to it ("Email when the website is down"); a monitor without a connected alert creates issues but sends nothing.

`usage.yml` also needs the secrets `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY` and `IMAGEKIT_URL_ENDPOINT`. GitHub turns off scheduled workflows in a public repository after 60 days without a commit; re-enable them under Actions if that happens.

Check the dashboards once a month. The usage report covers the database and ImageKit because their APIs report usage; the others don't offer one on the free plans.
