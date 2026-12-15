
import mongoose from "mongoose";
import tls from "node:tls";
import { inspect } from "node:util";
import { redactSensitiveValues } from "../utils/errorDiagnostics.js";

const ATLAS_HOSTS = [
  "ac-z3ywks1-shard-00-00.rx3ipux.mongodb.net",
  "ac-z3ywks1-shard-00-01.rx3ipux.mongodb.net",
  "ac-z3ywks1-shard-00-02.rx3ipux.mongodb.net",
];

const testAtlasTLS = (host) =>
  new Promise((resolve) => {
    const socket = tls.connect({
      host,
      port: 27017,
      servername: host,
      rejectUnauthorized: true,
      timeout: 10000,
    });

    socket.once("secureConnect", () => {
      console.log(`TLS SUCCESS: ${host}`);
      console.log(`TLS Protocol: ${socket.getProtocol()}`);
      socket.destroy();
      resolve();
    });

    socket.once("error", (error) => {
      console.error(
        `TLS FAILED: ${host}`,
        error.code,
        redactSensitiveValues(error.message)
      );
      resolve();
    });

    socket.once("timeout", () => {
      console.error(`TLS TIMEOUT: ${host}`);
      socket.destroy();
      resolve();
    });
  });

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

        console.log("Starting Atlas TLS diagnostics...");

        await Promise.all(
          ATLAS_HOSTS.map((host) => testAtlasTLS(host))
        );

        console.log("Atlas TLS diagnostics completed.");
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
