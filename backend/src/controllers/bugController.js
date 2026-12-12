import Bug from "../models/bugs.model.js";
import Workspace from "../models/workspace.model.js";
import Membership from "../models/membership.model.js";
import Project from "../models/projects.model.js";
import { randomBytes, randomUUID } from "crypto";
import mongoose from "mongoose";
import Notification from '../models/notification.model.js'
import Attachment from "../models/attachment.model.js";
import CascadeCleanup from "../models/cascadeCleanup.model.js";
import {
  processBugCascadeCleanup,
  registerBugAttachmentsForCleanup,
  scheduleBugCascadeCleanup,
} from "../services/cascadeCleanupService.js";
import { respondWithDataError } from "../utils/dataErrors.js";
import { withOptionalTransaction } from "../utils/transactions.js";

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

    const requestedAttachments = attachments || [];
    const attachmentIds = requestedAttachments.map((file) =>
      typeof file === "string" ? file : file?.attachmentId,
    );

    if (
      attachmentIds.some((id) => !mongoose.isValidObjectId(id)) ||
      new Set(attachmentIds.map(String)).size !== attachmentIds.length
    ) {
      return res.status(400).json({
        success: false,
        message: "Attachments must reference unique uploaded files",
      });
    }

    const registeredAttachments = attachmentIds.length
      ? await Attachment.find({
          _id: { $in: attachmentIds },
          workspace: workspaceId,
          project: projectId,
          uploadedBy: req.user._id,
          bug: null,
          status: "uploaded",
        })
      : [];

    if (registeredAttachments.length !== attachmentIds.length) {
      return res.status(400).json({
        success: false,
        message: "One or more attachments are invalid or unavailable",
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
      attachments: registeredAttachments.map((attachment) => ({
        attachmentId: attachment._id,
        publicId: attachment.publicId,
        url: attachment.url,
        filename: attachment.filename,
        fileType: attachment.fileType,
        resourceType: attachment.resourceType,
        uploadedBy: attachment.uploadedBy,
        uploadedAt: attachment.uploadedAt,
      })),
    });

    if (registeredAttachments.length > 0) {
      try {
        const attachmentClaim = await Attachment.updateMany(
          {
            _id: { $in: attachmentIds },
            workspace: workspaceId,
            project: projectId,
            uploadedBy: req.user._id,
            bug: null,
            status: "uploaded",
          },
          {
            $set: {
              bug: bug._id,
              status: "attached",
            },
          },
        );

        if (attachmentClaim.modifiedCount !== registeredAttachments.length) {
          await Attachment.updateMany(
            { bug: bug._id, status: "attached" },
            { $set: { bug: null, status: "uploaded" } },
          );
          await Bug.deleteOne({ _id: bug._id });
          return res.status(409).json({
            success: false,
            message: "One or more attachments have already been used",
          });
        }
      } catch (error) {
        await Attachment.updateMany(
          { bug: bug._id, status: "attached" },
          { $set: { bug: null, status: "uploaded" } },
        );
        await Bug.deleteOne({ _id: bug._id });
        throw error;
      }
    }

    return res.status(201).json({
      success: true,
      message: "Bug reported successfully",
      data: bug,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "createBug",
      "Failed to create bug",
    );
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
    return respondWithDataError(
      res,
      error,
      "getBugs",
      "Failed to fetch bugs",
    );
  }
};

export const getWorkspaceBugs = async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const {
      search = "",
      status,
      severity,
      priority,
      page = "1",
      limit = "10",
    } = req.query;

    if (!mongoose.isValidObjectId(workspaceId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace ID",
      });
    }

    const currentPage = Number(page);
    const pageLimit = Number(limit);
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
      !Number.isInteger(currentPage) ||
      !Number.isInteger(pageLimit) ||
      currentPage < 1 ||
      pageLimit < 1 ||
      pageLimit > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters",
      });
    }

    if (
      typeof search !== "string" ||
      search.length > 100 ||
      (status && !allowedStatuses.includes(status)) ||
      (severity && !["critical", "high", "medium", "low"].includes(severity)) ||
      (priority && !["urgent", "high", "medium", "low"].includes(priority))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid bug list filters",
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

    const projects = await Project.find({
      workspace: workspaceId,
      status: "active",
    }).select("_id");
    const query = {
      workspace: workspaceId,
      project: { $in: projects.map((project) => project._id) },
    };

    if (search.trim()) {
      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&",
      );
      query.title = { $regex: escapedSearch, $options: "i" };
    }

    if (status) query.status = status;
    if (severity) query.severity = severity;
    if (priority) query.priority = priority;

    const totalBugs = await Bug.countDocuments(query);
    const bugs = await Bug.find(query)
      .populate("reporter", "name email avatar")
      .populate("assignee", "name email avatar")
      .populate("project", "name")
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
    return respondWithDataError(
      res,
      error,
      "getWorkspaceBugs",
      "Failed to fetch workspace bugs",
    );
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
      .populate("workspace", "name")
      .populate("statusHistory.changedBy", "name email");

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
    return respondWithDataError(
      res,
      error,
      "getBug",
      "Failed to fetch bug",
    );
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
    return respondWithDataError(
      res,
      error,
      "updateBug",
      "Failed to update bug",
    );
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

    const bug = await Bug.findOne({
      _id: bugId,
      workspace: workspaceId,
      project: projectId,
    });

    if (!bug) {
      const existingCleanup = await CascadeCleanup.findOne({ bugId });
      if (existingCleanup) {
        return res.status(200).json({
          success: true,
          message: "Bug deleted successfully",
        });
      }

      return res.status(404).json({
        success: false,
        message: "Bug not found",
      });
    }

    await registerBugAttachmentsForCleanup(bug);
    const cleanupTask = await scheduleBugCascadeCleanup(bug._id);
    const deletion = await Bug.deleteOne({
      _id: bugId,
      workspace: workspaceId,
      project: projectId,
    });

    if (deletion.deletedCount === 0) {
      return res.status(200).json({
        success: true,
        message: "Bug deleted successfully",
      });
    }

    try {
      await processBugCascadeCleanup(cleanupTask._id);
    } catch (cleanupError) {
      console.error("Bug deleted; cleanup queued for retry", {
        taskId: String(cleanupTask._id),
        errorName: cleanupError?.name || "UnknownError",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Bug deleted successfully",
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "deleteBug",
      "Failed to delete bug",
    );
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

    if (String(bug.assignee || "") === String(assigneeId)) {
      const currentBug = await Bug.findById(bug._id)
        .populate("reporter", "name email avatar")
        .populate("assignee", "name email avatar");
      return res.status(200).json({
        success: true,
        message: "Bug assigned successfully",
        data: currentBug,
      });
    }

    const previousAssignee = bug.assignee;
    const previousStatus = bug.status;
    const notificationData = {
      recipient: assigneeId,
      workspace: workspaceId,
      bug: bug._id,
      eventId: randomUUID(),
      type: "bug_assigned",
      message: `You have been assigned bug: ${bug.title}`,
    };

    const assignmentSaved = await withOptionalTransaction(
      async (session) => {
        const activeMembership = await Membership.findOne({
          user: assigneeId,
          workspace: workspaceId,
          role: "developer",
          status: "active",
        }).session(session);
        if (!activeMembership) return false;

        bug.assignee = assigneeId;
        if (bug.status === "new") bug.status = "assigned";
        await bug.save({ session });
        await Notification.create([notificationData], { session });
        return true;
      },
      async () => {
        const activeMembership = await Membership.exists({
          user: assigneeId,
          workspace: workspaceId,
          role: "developer",
          status: "active",
        });
        if (!activeMembership) return false;

        const [notification] = await Notification.create([notificationData]);
        bug.assignee = assigneeId;
        if (bug.status === "new") bug.status = "assigned";

        try {
          await bug.save();
          const stillActive = await Membership.exists({
            user: assigneeId,
            workspace: workspaceId,
            role: "developer",
            status: "active",
          });
          if (stillActive) return true;

          await Bug.updateOne(
            { _id: bug._id, assignee: assigneeId },
            { $set: { assignee: previousAssignee } },
          );
          if (previousStatus === "new") {
            await Bug.updateOne(
              { _id: bug._id, assignee: previousAssignee, status: "assigned" },
              { $set: { status: "new" } },
            );
          }
          await Notification.deleteOne({ _id: notification._id });
          return false;
        } catch (error) {
          await Notification.deleteOne({ _id: notification._id });
          throw error;
        }
      },
    );

    if (!assignmentSaved) {
      return res.status(409).json({
        success: false,
        message: "Assignee is no longer an active developer",
      });
    }

    const updatedBug = await Bug.findById(bug._id)
      .populate("reporter", "name email avatar")
      .populate("assignee", "name email avatar");

    return res.status(200).json({
      success: true,
      message: "Bug assigned successfully",
      data: updatedBug,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "assignBug",
      "Failed to assign bug",
    );
  }
};


export const updateBugStatus = async (req, res) => {
  try {
    const { workspaceId, projectId, bugId } = req.params;
    const { status, note } = req.body || {};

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

    if (
      (note !== undefined && typeof note !== "string") ||
      (typeof note === "string" && note.length > 2000) ||
      (note !== undefined && !["fixed", "reopened"].includes(status))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid status note",
      });
    }

    const normalizedNote = typeof note === "string" ? note.trim() : "";
    if (status === "reopened" && !normalizedNote) {
      return res.status(400).json({
        success: false,
        message: "A reason is required to reopen a bug",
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
    const isQa = membership.role === "qa";

    const actionAuthorized =
      status === "fixed"
        ? isAssignedDeveloper
        : status === "closed" || status === "reopened"
          ? isQa
          : isManager || isAssignedDeveloper;

    if (!actionAuthorized) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to perform this status action",
      });
    }

    if (bug.status === status) {
      return res.status(400).json({
        success: false,
        message: "Bug already has this status",
      });
    }

    const managerTransitions = {
      new: ["under_review", "assigned", "rejected", "duplicate"],
      under_review: ["assigned", "in_progress", "rejected", "duplicate"],
      assigned: ["in_progress", "rejected", "duplicate"],
      in_progress: ["assigned", "rejected", "duplicate"],
      reopened: ["assigned", "in_progress"],
    };
    const isManagerTransition =
      isManager && managerTransitions[bug.status]?.includes(status);
    const isDeveloperTransition =
      isAssignedDeveloper &&
      ((["under_review", "assigned", "reopened"].includes(bug.status) &&
        status === "in_progress") ||
        (bug.status === "in_progress" && status === "fixed"));
    const isQaTransition =
      isQa &&
      bug.status === "fixed" &&
      ["closed", "reopened"].includes(status);

    if (!isManagerTransition && !isDeveloperTransition && !isQaTransition) {
      return res.status(409).json({
        success: false,
        message: `Cannot change bug status from ${bug.status} to ${status}`,
      });
    }

    const oldStatus = bug.status;
    const eventId = randomUUID();
    const changedAt = new Date();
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

    const actorName = req.user.name || req.user.email || "A workspace member";
    const projectName = project.name;
    const notificationByRecipient = new Map();
    const addNotification = (recipient, type, message) => {
      const recipientId = recipient?.toString();
      if (!recipientId || notificationByRecipient.has(recipientId)) return;
      notificationByRecipient.set(recipientId, {
        recipient,
        workspace: workspaceId,
        bug: bug._id,
        eventId,
        type,
        message,
      });
    };

    if (status === "fixed") {
      const qaMemberships = await Membership.find({
        workspace: workspaceId,
        role: "qa",
        status: "active",
      }).select("user");
      if (qaMemberships.length === 0) {
        return res.status(409).json({
          success: false,
          message: "No active QA members are available to verify this bug",
        });
      }
      for (const qaMembership of qaMemberships) {
        addNotification(
          qaMembership.user,
          "bug_ready_for_qa",
          `${actorName} marked ${bug.reference} (${bug.title}) fixed in ${projectName}; it is ready for QA verification.`,
        );
      }
    } else if (status === "closed") {
      const activeDeveloper = bug.assignee
        ? await Membership.exists({
            user: bug.assignee,
            workspace: workspaceId,
            role: "developer",
            status: "active",
          })
        : null;
      if (!activeDeveloper) {
        return res.status(409).json({
          success: false,
          message: "The assigned developer is no longer active in this workspace",
        });
      }
      addNotification(
        bug.assignee,
        "qa_confirmed_fix",
        `${actorName} confirmed ${bug.reference} (${bug.title}) in ${projectName} is fixed.`,
      );
    } else if (status === "reopened") {
      const activeDeveloper = bug.assignee
        ? await Membership.exists({
            user: bug.assignee,
            workspace: workspaceId,
            role: "developer",
            status: "active",
          })
        : null;
      if (!activeDeveloper) {
        return res.status(409).json({
          success: false,
          message: "The assigned developer is no longer active in this workspace",
        });
      }
      addNotification(
        bug.assignee,
        "qa_reopened",
        `${actorName} reopened ${bug.reference} (${bug.title}) in ${projectName}: ${normalizedNote}`,
      );
    }

    const reporterMembership = await Membership.exists({
      user: bug.reporter,
      workspace: workspaceId,
      status: "active",
    });
    if (reporterMembership) {
      addNotification(
        bug.reporter,
        "status_changed",
        `Bug "${bug.title}" status changed from ${oldStatus} to ${status}`,
      );
    }

    bug.status = status;
    bug.statusHistory ??= [];
    bug.statusHistory.push({
      status,
      changedBy: req.user._id,
      changedAt,
      ...(normalizedNote ? { note: normalizedNote } : {}),
    });
    await withOptionalTransaction(
      async (session) => {
        await bug.save({ session });
        if (notificationByRecipient.size > 0) {
          await Notification.create(
            [...notificationByRecipient.values()],
            { session, ordered: true },
          );
        }
      },
      async () => {
        const notifications =
          notificationByRecipient.size > 0
            ? await Notification.create([...notificationByRecipient.values()])
            : [];

        try {
          await bug.save();
        } catch (error) {
          if (notifications.length > 0) {
            await Notification.deleteMany({
              _id: { $in: notifications.map((notification) => notification._id) },
            });
          }
          throw error;
        }
      },
    );

    return res.status(200).json({
      success: true,
      message: "Bug status updated successfully",
      data: bug,
    });
  } catch (error) {
    if (error?.name === "VersionError") {
      return res.status(409).json({
        success: false,
        message: "Bug status changed concurrently; refresh and try again",
      });
    }
    return respondWithDataError(
      res,
      error,
      "updateBugStatus",
      "Failed to update bug status",
    );
  }
};