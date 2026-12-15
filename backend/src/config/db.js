
import mongoose from "mongoose";
import { inspect } from "node:util";
import { redactSensitiveValues } from "../utils/errorDiagnostics.js";

const sanitizeError = (error) => {
  if (!error) return null;

  return {
    name: error.name || "Error",
    message: redactSensitiveValues(
      String(error.message || error)
    ),
    code: error.code ? String(error.code) : undefined,
    syscall: error.syscall,
    hostname: error.hostname,
    address: error.address,
    port: error.port,
  };
};

const getMongoDiagnostics = (error) => {
  const servers = error?.reason?.servers;

  const serverDetails = servers
    ? Array.from(servers.entries()).map(([address, server]) => ({
        address: redactSensitiveValues(String(address)),
        type: server.type || "Unknown",
        error: sanitizeError(server.error),
      }))
    : [];

  return {
    name: error?.name || "Error",
    message: redactSensitiveValues(
      String(error?.message || error)
    ),
    code: error?.code ? String(error.code) : undefined,
    cause: sanitizeError(error?.cause),
    reasonType: error?.reason?.constructor?.name,
    servers: serverDetails,
  };
};

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = {
    conn: null,
    promise: null,
  };
}

export const connectDatabase = async () => {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    cached.promise = (async () => {
      try {
        if (!process.env.MONGO_DB_URL) {
          throw new Error("MONGO_DB_URL is missing");
        }

        console.log("Attempting MongoDB connection...");

        const mongooseInstance = await mongoose.connect(
          process.env.MONGO_DB_URL,
          {
            bufferCommands: false,
            maxPoolSize: 10,
            serverSelectionTimeoutMS: 15000,
            socketTimeoutMS: 45000,
            retryWrites: true,
          }
        );

        console.log("MongoDB connection established");

        return mongooseInstance;
      } catch (error) {
        console.error(
          "MongoDB detailed diagnostics:\n",
          inspect(
            {
              ...getMongoDiagnostics(error),
              topology: error?.reason,
            },
            {
              depth: null,
              colors: false,
              compact: false,
            }
          )
        );

        cached.promise = null;
        cached.conn = null;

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

    connectionPromise ??= Promise.resolve()
      .then(connect)
      .finally(() => {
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
