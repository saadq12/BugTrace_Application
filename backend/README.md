# BugTrace — Bug Reporting & Management Platform

BugTrace is a full-stack bug reporting and management platform designed to help development teams report, track, assign, and resolve software bugs within organized workspaces and projects.

## Features

- User registration and authentication using JWT.
- Workspace creation and membership management.
- Role-based access control.
- Project management.
- Bug reporting with severity and priority levels.
- Bug assignment and status management.
- File attachments using Cloudinary.
- Bug comments and notifications.
- Dashboard statistics and analytics.
- Search, filtering, and pagination.
- Interactive API documentation using Swagger.

## Technology Stack

**Backend**
- Node.js
- Express.js
- MongoDB
- Mongoose
- JSON Web Tokens
- bcrypt
- Cloudinary
- Swagger / OpenAPI

**Frontend:** See the [repository README](../README.md) for the full-stack setup.

## Project Structure

```text
bugtrace-backend/
├── src/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   └── app.js
├── .env.example
├── .gitignore
├── package.json
└── server.js
```

## Installation

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
cd bugtrace-backend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file using `.env.example` as a reference.

Required variables:

```env
PORT=3000
MONGO_DB_URL=mongodb://127.0.0.1:27017/bugtrace
JWT_SECRET=replace-with-a-long-random-secret

CLOUDINARY_CLOUD_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
CORS_ORIGINS=http://localhost:5173,http://localhost:4173
REQUEST_BODY_LIMIT=100kb
AUTH_RATE_LIMIT_WINDOW_MS=900000
AUTH_RATE_LIMIT_MAX=20
```

Never commit your actual `.env` file.

### Authentication rate limiting

Login and registration requests share an in-memory limiter. It is suitable for
a single-server deployment, but state is lost on restart and is not shared
between multiple server instances. The server does not trust forwarded IP
headers for this limiter.

## Data lifecycle and cleanup policy

| Resource | Lifecycle policy |
| --- | --- |
| Workspace | Deletion archives the workspace. Its memberships, projects, bugs, comments, notifications, and attachments are preserved and remain inaccessible through active-workspace routes. |
| Project | Deletion archives the project. Its bugs, comments, notifications, and attachments are preserved. Project-scoped routes and notifications exclude archived projects. |
| Bug | Deletion is physical, matching the existing API behavior. Comments and notifications are deleted. Cloudinary attachments are deleted only after the bug deletion is confirmed in MongoDB. |
| Comment | Comments are created only for a bug in the requested workspace and project. A bug deletion removes its comments; standalone comment deletion remains limited to its author or a workspace owner/manager. |
| Workspace membership | Removal marks membership inactive, unassigns that user's bugs in the workspace, and removes that recipient's workspace notifications. Projects and bugs shared with other members are preserved. Invitations can be reissued for inactive memberships. |
| User | There is no user-deletion endpoint. Removing a membership does not delete the user or shared records. |

Attachment uploads are registered with their uploader, workspace, project, and
Cloudinary public ID. A bug can attach only an unused upload from that exact
context. Bug deletion first records a durable cleanup task, then removes the
bug. The retry worker waits until the bug is absent before deleting comments,
notifications, and Cloudinary files. Cloudinary failures remain in the
attachment cleanup state with a retry time and a safe error code; `not found`
is treated as an idempotent success. Files referenced by another bug are kept.
Unclaimed uploads expire after 24 hours and enter the same cleanup flow.

The database operations use durable outbox records and compensating updates
rather than assuming MongoDB transactions are available. This supports
standalone MongoDB deployments. Bug updates use Mongoose optimistic
concurrency; attachment claims use conditional updates and a unique partial
index to prevent reuse. A worker runs at server startup and periodically.
Because cleanup is in-process, a cleanup worker must run in at least one
backend instance; concurrent workers are safe because cleanup operations are
idempotent.

### Data-integrity integration tests

The integration suite uses a disposable MongoDB database and is skipped by
`npm test` when `MONGO_TEST_URL` is unset. Run it against a local or test
MongoDB instance:

```bash
MONGO_TEST_URL=mongodb://127.0.0.1:27017/bugtrace_test npm run test:integration
```

The configured database is dropped by the integration suite after completion.
Use a dedicated test database only; never point `MONGO_TEST_URL` at production
or a database containing data you need.

### 4. Start the development server

```bash
npm run dev
```

Server runs at:

`http://localhost:3000`

## API Documentation

BugTrace uses Swagger UI for interactive API documentation and testing.

Once the backend is running, visit:

`http://localhost:3000/api-docs`

## Full-stack setup

The frontend is in `../frontend`. See the [repository README](../README.md) for
environment configuration, local startup, tests, and deployment preparation.

## Project Purpose

BugTrace is being developed as a practical full-stack software engineering project, focusing on REST API design, authentication, authorization, database relationships, and real-world development workflows.

## License

This project is currently under development.
