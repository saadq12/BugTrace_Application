import mongoose from "mongoose";
import app from "../src/app.js";
import connectDB from "../src/config/db.js";
import { validateEnvironment } from "../src/config/env.js";

let databaseReady;

export default async function handler(req, res) {
  validateEnvironment();

  if (mongoose.connection.readyState !== 1) {
    databaseReady ??= connectDB();
    await databaseReady;
  }

  return app(req, res);
}
