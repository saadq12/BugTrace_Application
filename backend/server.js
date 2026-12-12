
import "dotenv/config";
import mongoose from "mongoose";
import app from "./src/app.js";
import connectDB from "./src/config/db.js";
import { validateEnvironment } from "./src/config/env.js";
import { startCascadeCleanupWorker } from "./src/services/cascadeCleanupService.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    validateEnvironment();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  await connectDB();

  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(PORT);
    listener.once("listening", () => resolve(listener));
    listener.once("error", reject);
  });
  console.log(`BugTrace server running on port ${PORT}`);
  const cleanupTimer = startCascadeCleanupWorker();

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}; shutting down`);
    clearInterval(cleanupTimer);

    server.close(async (error) => {
      if (error) {
        console.error("HTTP server shutdown failed", {
          name: error.name || "Error",
          code:
            typeof error.code === "string" || typeof error.code === "number"
              ? String(error.code)
              : undefined,
        });
        process.exitCode = 1;
      }

      try {
        await mongoose.disconnect();
      } catch (disconnectError) {
        console.error("MongoDB shutdown failed", {
          name: disconnectError?.name || "Error",
          code:
            typeof disconnectError?.code === "string" ||
            typeof disconnectError?.code === "number"
              ? String(disconnectError.code)
              : undefined,
        });
        process.exitCode = 1;
      }
    });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
};

startServer().catch(async (error) => {
  console.error("Server startup failed", {
    name: error?.name || "Error",
    code:
      typeof error?.code === "string" || typeof error?.code === "number"
        ? String(error.code)
        : undefined,
  });
  try {
    await mongoose.disconnect();
  } catch (disconnectError) {
    console.error("MongoDB shutdown failed", {
      name: disconnectError?.name || "Error",
      code:
        typeof disconnectError?.code === "string" ||
        typeof disconnectError?.code === "number"
          ? String(disconnectError.code)
          : undefined,
    });
  }
  process.exitCode = 1;
});
