
import mongoose from "mongoose";
import { redactSensitiveValues } from "../utils/errorDiagnostics.js";

/**
 * Sanitizes a single topology/server error from the MongoDB driver.
 * Returns only address, name, message, and code — never credentials or URIs.
 */
const sanitizeServerError = (address, serverError) => {
  const name =
    typeof serverError?.name === "string" && serverError.name
      ? serverError.name
      : "Error";
  const message =
    typeof serverError?.message === "string"
      ? serverError.message
      : String(serverError);
  const code =
    typeof serverError?.code === "string" || typeof serverError?.code === "number"
      ? String(serverError.code)
      : undefined;

  return {
    address: redactSensitiveValues(String(address)),
    name: redactSensitiveValues(name),
    message: redactSensitiveValues(message),
    ...(code ? { code } : {}),
  };
};

/**
 * Extracts underlying topology/server errors from a MongoDB driver error
 * (e.g. MongoServerSelectionError.reason). Covers DNS/SRV, TCP, TLS,
 * authentication, and replica-set selection failures.
 */
const extractServerErrors = (error) => {
  if (!error?.reason || !(error.reason instanceof Map)) return [];

  const serverErrors = [];
  for (const [address, serverError] of error.reason.entries()) {
    serverErrors.push(sanitizeServerError(address, serverError));
  }
  return serverErrors;
};

/**
 * Redacts a MongoDB connection string for safe logging.
 * Shows only protocol, host, and database name; masks username/password.
 */
const redactMongoUrl = (url) => {
  if (!url) return "[MONGO_DB_URL not set]";
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//****:****@${parsed.host}${parsed.pathname}`;
  } catch {
    return "[unable to parse MONGO_DB_URL]";
  }
};

/**
 * Fetches the instance's outbound public IP (best-effort, never throws).
 * Used to confirm whether Render's outbound IP matches the Atlas whitelist.
 */
const fetchOutboundIp = async () => {
  try {
    const response = await fetch("https://api.ipify.org", {
      signal: AbortSignal.timeout(5000),
    });
    return (await response.text()).trim() || "unknown";
  } catch (error) {
    return `[ip fetch failed: ${error?.message ?? String(error)}]`;
  }
};

/**
 * Mongoose connection cache reused across serverless invocations.
 *
 * Stored on the global object so warm function instances (and hot reloads)
 * reuse the same connection instead of opening a new one per request,
 * which prevents connection storms and MongooseServerSelectionError in
 * Vercel's stateless environment.
 *
 * Shape: { conn: mongoose.Mongoose | null, promise: Promise | null }
 */
let cached = global.mongoose;
if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

/**
 * Establishes (or reuses) the Mongoose connection.
 *
 * Lazy: connects only on first call — nothing runs at module scope.
 * Concurrent calls share a single in-flight connection promise so duplicate
 * connections are never created. Resolved connections are cached in
 * cached.conn and returned directly on subsequent calls.
 */
export const connectDatabase = async () => {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    cached.promise = (async () => {
      try {
        // ---- Diagnostic logging (temporary, for Render IP allowlist debugging) ----
        const outboundIp = await fetchOutboundIp();
        console.log("[db diagnostics] connecting to MongoDB", {
          mongoUrl: redactMongoUrl(process.env.MONGO_DB_URL),
          outboundIp,
        });
        // --------------------------------------------------------------------------

        const mongooseInstance = await mongoose.connect(
          process.env.MONGO_DB_URL,
          {
            bufferCommands: false,
            maxPoolSize: 10,
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
            autoSelectFamily: false,
          },
        );

        console.log("MongoDB connection established");
        return mongooseInstance;
      } catch (error) {
        const diagnostics = {
          name:
            typeof error?.name === "string" && error.name
              ? error.name
              : "Error",
          code:
            typeof error?.code === "string" || typeof error?.code === "number"
              ? String(error.code)
              : undefined,
        };

        const serverErrors = extractServerErrors(error);
        if (serverErrors.length > 0) {
          diagnostics.serverErrors = serverErrors;
        }

        console.error("Database connection failed", diagnostics);
        throw error;
      }
    })();
  }

  cached.conn = await cached.promise;
  return cached.conn;
};

export const createDatabaseConnectionManager = ({
  isConnected,
  connect,
}) => {
  let connectionPromise;

  return async () => {
    if (isConnected()) return;

    connectionPromise ??= Promise.resolve().then(connect).finally(() => {
      connectionPromise = undefined;
    });

    await connectionPromise;
  };
};

const connectDB = createDatabaseConnectionManager({
  isConnected: () => mongoose.connection.readyState === 1,
  connect: connectDatabase,
});

export default connectDB;
