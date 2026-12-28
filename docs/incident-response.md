# Incident response

What to do when something goes wrong: the site is down, someone got into the admin, a secret leaked, or personal data was exposed. Outages and lost data: [`disaster-recovery.md`](disaster-recovery.md); deploys and rollbacks: [`operations.md`](operations.md); what personal data exists: [`privacy.md`](privacy.md).

Write a dated note as you go (what you saw, what you did, when): the timeline is needed for the steps below and for the National Privacy Commission.

## 1. Notice

Signals: a Sentry email (new issue, website down), a failed Uptime or Deploy run, a `auth.refresh_reuse_detected` or a burst of `auth.login_failed` entries in `GET /admin/audit-logs`, a message from a visitor, a provider's security notice, or a secret seen somewhere public (a commit, a screenshot, a log).

## 2. Contain (first hour)

| Suspected | Do |
|---|---|
| Admin account taken over, or the password leaked | Still able to sign in: Admin → Password. Otherwise "Forgot password?" on the login page. If neither works: `uv run python -m app.commands.create_admin --email <email> --reset-password` against production. All three end every session; an access token already handed out lasts 15 minutes at most, or change `JWT_SECRET_KEY` to end those too. |
| `JWT_SECRET_KEY` leaked | Set a new one in FastAPI Cloud and redeploy (Actions → Deploy API → Run workflow): every token becomes invalid. |
| Database password leaked | Change it in Layerbase; update FastAPI Cloud, the `DB_PASSWORD` repository secret and `backend/.env.production`; redeploy. |
| `FRONTEND_API_KEY`, ImageKit, SMTP, Sentry or deploy token leaked | Make a new one at the provider; update FastAPI Cloud / Vercel / repository secrets; redeploy both. Delete the old one at the provider. |
| Attack on the site (floods, scraping) | Vercel → Firewall → Enable Attack Mode; turn it off when it's over. |
| Bad code or data live | Roll back ([`operations.md`](operations.md)) or restore ([`disaster-recovery.md`](disaster-recovery.md)). |

Don't delete evidence: keep the audit log rows and Sentry issues until the incident is closed.

## 3. Assess

- **What happened and since when:** audit log (`GET /admin/audit-logs`, filter by action, date), Sentry issues and logs, FastAPI Cloud and Vercel logs (Vercel keeps 1 hour on Hobby: look early).
- **Was personal data exposed?** Which tables ([`privacy.md`](privacy.md)), how many people, which fields. Contact messages hold names, emails and message text; nothing in this system is sensitive personal information.
- **Real risk of serious harm** (identity fraud, phishing with the leaked emails, embarrassment from message contents)? Decides step 4.

## 4. Notify (within 72 hours of knowing about a breach)

When personal data was or may have been taken and the people affected are at real risk:

- **National Privacy Commission:** within 72 hours of knowing (NPC Circular 16-03), through the NPC's breach notification channel at [privacy.gov.ph](https://privacy.gov.ph): what happened, when, what data, how many people, what was done, the contact person.
- **The people affected:** an email to each, in plain words: what happened, what data, what you did, what they should do (e.g. watch for phishing), and how to reach you.
- The public policy promises this for any real risk, so notify even when the strict legal test is borderline.

No personal data involved (an outage, a secret rotated before use): no notification; just the note.

## 5. Recover and learn

- Confirm the fix: Deploy/Uptime runs green, `/health` ok, the audit log quiet, Sentry issues resolved.
- Add a dated entry to `TODO.md`'s log: timeline, cause, what changed so it can't happen the same way again (a test, a check, a setting).
