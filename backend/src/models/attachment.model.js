import mongoose from "mongoose";

const attachmentSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      required: true,
      unique: true,
    },
    url: {
      type: String,
      required: true,
    },
    filename: {
      type: String,
      required: true,
    },
    fileType: {
      type: String,
      required: true,
    },
    resourceType: {
      type: String,
      enum: ["image", "video"],
      required: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    bug: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Bug",
      default: null,
    },
    status: {
      type: String,
      enum: ["uploaded", "attached", "cleanup_pending", "cleaned", "retained"],
      default: "uploaded",
      required: true,
    },
    cleanupAttempts: {
      type: Number,
      default: 0,
    },
    nextCleanupAt: {
      type: Date,
      default: Date.now,
    },
    lastCleanupErrorCode: {
      type: String,
      default: null,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    cleanedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

attachmentSchema.index({ bug: 1, status: 1 });
attachmentSchema.index({ status: 1, nextCleanupAt: 1 });
attachmentSchema.index({ status: 1, createdAt: 1 });
attachmentSchema.index({ workspace: 1, project: 1, uploadedBy: 1, status: 1 });

const Attachment = mongoose.model("Attachment", attachmentSchema);

export default Attachment;
