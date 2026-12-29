# Portfolio frontend

Next.js 16 (App Router, Cache Components), React 19, TypeScript and Tailwind CSS v4. It talks to the FastAPI backend (`../backend`) over HTTP only.

## Commands

Run from `frontend/`:

| Command | What it does |
|---|---|
| `npm run dev` | Development server on http://localhost:3000 (in Docker: `docker compose up --watch` from the repo root) |
| `npm run check` | Conventions, ESLint, TypeScript and unit tests (run before every commit) |
| `npm test` | Unit and component tests (Vitest), e.g. `npm test -- lib/api`; component tests (`*.test.tsx` with `// @vitest-environment jsdom`) render with React Testing Library |
| `npm run test:coverage` | The tests with coverage, as CI; fails below the floor in `vitest.config.mts` |
| `npm run api:types` | Regenerate `lib/api/schema.ts` from the running backend's `/openapi.json` (after an API change) |
| `npm run build` | Production build |
| `npm run check:budgets` | Lighthouse CI on the production build (run `npm run build` first) |

## Environment

Copy `.env.example` to `.env.local`. `NEXT_PUBLIC_API_URL` is the backend URL for the browser; `API_URL` is the backend URL for server code (`http://backend:8000` in Docker). Never give a secret the `NEXT_PUBLIC_` prefix.

## Talking to the API

Only server code calls the FastAPI backend, through `apiClient()` in `lib/api/client.ts` (`API_URL`). The browser never does: admin tokens live in httpOnly cookies on the Next.js server, and forms post to Server Actions. Paths, parameters and bodies are typed from the generated `lib/api/schema.ts`.

- `unwrap(apiClient().GET("/skills"))` returns the data or throws an `ApiError` (`status`, `code`, `message`, `fieldErrors()` for forms). When the API can't be reached at all it throws `api_unreachable` (503).
- `apiClient({ accessToken, clientIp })` adds `Authorization: Bearer ...` and `X-Forwarded-For`, so the API's per-IP limits see the visitor.
- Cached public reads tag themselves with one of `CACHE_TAGS` (`lib/api/cache-tags.ts`); admin writes call `updateTag` for the tags they affect.

## Admin sign-in

The admin has a host of its own, never indexed: the site's name with `admin.` in front (`https://admin.example.com`, locally http://admin.localhost:3000). Its pages are in `app/admin/`; `proxy.ts` opens them without that folder in the address (`/projects` is `app/admin/(panel)/projects`), so links in the admin never start with `/admin`. `/admin` on the site only leads there, and the login cookies never reach the site.

Create the account in the backend (`create_admin`, see `backend/README.md`), then sign in at `/login` on that host. An address where `admin.` can't go in front (an IP address, a Vercel preview) has no admin.

**Passwords:** Admin → Password changes it and signs out every other device. "Forgot password?" on the login page emails a link (`/login/reset#<token>`) that works once, for 30 minutes; it needs SMTP and `ADMIN_URL` in the backend. The token is behind the `#`, so it reaches no log.

- **Tokens stay on the server.** The login Server Action (`lib/auth/actions.ts`) stores the API's access and refresh tokens in httpOnly, SameSite=Lax cookies (`pf_access`, `pf_refresh`; `Secure` in production). Browser JavaScript never sees them.
- **`proxy.ts`** guards those pages: no session sends the visitor to `/login?next=...`, and an access token within 60 seconds of expiry is refreshed there, before the page renders. The API rotates refresh tokens and treats a second use as theft, so `lib/auth/refresh.ts` refreshes each token only once per server process (parallel requests share the answer for 30 seconds).
- **Every admin read and Server Action checks the session itself** through `asAdmin()` (`lib/auth/session.ts`); a 401 from the API sends the visitor to the login page.
- **Visitor IP:** calls forward the last `X-Forwarded-For` entry (written by the proxy in front of this server) so the API's login limit counts per visitor. The API must trust this server for that (`FORWARDED_ALLOW_IPS` in `backend/.env.example`); without a proxy (local Docker) every login counts as this server's IP.

## Design system

Every public page is boxes on one board. On computers and tablets a page fits one screen and never scrolls (long texts turn pages); on phones it is one column that scrolls. The two media queries behind that are in every style module and, for scripts, in `lib/screen.ts`:

- phones and paper: `print, (max-width: 40em), (max-height: 37.5em) and (max-width: 62.5em)`
- everything larger: `screen and (min-width: 40.001em) and (min-height: 37.501em), screen and (min-width: 62.501em)`

The tokens live in `app/globals.css` (`@theme`). The default Tailwind palette is removed, so only these colors exist:

| Token | Use |
|---|---|
| `ink`, `ink-raised`, `ink-lift` | Page background, boxes, a box under the pointer |
| `line`, `line-strong` | Borders and dividers, edges of form fields |
| `paper`, `muted` | Main and secondary text |
| `cream`, `cream-muted` | Light boxes and the secondary text on them |
| `accent`, `accent-lift`, `accent-ink` | Gold, gold under the pointer, and the text on it |
| `signal` | Errors and warnings only |

Type: one family, Instrument Sans. `font-display` is its bold, narrow cut for headlines; text runs at normal width; `font-mono` (system monospace) is for code.

- Public site: `components/site/` (frame, menu, boxes, collage, large pictures, turning pages) with style modules beside the components. Sizes come from the variables in `site-frame.module.css`: `--u` grows with the window, `--gap`, `--bar`, `--h`, `--pad`, `--round`.
- Admin: `components/admin/` and `components/ui/`, with Tailwind classes.
- Motion comes in three levels, chosen by the device (`lib/motion-level.ts`): low (fades only), medium (boxes slide together, grow into their page and give way to a touch) and high (also tilt, light and depth). The site measures real frames and lowers the level when they are slow (`lib/motion-watch.ts`). Try one with `?motion=low`, `medium` or `high`; it holds for the tab. In Safari pages fade instead of boxes growing. `prefers-reduced-motion` turns all movement off.
- A page change is only smooth when the next page is already there: links to pages have `prefetch`, and pictures that load at once go through `EagerImage`. `npm run dev` never prefetches, so judge movement on a production build.

`npm run dev` or a production build in one terminal, then `node scripts/check-site.mjs --site <address>` looks at every page at 37 screen sizes and lists what scrolls, is cut off, overlaps or is too small to tap (needs `npm install -g @playwright/cli`).

## Performance budgets

`lighthouserc.js` runs Lighthouse 5 times per page (mobile profile) and fails when the median misses a budget:

- Performance score ≥ 0.95
- LCP < 2.5 s
- CLS < 0.1
- Total blocking time < 200 ms (the lab stand-in for INP)
- JavaScript ≤ 160 KB transferred per page

Each motion level is measured on a device it is made for, with the same limits: low on Lighthouse's slow phone (processor slowed 4 times), medium on a middle phone (3 times), high on a strong one (2 times).

Pages: `/`, `/about`, `/projects`, `/blog`, `/contact` on low, `/` and `/projects` on medium and high (add new main pages to `pages`). Locally, `npm run build && npm run check:budgets` serves the build on port 3210 (the dev server owns 3000) against the API in `.env.local`. CI runs it in the Docker job against the production images (`LHCI_BASE_URL=http://localhost:3000`), so the pages are measured with a real API. One level alone: `npm run check:budgets -- medium`. Reports go to `.lighthouseci/<level>/` (gitignored).
