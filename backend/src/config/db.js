
import mongoose from "mongoose";

const connectDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGO_DB_URL);

    console.log("MongoDB connection established");
  } catch (error) {
    console.error("Database connection failed", {
      name: error?.name || "Error",
      code:
        typeof error?.code === "string" || typeof error?.code === "number"
          ? String(error.code)
          : undefined,
    });
    throw error;
  }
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
