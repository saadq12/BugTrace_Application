
import mongoose from "mongoose";

const connectDB = async () => {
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

export default connectDB;
