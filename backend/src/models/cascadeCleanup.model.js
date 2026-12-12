import mongoose from "mongoose";

const cascadeCleanupSchema = new mongoose.Schema(
  {
    bugId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ["pending", "completed"],
      default: "pending",
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    nextAttemptAt: {
      type: Date,
      default: Date.now,
    },
    lastErrorCode: {
      type: String,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

cascadeCleanupSchema.index({ status: 1, nextAttemptAt: 1 });

const CascadeCleanup = mongoose.model(
  "CascadeCleanup",
  cascadeCleanupSchema,
);

export default CascadeCleanup;
