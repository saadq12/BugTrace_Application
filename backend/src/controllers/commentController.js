
import mongoose from "mongoose";
import Comment from "../models/comment.model.js";
import Bug from "../models/bugs.model.js";
import Membership from "../models/membership.model.js";
import Notification from "../models/notification.model.js";
import { randomUUID } from "crypto";
import { respondWithDataError } from "../utils/dataErrors.js";
import { withOptionalTransaction } from "../utils/transactions.js";



export const createComment = async (req, res) => {
  try {
    const { workspaceId, projectId, bugId } = req.params;
    const { content } = req.body || {};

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

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: "Comment content is required",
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

    // Identify notification recipients
    const recipients = [
      bug.reporter.toString(),
      ...(bug.assignee ? [bug.assignee.toString()] : []),
    ];

    // Remove duplicates and exclude the commenter
    const recipientsWithoutDuplicates = [
      ...new Set(recipients),
    ].filter(
      (id) => id !== req.user._id.toString()
    );

    const activeRecipients = recipientsWithoutDuplicates.length
      ? await Membership.find({
          user: { $in: recipientsWithoutDuplicates },
          workspace: workspaceId,
          status: "active",
        }).distinct("user")
      : [];
    const eventId = randomUUID();
    const commentData = {
      bug: bugId,
      author: req.user._id,
      content: content.trim(),
    };
    const notificationData = activeRecipients.map((recipient) => ({
      recipient,
      workspace: workspaceId,
      bug: bug._id,
      eventId,
      type: "new_comment",
      message: `${req.user.name} commented on bug: ${bug.title}`,
    }));

    const comment = await withOptionalTransaction(
      async (session) => {
        const newComment = new Comment(commentData);
        await newComment.save({ session });
        if (notificationData.length > 0) {
          await Notification.insertMany(notificationData, { session });
        }
        return newComment;
      },
      async () => {
        const newComment = await Comment.create(commentData);
        try {
          if (notificationData.length > 0) {
            await Notification.insertMany(notificationData);
          }
        } catch (notificationError) {
          const cleanupResults = await Promise.allSettled([
            Notification.deleteMany({ eventId }),
            Comment.deleteOne({ _id: newComment._id }),
          ]);
          for (const result of cleanupResults) {
            if (result.status === "rejected") {
              console.error("Comment notification compensation failed", {
                errorName: result.reason?.name || "UnknownError",
              });
            }
          }
          throw notificationError;
        }
        return newComment;
      },
    );

    const populatedComment = await Comment.findById(comment._id)
      .populate("author", "name email avatar");

    return res.status(201).json({
      success: true,
      message: "Comment added successfully",
      data: populatedComment,
    });

  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "createComment",
      "Failed to add comment",
    );
  }
};

export const getComments = async (req, res) => {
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

    const comments = await Comment.find({ bug: bugId })
      .populate("author", "name email avatar")
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      count: comments.length,
      data: comments,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "getComments",
      "Failed to fetch comments",
    );
  }
};


export const deleteComment = async (req, res) => {
  try {
    const { workspaceId, projectId, bugId, commentId } = req.params;

    if (
      !mongoose.isValidObjectId(workspaceId) ||
      !mongoose.isValidObjectId(projectId) ||
      !mongoose.isValidObjectId(bugId) ||
      !mongoose.isValidObjectId(commentId)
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

    const comment = await Comment.findOne({
      _id: commentId,
      bug: bugId,
    });

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: "Comment not found",
      });
    }

    const isAuthor =
      comment.author.toString() === req.user._id.toString();

    const isManager = ["owner", "manager"].includes(membership.role);

    if (!isAuthor && !isManager) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete this comment",
      });
    }

    await comment.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Comment deleted successfully",
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "deleteComment",
      "Failed to delete comment",
    );
  }
};
