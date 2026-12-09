
import mongoose from "mongoose";
import Comment from "../models/comment.model.js";
import Bug from "../models/bugs.model.js";
import Membership from "../models/membership.model.js";
import Notification from "../models/notification.model.js";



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

    if (!content || !content.trim()) {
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

    const comment = await Comment.create({
      bug: bugId,
      author: req.user._id,
      content: content.trim(),
    });

    const populatedComment = await Comment.findById(comment._id)
      .populate("author", "name email avatar");

    // Identify notification recipients
    const recipients = [
      bug.reporter.toString(),
      ...(bug.assignee ? [bug.assignee.toString()] : []),
    ];

    // Remove duplicates and exclude the commenter
    const uniqueRecipients = [
      ...new Set(recipients),
    ].filter(
      (id) => id !== req.user._id.toString()
    );

    // Create notifications
    if (uniqueRecipients.length > 0) {
      await Notification.insertMany(
        uniqueRecipients.map((recipient) => ({
          recipient,
          workspace: workspaceId,
          bug: bug._id,
          type: "new_comment",
          message: `${req.user.name} commented on bug: ${bug.title}`,
        }))
      );
    }

    return res.status(201).json({
      success: true,
      message: "Comment added successfully",
      data: populatedComment,
    });

  } catch (error) {
    console.error("Create Comment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add comment",
    });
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
    console.error("Get Comments Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch comments",
    });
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
    console.error("Delete Comment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete comment",
    });
  }
};
