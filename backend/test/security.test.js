import assert from "node:assert/strict";
import { before, after, test } from "node:test";

process.env.NODE_ENV = "test";
process.env.CORS_ORIGINS =
  " https://bugtrace-app.vercel.app , http://localhost:5173 , http://localhost:4173 ";
process.env.REQUEST_BODY_LIMIT = "100kb";
process.env.AUTH_RATE_LIMIT_WINDOW_MS = "60000";
process.env.AUTH_RATE_LIMIT_MAX = "2";
process.env.CRON_SECRET = "security-test-cron-secret";

const {
  default: app,
  initializeServerlessRequest,
} = await import("../src/app.js");

let server;
let baseUrl;

const resetAuthLimiter = async () => {
  const { authLimiter } = await import("../src/routes/authRoutes.js");
  authLimiter.resetKey("127.0.0.1");
  authLimiter.resetKey("::ffff:127.0.0.1");
};

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
});

test("allows a configured CORS origin", async () => {
  const response = await fetch(`${baseUrl}/`, {
    headers: { Origin: "http://localhost:5173" },
  });

  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get("access-control-allow-origin"),
    "http://localhost:5173",
  );
});

test("allows the production frontend origin exactly without credentials", async () => {
  const response = await fetch(`${baseUrl}/`, {
    headers: { Origin: "https://bugtrace-app.vercel.app" },
  });

  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get("access-control-allow-origin"),
    "https://bugtrace-app.vercel.app",
  );
  assert.equal(response.headers.get("access-control-allow-credentials"), null);

  const mismatchedResponse = await fetch(`${baseUrl}/`, {
    headers: { Origin: "https://bugtrace-app.vercel.app/" },
  });
  assert.equal(mismatchedResponse.status, 403);
  assert.equal(
    mismatchedResponse.headers.get("access-control-allow-origin"),
    null,
  );
});

test("readiness health check reports database availability without details", async () => {
  const response = await fetch(`${baseUrl}/health`);
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.deepEqual(body, {
    success: false,
    status: "unavailable",
  });
});

test("rejects an origin outside the configured allowlist", async () => {
  const response = await fetch(`${baseUrl}/`, {
    headers: { Origin: "https://untrusted.example" },
  });

  assert.equal(response.status, 403);

  const body = await response.json();
  assert.equal(body.success, false);
  assert.equal(body.message, "Origin is not allowed");
});

test("rejects unauthorized cleanup execution", async () => {
  const savedCleanupSecret = process.env.CLEANUP_SCHEDULE_SECRET;
  const savedCronSecret = process.env.CRON_SECRET;
  delete process.env.CLEANUP_SCHEDULE_SECRET;
  delete process.env.CRON_SECRET;
  try {
    const response = await fetch(`${baseUrl}/api/internal/cleanup`, {
      method: "POST",
    });

    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {
      success: false,
      message: "Unauthorized cleanup request",
    });
  } finally {
    if (savedCleanupSecret !== undefined) {
      process.env.CLEANUP_SCHEDULE_SECRET = savedCleanupSecret;
    }
    if (savedCronSecret !== undefined) {
      process.env.CRON_SECRET = savedCronSecret;
    }
  }
});

test("handles CORS preflight requests", async () => {
  for (const [origin, expectedStatus] of [
    ["https://bugtrace-app.vercel.app", 204],
    ["https://untrusted.example", 403],
  ]) {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type,authorization",
      },
    });

    assert.equal(response.status, expectedStatus);

    if (expectedStatus === 204) {
      assert.equal(
        response.headers.get("access-control-allow-origin"),
        origin,
      );
      assert.match(
        response.headers.get("access-control-allow-methods") || "",
        /\bPOST\b/,
      );
      assert.match(
        response.headers.get("access-control-allow-headers") || "",
        /\bauthorization\b/i,
      );
      assert.match(
        response.headers.get("access-control-allow-headers") || "",
        /\bcontent-type\b/i,
      );
      assert.equal(
        response.headers.get("access-control-allow-credentials"),
        null,
      );
    } else {
      assert.equal(
        response.headers.get("access-control-allow-origin"),
        null,
      );
    }
  }

  const patchResponse = await fetch(
    `${baseUrl}/api/auth/change-password`,
    {
      method: "OPTIONS",
      headers: {
        Origin: "https://bugtrace-app.vercel.app",
        "Access-Control-Request-Method": "PATCH",
        "Access-Control-Request-Headers": "authorization,content-type",
      },
    },
  );
  assert.equal(patchResponse.status, 204);
  assert.match(
    patchResponse.headers.get("access-control-allow-methods") || "",
    /\bPATCH\b/,
  );
});

test("rejects invalid login input", async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.equal(body.message, "Please provide all required fields");
});

test("rejects numeric registration name and email values", async () => {
  for (const body of [
    { name: 123, email: "valid@example.com", password: "password1" },
    { name: "Valid Name", email: 123, password: "password1" },
  ]) {
    await resetAuthLimiter();
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    assert.equal(response.status, 400);
  }
});

test("rejects object-valued passwords", async () => {
  for (const path of ["/api/auth/register", "/api/auth/login"]) {
    await resetAuthLimiter();
    const body =
      path.endsWith("/register")
        ? { name: "Valid Name", email: "valid@example.com", password: {} }
        : { email: "valid@example.com", password: {} };

    const response = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    assert.equal(response.status, 400);
  }
});

test("rejects missing and whitespace-only fields", async () => {
  for (const body of [
    {},
    { name: " ", email: " ", password: " " },
  ]) {
    await resetAuthLimiter();
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    assert.equal(response.status, 400);
  }
});

test("validates password-change fields", async () => {
  const { authController } = await import(
    "../src/controllers/authController.js"
  );

  for (const body of [
    {},
    { currentPassword: " ", newPassword: " " },
    { currentPassword: 123, newPassword: "password1" },
  ]) {
    let statusCode = 0;
    let responseBody = null;
    const req = { body };
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(payload) {
        responseBody = payload;
        return this;
      },
    };

    await authController.changePassword(req, res);
    assert.equal(statusCode, 400);
    assert.equal(typeof responseBody.message, "string");
  }
});

test("centralized error handling logs sanitized diagnostics without exposing details to clients", async () => {
  const { errorHandler } = await import(
    "../src/middleware/errorMiddleware.js"
  );
  const previousNodeEnv = process.env.NODE_ENV;
  const previousMongoUrl = process.env.MONGO_DB_URL;
  const previousJwtSecret = process.env.JWT_SECRET;
  const previousCloudinaryApiKey = process.env.CLOUDINARY_API_KEY;
  const previousCloudinaryApiSecret = process.env.CLOUDINARY_API_SECRET;
  const originalConsoleError = console.error;
  const diagnostics = [];
  let statusCode = 0;
  let responseBody = null;
  process.env.MONGO_DB_URL =
    "mongodb://diagnostic-user:diagnostic-password@db.example.test/bugtrace";
  process.env.JWT_SECRET = "diagnostic-jwt-secret-value";
  process.env.CLOUDINARY_API_KEY = "diagnostic-cloudinary-key";
  process.env.CLOUDINARY_API_SECRET = "diagnostic-cloudinary-secret";
  process.env.NODE_ENV = "production";
  console.error = (...args) => diagnostics.push(args);
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      responseBody = payload;
      return this;
    },
  };

  try {
    const cloudinaryBasicCredential = Buffer.from(
      `${process.env.CLOUDINARY_API_KEY}:${process.env.CLOUDINARY_API_SECRET}`,
    ).toString("base64");
    const requestJwt =
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyIn0.synthetic-signature";
    const initializationError = Object.assign(
      new Error(
        `Mongo connection failed mongodb://diagnostic-user:diagnostic-password@db.example.test/bugtrace; token=diagnostic-jwt-secret-value; password=request-password; Authorization: Bearer request-jwt-token; raw JWT ${requestJwt}; Basic ${cloudinaryBasicCredential}`,
      ),
      {
        initializationStage: "mongodb_connection",
        statusCode: 503,
      },
    );
    errorHandler(
      initializationError,
      {
        originalUrl: "/api/test?token=secret-token",
        path: "/api/test",
        method: "POST",
        body: { password: "request-password" },
        get(name) {
          return name.toLowerCase() === "authorization"
            ? "Bearer request-jwt-token"
            : undefined;
        },
      },
      res,
    );

    assert.equal(statusCode, 500);
    assert.equal(responseBody.message, "Internal server error");
    assert.equal(diagnostics.length, 1);
    const firstDiagnostic = JSON.stringify(diagnostics[0]);
    assert.match(firstDiagnostic, /mongodb_connection/);
    assert.match(firstDiagnostic, /Mongo connection failed/);
    assert.match(firstDiagnostic, /stack/);
    assert.equal(diagnostics[0][1].path, "/api/test");
    assert.doesNotMatch(
      JSON.stringify(diagnostics),
      /diagnostic-password|diagnostic-jwt-secret-value|diagnostic-cloudinary-key|diagnostic-cloudinary-secret|secret-token|request-password|request-jwt-token|synthetic-signature|Basic [A-Za-z0-9+/=]+/,
    );

    errorHandler(
      Object.assign(new Error("database credentials and internal details"), {
        statusCode: 503,
      }),
      { originalUrl: "/api/test?password=secret", path: "/api/test", method: "GET" },
      res,
    );

    assert.equal(statusCode, 500);
    assert.deepEqual(responseBody, {
      success: false,
      message: "Internal server error",
    });
    assert.doesNotMatch(JSON.stringify(responseBody), /database credentials|internal details/);
  } finally {
    console.error = originalConsoleError;
    if (previousNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousNodeEnv;
    }
    if (previousMongoUrl === undefined) {
      delete process.env.MONGO_DB_URL;
    } else {
      process.env.MONGO_DB_URL = previousMongoUrl;
    }
    if (previousJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousJwtSecret;
    }
    if (previousCloudinaryApiKey === undefined) {
      delete process.env.CLOUDINARY_API_KEY;
    } else {
      process.env.CLOUDINARY_API_KEY = previousCloudinaryApiKey;
    }
    if (previousCloudinaryApiSecret === undefined) {
      delete process.env.CLOUDINARY_API_SECRET;
    } else {
      process.env.CLOUDINARY_API_SECRET = previousCloudinaryApiSecret;
    }
  }
});

test("serverless initialization reports environment-validation failures by stage", async () => {
  const previousMongoUrl = process.env.MONGO_DB_URL;
  delete process.env.MONGO_DB_URL;
  let initializationError;

  try {
    await initializeServerlessRequest({}, {}, (error) => {
      initializationError = error;
    });

    assert.match(initializationError.message, /MONGO_DB_URL/);
    assert.equal(
      initializationError.initializationStage,
      "environment_validation",
    );
  } finally {
    if (previousMongoUrl === undefined) {
      delete process.env.MONGO_DB_URL;
    } else {
      process.env.MONGO_DB_URL = previousMongoUrl;
    }
  }
});

test("database connection manager retries after failure and reuses a live connection", async () => {
  const { createDatabaseConnectionManager } = await import(
    "../src/config/db.js"
  );
  let connected = false;
  let attempts = 0;
  let resolveConnection;
  const ensureConnection = createDatabaseConnectionManager({
    isConnected: () => connected,
    connect() {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("temporary connection failure");
      }
      return new Promise((resolve) => {
        resolveConnection = () => {
          connected = true;
          resolve();
        };
      });
    },
  });

  await assert.rejects(ensureConnection(), /temporary connection failure/);
  const firstConnection = ensureConnection();
  const concurrentConnection = ensureConnection();
  await Promise.resolve();
  assert.equal(attempts, 2);
  resolveConnection();
  await Promise.all([firstConnection, concurrentConnection]);
  await ensureConnection();

  assert.equal(attempts, 2);
});

test("keeps the existing unauthenticated response contract", async () => {
  const response = await fetch(`${baseUrl}/api/auth/me`);

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    message: "Not authorized, no token",
  });
});

test("environment validation rejects missing variables", async () => {
  const { validateEnvironment } = await import(
    "../src/config/env.js"
  );
  const saved = {};
  for (const name of [
    "MONGO_DB_URL",
    "JWT_SECRET",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
  ]) {
    saved[name] = process.env[name];
    delete process.env[name];
  }

  assert.throws(
    () => validateEnvironment({ nodeEnv: "development" }),
    /Missing required environment variables/,
  );

  for (const [name, value] of Object.entries(saved)) {
    if (value !== undefined) process.env[name] = value;
  }
});

test("environment validation rejects insecure production CORS origins", async () => {
  const { validateEnvironment } = await import(
    "../src/config/env.js"
  );
  const saved = {
    MONGO_DB_URL: process.env.MONGO_DB_URL,
    JWT_SECRET: process.env.JWT_SECRET,
    CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
    CORS_ORIGINS: process.env.CORS_ORIGINS,
  };

  process.env.MONGO_DB_URL =
    "mongodb://127.0.0.1:27017/bugtrace";
  process.env.JWT_SECRET =
    "test-jwt-secret-that-is-at-least-32-characters";
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.CLOUDINARY_API_KEY = "test-key";
  process.env.CLOUDINARY_API_SECRET = "test-secret";
  process.env.CORS_ORIGINS = "http://localhost:5173";

  assert.throws(
    () => validateEnvironment({ nodeEnv: "production" }),
    /Invalid environment variables: CORS_ORIGINS/,
  );

  for (const [name, value] of Object.entries(saved)) {
    if (value !== undefined) process.env[name] = value;
  }
});

test("environment validation rejects malformed MongoDB URLs and public API URLs", async () => {
  const { validateEnvironment } = await import(
    "../src/config/env.js"
  );
  const names = [
    "MONGO_DB_URL",
    "JWT_SECRET",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "CORS_ORIGINS",
    "API_PUBLIC_URL",
  ];
  const saved = Object.fromEntries(
    names.map((name) => [name, process.env[name]]),
  );

  process.env.MONGO_DB_URL = "mongodb://";
  process.env.JWT_SECRET = "test-jwt-secret-that-is-at-least-32-characters";
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.CLOUDINARY_API_KEY = "test-key";
  process.env.CLOUDINARY_API_SECRET = "test-secret";
  process.env.CORS_ORIGINS = "https://frontend.example.test";
  process.env.API_PUBLIC_URL = "https://api.example.test/path";

  try {
    assert.throws(
      () => validateEnvironment({ nodeEnv: "production" }),
      /Invalid environment variables: MONGO_DB_URL, API_PUBLIC_URL/,
    );
  } finally {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});

test("database connection diagnostics never include raw errors", async () => {
  const mongoose = (await import("mongoose")).default;
  const connectDB = (await import("../src/config/db.js")).default;
  const originalConnect = mongoose.connect;
  const originalConsoleError = console.error;
  const diagnostics = [];

  mongoose.connect = async () => {
    throw new Error("sensitive connection details");
  };
  console.error = (...args) => diagnostics.push(args);

  try {
    await assert.rejects(connectDB(), /sensitive connection details/);
    assert.doesNotMatch(JSON.stringify(diagnostics), /sensitive connection details/);
  } finally {
    mongoose.connect = originalConnect;
    console.error = originalConsoleError;
  }
});

test("rejects request bodies above the configured limit", async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ padding: "x".repeat(110 * 1024) }),
  });

  assert.equal(response.status, 413);

  const body = await response.json();
  assert.equal(body.success, false);
  assert.equal(body.message, "Request body is too large");
});

test("rate limits authentication requests", async () => {
  for (const path of ["/api/auth/register", "/api/auth/login"]) {
    await resetAuthLimiter();
    let lastStatus = 0;

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const body =
        path.endsWith("/register")
          ? {}
          : { email: "missing@example.com", password: "wrongpassword" };

      const response = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      lastStatus = response.status;
    }

    assert.equal(lastStatus, 429);
  }
});
