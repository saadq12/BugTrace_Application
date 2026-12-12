
import mongoose from "mongoose";

const membershipSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    role: {
      type: String,
      enum: ["owner", "manager", "qa", "developer"],
      default: "developer",
    },
    status: {
      type: String,
      enum: ["active", "invited", "inactive"],
      default: "active",
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    invitationStatus: {
      type: String,
      enum: ["pending", "accepted", "declined", "revoked", "expired"],
      default: null,
    },
    invitationExpiresAt: {
      type: Date,
      default: null,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate memberships
membershipSchema.index(
  { user: 1, workspace: 1 },
  { unique: true }
);

const Membership = mongoose.model("Membership", membershipSchema);

export default Membership;
