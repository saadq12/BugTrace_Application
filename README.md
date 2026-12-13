# BugTrace

BugTrace is a collaborative bug-tracking platform for development teams. It
supports workspaces and memberships, projects, bug tracking, comments,
attachments, notifications, and workspace dashboards.

## Technology

- Backend: Node.js, Express, MongoDB, Mongoose, JWT, Cloudinary, Swagger
- Frontend: React, TypeScript, Vite, React Router, Axios, TanStack Query, Zustand
- Node.js 22 is the recommended runtime for local development and deployment.

## Repository layout

```text
backend/   Express API, MongoDB models, API tests, and lifecycle cleanup
frontend/  React application, API services, and component/workflow tests
.github/   CI workflow
```

## Local setup

Use separate terminals for the API and frontend.

### Backend

1. Start a local MongoDB instance, or use a dedicated development database.
2. Create `backend/.env` from `backend/.env.example`.
3. Replace the JWT and Cloudinary placeholders with private values. The JWT
   secret must be at least 32 characters. Never commit or share `.env`.
4. Install and start the API:

   ```sh
   cd backend
   npm ci
   npm run dev
   ```

The API listens on `PORT` (3000 in the example). Swagger UI is available at
`/api-docs`; the readiness endpoint is `/health`.

### Frontend

1. Create `frontend/.env` from `frontend/.env.example`.
2. Set `VITE_API_URL` to the backend URL (local default:
   `http://localhost:3000/api`). The frontend adds `/api` when it is omitted
   and does not duplicate it when the value already ends with `/api`.
3. Install and start the frontend:

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

Vite environment variables are embedded at build time. Do not put credentials
or other secrets in frontend variables.

## Environment variables

Backend variables:

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime mode; use `production` for deployment. |
| `PORT` | HTTP port; defaults to 5000 if unset. |
| `MONGO_DB_URL` | MongoDB connection URI. |
| `JWT_SECRET` | Private signing secret, at least 32 characters. |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret. |
| `CORS_ORIGINS` | Comma-separated frontend origins; production origins must use HTTPS. |
| `API_PUBLIC_URL` | Optional public API origin used by Swagger; set it in deployment. |
| `CRON_SECRET` or `CLEANUP_SCHEDULE_SECRET` | Required in production to authorize scheduled cleanup. |
| `REQUEST_BODY_LIMIT` | Express request-body limit; defaults to `100kb`. |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Authentication limiter window; defaults to 15 minutes. |
| `AUTH_RATE_LIMIT_MAX` | Authentication requests per window; defaults to 20. |

`MONGO_TEST_URL` is test-only. It must point to a dedicated disposable database:
the integration suite clears test collections and drops that database.

## Tests and builds

```sh
cd backend
npm test
npm run test:integration
find src test -type f -name '*.js' -print0 | xargs -0 -n1 node --check
node --check server.js

cd ../frontend
npm test
npm run build
npm run lint
```

The backend integration suite requires `MONGO_TEST_URL`. Frontend lint is
configured, although the current development environment has reported an
`oxlint` illegal-instruction failure; see the known limitations below.

## Deployment preparation

Deploy the existing components separately; no production deployment is
performed by this repository workflow:

1. Provision MongoDB reachable by the backend and restrict network access to
   the backend service.
2. Configure a Cloudinary account for attachment storage.
3. Deploy the backend on Vercel with `backend/` as the project root. Configure
   all backend variables above, use a strong private JWT secret, and set
   `NODE_ENV=production`, `API_PUBLIC_URL=https://<api-host>`, and
   `CORS_ORIGINS=https://<frontend-host>`.
4. Deploy `frontend/` as a static site. Set `VITE_API_URL` at build time to
   the backend origin (without `/api`), then build with
   `npm ci && npm run build`. For the BugTrace production sites, use
   `VITE_API_URL=https://backend-bugtrace-8p7l.vercel.app` and
   `CORS_ORIGINS=https://bugtrace-app.vercel.app`.
5. After deployment, verify `/health` returns HTTP 200, `/api-docs` points to
   the deployed API, the frontend can authenticate, and an attachment upload
   succeeds. Configure the host's health check to use `/health`.

The backend starts only after MongoDB connects. On SIGINT/SIGTERM it stops
accepting requests and closes the MongoDB connection. The in-memory
authentication limiter is appropriate only for a single backend instance:
its counters reset on restart and are not shared across instances. If scaling
to multiple backend instances, use a shared limiter store before relying on
the configured per-client limit.

## Data lifecycle

Workspace and project deletion archive records. Bug deletion removes comments
and notifications and queues attachment cleanup. Cloudinary deletion failures
remain retryable. Removing a member deactivates membership and preserves shared
workspace data. See [backend/README.md](backend/README.md) for the detailed
lifecycle and cleanup policy.

## Current verification limitations

- Integration tests require an isolated MongoDB instance; never configure
  `MONGO_TEST_URL` with production or valuable data.
- Cloudinary operations require valid credentials and were not exercised by
  ordinary unit tests.
- Browser-based end-to-end testing requires a running API, MongoDB, and
  Cloudinary configuration; the automated frontend suite currently uses
  component/workflow tests.
- `npm audit` reports moderate `glob` advisories through `swagger-jsdoc`; the
  current compatible dependency tree has no non-breaking automatic fix.
