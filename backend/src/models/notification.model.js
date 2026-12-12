
import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    bug: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Bug",
      default: null,
    },
    eventId: {
      type: String,
      default: null,
    },
    invitation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Membership",
      default: null,
    },
    inviter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    type: {
      type: String,
      enum: [
        "bug_assigned",
        "status_changed",
        "new_comment",
        "workspace_invitation",
        "bug_ready_for_qa",
        "qa_confirmed_fix",
        "qa_reopened",
      ],
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ bug: 1 });
notificationSchema.index(
  { invitation: 1 },
  {
    unique: true,
    partialFilterExpression: { type: "workspace_invitation" },
  },
);

const Notification = mongoose.model(
  "Notification",
  notificationSchema
);

export default Notification;
