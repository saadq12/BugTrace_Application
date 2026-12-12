# BugTrace frontend

The React and TypeScript application is built with Vite. For local setup,
environment variables, backend requirements, and deployment instructions, see
the [repository README](../README.md).

## Local development

```sh
test -f .env || cp .env.example .env
npm ci
npm run dev
```

Set `VITE_API_URL` in `.env` to the backend API base URL, including `/api`.
Vite embeds this value in the frontend build; do not put secrets in it.

## Verification

```sh
npm test
npm run build
npm run lint
```
