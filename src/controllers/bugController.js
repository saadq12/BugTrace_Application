import Bug from "../models/bugs.model.js";
import Workspace from "../models/workspace.model.js";
import Membership from "../models/membership.model.js";
import Project from "../models/projects.model.js";
import { randomBytes } from "crypto";
import mongoose from "mongoose";
import Notification from '../models/notification.model.js'

export const createBug = async (req, res) => {
  try {
    const { workspaceId, projectId } = req.params;

    const {
      title,
      description,
      expectedResult,
      actualResult,
      reproductionSteps,
      severity,
      priority,
      frequency,
      environment,
      attachments,
    } = req.body || {};

    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof description !== "string" ||
      !description.trim() ||
      typeof expectedResult !== "string" ||
      !expectedResult.trim() ||
      typeof actualResult !== "string" ||
      !actualResult.trim()
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Title, description, expected result and actual result are required",
      });
    }

    if (
      !mongoose.isValidObjectId(workspaceId) ||
      !mongoose.isValidObjectId(projectId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace or project ID",
      });
    }

    const workspace = await Workspace.findOne({
      _id: workspaceId,
      status: "active",
    });

    if (!workspace) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found",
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
        message: "You are not an active member of this workspace",
      });
    }

    const project = await Project.findOne({
      _id: projectId,
      workspace: workspaceId,
      status: "active",
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found in this workspace",
      });
    }

    // Validate attachments
    if (attachments !== undefined && !Array.isArray(attachments)) {
      return res.status(400).json({
        success: false,
        message: "Attachments must be an array",
      });
    }

    const safeAttachments = attachments || [];

    if (
      safeAttachments.some(
        (file) =>
          !file ||
          !file.url ||
          !file.filename ||
          !file.fileType ||
          !["image", "video"].includes(file.resourceType) ||
          String(file.uploadedBy) !== String(req.user._id),
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid attachment data",
      });
    }

    const reference = `BUG-${randomBytes(6).toString("hex").toUpperCase()}`;

    const bug = await Bug.create({
      reference,
      title: title.trim(),
      description: description.trim(),
      project: projectId,
      workspace: workspaceId,
      reporter: req.user._id,
      expectedResult: expectedResult.trim(),
      actualResult: actualResult.trim(),
      reproductionSteps: reproductionSteps || [],
      severity,
      priority,
      frequency,
      environment,
      attachments: safeAttachments,
    });

    return res.status(201).json({
      success: true,
      message: "Bug reported successfully",
      data: bug,
    });
  } catch (error) {
    console.error("Create Bug Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create bug",
    });
  }
};


export const getBugs = async (req, res) => {
  try {
    const { workspaceId, projectId } = req.params;

    const {
      search = "",
      status,
      severity,
      priority,
      page = "1",
      limit = "10",
    } = req.query;

    if (
      !mongoose.isValidObjectId(workspaceId) ||
      !mongoose.isValidObjectId(projectId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace or project ID",
      });
    }

    const currentPage = Number(page);
    const pageLimit = Number(limit);

    if (
      !Number.isInteger(currentPage) ||
      !Number.isInteger(pageLimit) ||
      currentPage < 1 ||
      pageLimit < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters",
      });
    }

    if (pageLimit > 100) {
      return res.status(400).json({
        success: false,
        message: "Maximum limit is 100",
      });
    }

    if (typeof search !== "string" || search.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Invalid search query",
      });
    }

    const allowedStatuses = [
      "new",
      "under_review",
      "assigned",
      "in_progress",
      "fixed",
      "reopened",
      "closed",
      "rejected",
      "duplicate",
    ];

    const allowedSeverities = ["critical", "high", "medium", "low"];
    const allowedPriorities = ["urgent", "high", "medium", "low"];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status filter",
      });
    }

    if (severity && !allowedSeverities.includes(severity)) {
      return res.status(400).json({
        success: false,
        message: "Invalid severity filter",
      });
    }

    if (priority && !allowedPriorities.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: "Invalid priority filter",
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
        message: "You are not an active member of this workspace",
      });
    }

    const project = await Project.findOne({
      _id: projectId,
      workspace: workspaceId,
      status: "active",
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const query = {
      workspace: workspaceId,
      project: projectId,
    };

    if (search.trim()) {
      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      query.title = {
        $regex: escapedSearch,
        $options: "i",
      };
    }

    if (status) query.status = status;
    if (severity) query.severity = severity;
    if (priority) query.priority = priority;

    const totalBugs = await Bug.countDocuments(query);

    const bugs = await Bug.find(query)
      .populate("reporter", "name email avatar")
      .populate("assignee", "name email avatar")
      .sort({ createdAt: -1, _id: -1 })
      .skip((currentPage - 1) * pageLimit)
      .limit(pageLimit);

    const totalPages = Math.ceil(totalBugs / pageLimit);

    return res.status(200).json({
      success: true,
      count: bugs.length,
      pagination: {
        totalBugs,
        currentPage,
        limit: pageLimit,
        totalPages,
        hasNextPage: currentPage < totalPages,
        hasPrevPage: currentPage > 1,
      },
      data: bugs,
    });
  } catch (error) {
    console.error("Get Bugs Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch bugs",
    });
  }
};

export const getBug = async (req, res) => {
  try {
    const { workspaceId, projectId, bugId } = req.params;

    if (
      !mongoose.isValidObjectId(workspaceId) ||
      !mongoose.isValidObjectId(projectId) ||
      !mongoose.isValidObjectId(bugId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid ID provided",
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
        message: "You are not an active workspace member",
      });
    }

    const bug = await Bug.findOne({
      _id: bugId,
      workspace: workspaceId,
      project: projectId,
    })
      .populate("reporter", "name email avatar")
      .populate("assignee", "name email avatar")
      .populate("project", "name")
      .populate("workspace", "name");

    if (!bug) {
      return res.status(404).json({
        success: false,
        message: "Bug not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: bug,
    });
  } catch (error) {
    console.error("Get Bug Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch bug",
    });
  }
};

export const updateBug = async (req, res) => {
  try {
    const { workspaceId, projectId, bugId } = req.params;

    if (
      !mongoose.isValidObjectId(workspaceId) ||
      !mongoose.isValidObjectId(projectId) ||
      !mongoose.isValidObjectId(bugId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid ID provided",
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
        message: "You are not an active workspace member",
      });
    }

    const bug = await Bug.findOne({
      _id: bugId,
      workspace: workspaceId,
      project: projectId,
    });

    if (!bug) {
      return res.status(404).json({
        success: false,
        message: "Bug not found",
      });
    }

    const isOwnerOrManager = ["owner", "manager"].includes(membership.role);

    const isReporter = bug.reporter.toString() === req.user._id.toString();

    const isAssignee =
      bug.assignee && bug.assignee.toString() === req.user._id.toString();

    if (!isOwnerOrManager && !isReporter && !isAssignee) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to update this bug",
      });
    }

    const body = req.body || {};

    const allowedFields = [
      "title",
      "description",
      "expectedResult",
      "actualResult",
      "reproductionSteps",
      "severity",
      "priority",
      "frequency",
      "environment",
    ];

    let hasUpdates = false;

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        bug[field] = body[field];
        hasUpdates = true;
      }
    }

    if (!hasUpdates) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    await bug.save();

    return res.status(200).json({
      success: true,
      message: "Bug updated successfully",
      data: bug,
    });
  } catch (error) {
    console.error("Update Bug Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update bug",
    });
  }
};

export const deleteBug = async (req, res) => {
  try {
    const { workspaceId, projectId, bugId } = req.params;

    if (
      !mongoose.isValidObjectId(workspaceId) ||
      !mongoose.isValidObjectId(projectId) ||
      !mongoose.isValidObjectId(bugId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid ID provided",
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
        message: "You are not an active workspace member",
      });
    }

    if (!["owner", "manager"].includes(membership.role)) {
      return res.status(403).json({
        success: false,
        message: "Only owners and managers can delete bugs",
      });
    }

    const bug = await Bug.findOneAndDelete({
      _id: bugId,
      workspace: workspaceId,
      project: projectId,
    });

    if (!bug) {
      return res.status(404).json({
        success: false,
        message: "Bug not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Bug deleted successfully",
    });
  } catch (error) {
    console.error("Delete Bug Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete bug",
    });
  }
};

export const assignBug = async (req, res) => {
  try {
    const { workspaceId, projectId, bugId } = req.params;
    const { assigneeId } = req.body || {};

    if (
      !mongoose.isValidObjectId(workspaceId) ||
      !mongoose.isValidObjectId(projectId) ||
      !mongoose.isValidObjectId(bugId) ||
      !mongoose.isValidObjectId(assigneeId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid ID provided",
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
        message: "You are not an active workspace member",
      });
    }

    if (!["owner", "manager"].includes(membership.role)) {
      return res.status(403).json({
        success: false,
        message: "Only owners and managers can assign bugs",
      });
    }

    const bug = await Bug.findOne({
      _id: bugId,
      workspace: workspaceId,
      project: projectId,
    });

    if (!bug) {
      return res.status(404).json({
        success: false,
        message: "Bug not found",
      });
    }

    const developerMembership = await Membership.findOne({
      user: assigneeId,
      workspace: workspaceId,
      role: "developer",
      status: "active",
    });

    if (!developerMembership) {
      return res.status(400).json({
        success: false,
        message: "Assignee must be an active developer in this workspace",
      });
    }

    bug.assignee = assigneeId;

    if (bug.status === "new") {
      bug.status = "assigned";
    }

    await bug.save();

    await Notification.create({
  recipient: assigneeId,
  workspace: workspaceId,
  bug: bug._id,
  type: "bug_assigned",
  message: `You have been assigned bug: ${bug.title}`,
});

    const updatedBug = await Bug.findById(bug._id)
      .populate("reporter", "name email avatar")
      .populate("assignee", "name email avatar");

    return res.status(200).json({
      success: true,
      message: "Bug assigned successfully",
      data: updatedBug,
    });
  } catch (error) {
    console.error("Assign Bug Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to assign bug",
    });
  }
};


export const updateBugStatus = async (req, res) => {
  try {
    const { workspaceId, projectId, bugId } = req.params;
    const { status } = req.body || {};

    const allowedStatuses = [
      "new",
      "under_review",
      "assigned",
      "in_progress",
      "fixed",
      "reopened",
      "closed",
      "rejected",
      "duplicate",
    ];

    if (
      !mongoose.isValidObjectId(workspaceId) ||
      !mongoose.isValidObjectId(projectId) ||
      !mongoose.isValidObjectId(bugId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid ID provided",
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid bug status",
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
        message: "You are not an active workspace member",
      });
    }

    const bug = await Bug.findOne({
      _id: bugId,
      workspace: workspaceId,
      project: projectId,
    });

    if (!bug) {
      return res.status(404).json({
        success: false,
        message: "Bug not found",
      });
    }

    const isManager = ["owner", "manager"].includes(membership.role);
    const isAssignedDeveloper =
      membership.role === "developer" &&
      bug.assignee?.toString() === req.user._id.toString();

    if (!isManager && !isAssignedDeveloper) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to change this bug status",
      });
    }

    if (bug.status === status) {
      return res.status(400).json({
        success: false,
        message: "Bug already has this status",
      });
    }

    const oldStatus = bug.status;

    bug.status = status;
    await bug.save();

    await Notification.create({
      recipient: bug.reporter,
      workspace: workspaceId,
      bug: bug._id,
      type: "status_changed",
      message: `Bug "${bug.title}" status changed from ${oldStatus} to ${status}`,
    });

    return res.status(200).json({
      success: true,
      message: "Bug status updated successfully",
      data: bug,
    });
  } catch (error) {
    console.error("Update Bug Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update bug status",
    });
  }
};