# Privacy

How the site handles personal data, behind the public policy at [`/privacy`](../frontend/app/(site)/privacy/page.tsx). Change the two together. A breach or other incident: [`incident-response.md`](incident-response.md).

## What personal data there is

| Data | From whom | Where it lives | Kept | Why |
|---|---|---|---|---|
| Name, email, subject, message | Visitors who use the contact form | `contact_messages` (Layerbase); a copy emailed through Resend to the owner's inbox | 12 months, then deleted | To answer the message (Data Privacy Act Sec. 12(b): steps at the person's request) |
| IP address of a contact message | Same | `contact_messages.ip_address`; a per-IP counter in Redis for one hour | 30 days, then erased | Spam and abuse (Sec. 12(f): legitimate interest) |
| Admin email, password hash, login tokens | The owner | `users`, `refresh_tokens` | Tokens deleted 7 days after they expire | Admin login |
| Audit log: admin actions and login attempts, with IP addresses | The owner (and anyone trying to log in) | `audit_logs` | 1 year, then deleted | Security: investigating a break-in |
| IP address and browser details, for the spam check | Visitors who begin to fill in the contact form, once Turnstile is on | Cloudflare; nothing is stored here | Cloudflare's terms | Spam and abuse (Sec. 12(f)) |
| Visit counts | Visitors | Vercel Web Analytics and Speed Insights | Vercel's terms | Aggregate traffic and speed; no cookies, no identifiers |
| Clicks, scrolling, mouse movements and replays of visits; IP address, browser details, a visitor ID made from them (kept in the browser's localStorage) | Visitors, unless their browser sends "Do Not Track" | Plerdy; nothing is stored here | Plerdy's terms | To improve the site (Sec. 12(f)) |
| IP address of every request | Visitors | Vercel and FastAPI Cloud platform logs (Vercel keeps runtime logs 1 hour on Hobby) | The hosts' terms | Delivering pages, firewall |

Not collected: no accounts for visitors, no cookies on public pages (the admin's login cookies only; Plerdy uses localStorage), no sensitive personal information (health, government ids, finances). The API's own logs carry no IP addresses, request bodies, headers or query strings; Sentry is set to send no personal data (`send_default_pii` off, no cookies, bodies or IPs).

## Who processes it (third-party sharing)

| Service | Role | Gets |
|---|---|---|
| Layerbase | Database | Everything in the table above that is stored |
| FastAPI Cloud | API hosting | Requests to the API, incl. contact form contents and IPs in transit |
| Vercel | Site hosting, firewall, analytics | Every page request (IP, user agent) |
| Plerdy | Click maps and replays | How each visitor uses the public pages. Typed text is masked (`*`); the thank-you note with the sender's name and email is left out (`rr-block`). Never on the admin's host |
| Resend | Email delivery | Each contact message, sent to the owner; the owner's own password reset links |
| Cloudflare Turnstile | Spam check of the contact form | IP address and browser details of who begins to write, never the message |
| Sentry | Errors and logs | Error reports and warnings, without personal data |
| ImageKit | Pictures and PDFs | No visitor data (the files are the owner's) |

Nothing is sold or shared for anyone's own use. Their servers may be outside the Philippines; every connection is encrypted (HTTPS, TLS to the database).

## Privacy by design

- **Minimal by default:** the form asks for what a reply needs (subject optional); IPs are erased after 30 days; the spam trap and rate limit need no tracking.
- **Retention enforced in code**, not by memory: `app/services/retention.py` (periods), `privacy.purge_expired` daily where a Celery worker runs, [`purge.yml`](../.github/workflows/purge.yml) weekly on FastAPI Cloud. Each purge that removes something leaves a `privacy.purge` audit entry with the counts.
- **No consent banner:** the policy tells visitors about Plerdy and "Do Not Track" keeps it off, but it starts without asking. Visitors from the EU and UK would have to be asked first. The contact form says what happens to the message and links the policy before the Send button.
- **Access:** one admin, Bearer tokens that rotate, reuse detection, rate-limited login, every admin action audited. Backups are encrypted (`deploy/database/`).
- **Every new feature that touches personal data** updates this file, the public policy, and the purge if it stores something new.

## Philippine Data Privacy Act (RA 10173)

- **Personal information controller:** the site owner, a private individual, named on `/privacy` from the profile with the privacy contact (the profile's email).
- **Registration with the National Privacy Commission:** not required (NPC Circular 2022-04 requires it from 250 employees, or processing sensitive personal information of 1,000 or more people, or processing likely to put rights at risk; none applies).
- **Data subject rights** (informed, access, object, erasure or blocking, rectification, portability, damages, complaint): handled by email within 30 days. Access or portability: export the person's rows from the admin inbox. Erasure: delete the message in the admin (and the email copy).
- **Breach notification:** [`incident-response.md`](incident-response.md) (NPC Circular 16-03: 72 hours).
- **Owner's own duty:** delete the emailed copies of contact messages within the same 12 months (the purge can't reach an inbox).
