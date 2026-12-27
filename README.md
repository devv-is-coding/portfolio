# Portfolio

Personal portfolio: a Next.js frontend and a FastAPI backend in one repository.

| Folder                   | What                                                    | Get started                                   |
| ------------------------ | ------------------------------------------------------- | --------------------------------------------- |
| [`frontend/`](frontend/) | Next.js 16, React 19, TypeScript, Tailwind v4                | `cd frontend && npm install && npm run dev`   |
| [`backend/`](backend/)   | FastAPI, Python 3.13, managed with [uv](https://docs.astral.sh/uv/) | `cd backend && uv sync && uv run fastapi dev` |

- Frontend: http://localhost:3000
- Backend: http://localhost:8000 (interactive API docs at `/docs`)

## Docker

Needs Docker Desktop. Run from the repo root:

```bash
docker compose up --watch                        # dev stack: next dev :3000 + fastapi dev :8000, host edits synced in
docker compose -f compose.prod.yaml up --build   # production images
```

## Checks

```bash
cd frontend && npm run check                                   # conventions, lint, types, unit tests
cd backend && uv run ruff check . && uv run mypy app tests && uv run pytest
```

CI (`.github/workflows/ci.yml`) runs the frontend checks, the backend checks, a Docker build + smoke test, and the commit-message check ([Conventional Commits](https://www.conventionalcommits.org)) on every push and pull request.

## Deployment

[`docs/deployment.md`](docs/deployment.md): one server with Docker and Caddy (`deploy/vps/`), or Vercel for the frontend; production settings and the checks after deploying.

[`docs/operations.md`](docs/operations.md): how the live site deploys (GitHub Actions for the API, Vercel for the site), rolls back, and is watched (Sentry errors, logs and uptime, free-plan usage), within the free plans.

[`docs/disaster-recovery.md`](docs/disaster-recovery.md): encrypted database backups outside Layerbase (`deploy/database/`), restoring them, and the recovery targets.

[`docs/privacy.md`](docs/privacy.md): what personal data the site holds, who processes it, how long it is kept (enforced by a daily/weekly purge), and the Philippine Data Privacy Act; the public policy is `/privacy`.

[`docs/incident-response.md`](docs/incident-response.md): what to do when someone gets in, a secret leaks or personal data is exposed, including notifying the National Privacy Commission within 72 hours.

## License

Copyright (c) 2026 Devin Bendaño. All rights reserved. This repository is public so you can read it and learn from it. You may use the ideas only: copying, publishing, reusing or selling my work isn't allowed without written permission. My name and my pictures are private and may not be used at all, not even for personal use. See [`LICENSE`](LICENSE).
