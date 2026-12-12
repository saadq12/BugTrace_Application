
import mongoose from "mongoose";

const bugSchema = new mongoose.Schema(
  {
    reference: {
      type: String,
      required: true,
      unique: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    expectedResult: {
      type: String,
      required: true,
    },
    actualResult: {
      type: String,
      required: true,
    },
    reproductionSteps: [
      {
        stepNumber: Number,
        instruction: String,
      },
    ],
    severity: {
      type: String,
      enum: ["critical", "high", "medium", "low"],
      default: "medium",
    },
    priority: {
      type: String,
      enum: ["urgent", "high", "medium", "low"],
      default: "medium",
    },
    frequency: {
      type: String,
      enum: ["always", "frequently", "sometimes", "once"],
      default: "sometimes",
    },
    status: {
      type: String,
      enum: [
        "new",
        "under_review",
        "assigned",
        "in_progress",
        "fixed",
        "reopened",
        "closed",
        "rejected",
        "duplicate",
      ],
      default: "new",
    },
    statusHistory: [
      {
        status: {
          type: String,
          enum: [
            "new",
            "under_review",
            "assigned",
            "in_progress",
            "fixed",
            "reopened",
            "closed",
            "rejected",
            "duplicate",
          ],
          required: true,
        },
        changedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        changedAt: {
          type: Date,
          required: true,
        },
        note: {
          type: String,
          trim: true,
          maxlength: 2000,
        },
      },
    ],
    environment: {
      userAgent: String,
      browser: String,
      operatingSystem: String,
      language: String,
      viewportWidth: Number,
      viewportHeight: Number,
      screenWidth: Number,
      screenHeight: Number,
      timezone: String,
    },
    attachments: [
      {
        attachmentId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Attachment",
        },
        publicId: String,
        url: String,
        filename: String,
        fileType: String,
        resourceType: {
          type: String,
          enum: ["image", "video"],
          required: true,
        },
        uploadedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        uploadedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    duplicateOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Bug",
      default: null,
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

bugSchema.index({ project: 1, status: 1 });
bugSchema.index({ workspace: 1, assignee: 1 });
bugSchema.index(
  { "attachments.attachmentId": 1 },
  {
    unique: true,
    partialFilterExpression: {
      "attachments.attachmentId": { $type: "objectId" },
    },
  },
);

const Bug = mongoose.model("Bug", bugSchema);

export default Bug;
