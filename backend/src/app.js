import dns from "node:dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]);

import express from "express";
import cors from "cors";
import "dotenv/config";
import mongoose from "mongoose";
import authRoutes from "./routes/authRoutes.js";
import workspaceRoutes from "./routes/workspaceRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import bugRoutes from "./routes/bugRoutes.js";
import commentRoutes from "./routes/commentRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import { errorHandler } from "./middleware/errorMiddleware.js";
import { runMongoDiagnostics } from "./utils/mongoDiagnostics.js";
import swaggerUi from "swagger-ui-express";
import swaggerSpec from "./config/swagger.js";
import connectDB from "./config/db.js";
import { validateEnvironment } from "./config/env.js";
import {
  processPendingAttachmentCleanups,
  processPendingCascadeCleanups,
} from "./services/cascadeCleanupService.js";

const app = express();

app.disable("x-powered-by");

const allowedOrigins = (
  process.env.CORS_ORIGINS ||
  (process.env.NODE_ENV === "production"
    ? ""
    : "http://localhost:5173,http://localhost:4173")
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Origin is not allowed by CORS"));
  },
  methods: ["GET", "HEAD", "POST", "PATCH", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
  optionsSuccessStatus: 204,
}));

export const initializeServerlessRequest = async (_req, _res, next) => {
  let stage = "environment_validation";

  try {
    validateEnvironment({
      nodeEnv: process.env.NODE_ENV || process.env.VERCEL_ENV,
    });

    stage = "mongodb_connection";
    await connectDB();
    next();
  } catch (error) {
    const initializationError =
      error instanceof Error ? error : new Error(String(error));
    initializationError.initializationStage = stage;
    next(initializationError);
  }
};

if (process.env.VERCEL) {
  app.use(initializeServerlessRequest);
}

app.use(express.json({ limit: process.env.REQUEST_BODY_LIMIT || "100kb" }));
app.use(express.urlencoded({
  extended: false,
  limit: process.env.REQUEST_BODY_LIMIT || "100kb",
}));

app.use("/api/auth", authRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/bugs", bugRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "BugTrace API is running",
  });
});

app.get("/health", (req, res) => {
  const isDatabaseConnected = mongoose.connection.readyState === 1;
  return res.status(isDatabaseConnected ? 200 : 503).json({
    success: isDatabaseConnected,
    status: isDatabaseConnected ? "ok" : "unavailable",
  });
});

// TEMPORARY — MongoDB Atlas connectivity diagnostic. REMOVE AFTER DIAGNOSIS.
// Checks SRV/TXT DNS resolution, hostname resolution, and TCP connectivity
// to port 27017 from the Render runtime. Protected by DIAGNOSTIC_SECRET.
// Never logs or returns the MongoDB URI, username, or password.
app.get("/api/internal/diagnostics/mongodb", async (req, res) => {
  const configuredSecret = process.env.DIAGNOSTIC_SECRET;
  const suppliedSecret =
    req.get("x-diagnostic-secret") ||
    req.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (!configuredSecret || suppliedSecret !== configuredSecret) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized diagnostic request",
    });
  }

  try {
    const diagnostic = await runMongoDiagnostics(process.env.MONGO_DB_URL);
    return res.status(200).json({ success: true, diagnostic });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Diagnostic request failed",
      errorCode:
        typeof error?.code === "string" && error.code
          ? error.code
          : "UnknownError",
    });
  }
});

app.all("/api/internal/cleanup", async (req, res) => {
  const configuredSecret =
    process.env.CLEANUP_SCHEDULE_SECRET || process.env.CRON_SECRET;
  const suppliedSecret =
    req.get("x-cleanup-secret") ||
    req.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (!configuredSecret || suppliedSecret !== configuredSecret) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized cleanup request",
    });
  }

  try {
    await Promise.all([
      processPendingCascadeCleanups(),
      processPendingAttachmentCleanups(),
    ]);
    return res.status(200).json({
      success: true,
      message: "Cleanup tasks processed",
    });
  } catch (error) {
    console.error("Scheduled cleanup failed", {
      name: error?.name || "Error",
      code:
        typeof error?.code === "string" || typeof error?.code === "number"
          ? String(error.code)
          : undefined,
    });
    return res.status(500).json({
      success: false,
      message: "Cleanup tasks failed",
    });
  }
});

app.use(errorHandler);

export default app;
