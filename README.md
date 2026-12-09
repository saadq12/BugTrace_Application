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

**Frontend:** React frontend planned.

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
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret

CLOUDINARY_CLOUD_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

Never commit your actual `.env` file.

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

## Current Development Status

- [x] Backend API implementation
- [x] Authentication
- [x] Workspace and membership management
- [x] Project management
- [x] Bug management
- [x] Attachments
- [x] Comments and notifications
- [x] Dashboard statistics
- [x] Search, filtering, and pagination
- [x] Swagger documentation
- [ ] React frontend
- [ ] Full-stack integration
- [ ] Production deployment

## Project Purpose

BugTrace is being developed as a practical full-stack software engineering project, focusing on REST API design, authentication, authorization, database relationships, and real-world development workflows.

## License

This project is currently under development.
