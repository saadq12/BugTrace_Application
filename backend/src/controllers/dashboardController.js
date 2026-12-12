
import mongoose from "mongoose";
import Bug from "../models/bugs.model.js";
import Membership from "../models/membership.model.js";
import {
  ACTIVE_BUG_STATUSES,
  AWAITING_QA_BUG_STATUSES,
  RESOLVED_BUG_STATUSES,
} from "../constants/bugStatus.js";

export const getDashboardStats = async (req, res) => {
  try {
    const { workspaceId } = req.params;

    if (!mongoose.isValidObjectId(workspaceId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID",
      });
    }

    const membership = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "active",
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to access this workspace",
      });
    }

    const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);

    const totalBugs = await Bug.countDocuments({
      workspace: workspaceObjectId,
    });

    const bugsByStatus = await Bug.aggregate([
      { $match: { workspace: workspaceObjectId } },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]);

    const bugsBySeverity = await Bug.aggregate([
      { $match: { workspace: workspaceObjectId } },
      {
        $group: {
          _id: "$severity",
          count: { $sum: 1 },
        },
      },
    ]);

    const openBugs = await Bug.countDocuments({
      workspace: workspaceObjectId,
      status: { $in: ACTIVE_BUG_STATUSES },
    });

    const resolvedBugs = await Bug.countDocuments({
      workspace: workspaceObjectId,
      status: { $in: RESOLVED_BUG_STATUSES },
    });

    const awaitingQaBugs = await Bug.countDocuments({
      workspace: workspaceObjectId,
      status: { $in: AWAITING_QA_BUG_STATUSES },
    });

    const bugsByAssignee = await Bug.aggregate([
      {
        $match: {
          workspace: workspaceObjectId,
          assignee: { $ne: null },
        },
      },
      {
        $group: {
          _id: "$assignee",
          totalAssigned: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "developer",
        },
      },
      {
        $unwind: "$developer",
      },
      {
        $project: {
          _id: 0,
          developerId: "$developer._id",
          developerName: "$developer.name",
          totalAssigned: 1,
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalBugs,
        bugsByStatus,
        bugsBySeverity,
        openBugs,
        resolvedBugs,
        awaitingQaBugs,
        bugsByAssignee,
      },
    });
  } catch (error) {
    console.error("Dashboard statistics query failed", {
      name: error?.name || "Error",
      code:
        typeof error?.code === "string" || typeof error?.code === "number"
          ? String(error.code)
          : undefined,
    });

    return res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard statistics",
    });
  }
};
