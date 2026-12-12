import mongoose from "mongoose";
import Notification from "../models/notification.model.js";
import Membership from "../models/membership.model.js";
import Workspace from "../models/workspace.model.js";
import Project from "../models/projects.model.js";
import Bug from "../models/bugs.model.js";
import { respondWithDataError } from "../utils/dataErrors.js";

const getActiveWorkspaceIds = async (userId) => {
  const memberships = await Membership.find({
    user: userId,
    status: "active",
  }).select("workspace");

  if (memberships.length === 0) {
    return [];
  }

  const workspaces = await Workspace.find({
    _id: { $in: memberships.map((membership) => membership.workspace) },
    status: "active",
  }).select("_id");

  return workspaces.map((workspace) => workspace._id);
};

const getVisibleNotificationFilter = async (userId) => {
  const workspaceIds = await getActiveWorkspaceIds(userId);
  const activeProjectIds = workspaceIds.length
    ? await Project.find({
        workspace: { $in: workspaceIds },
        status: "active",
      }).distinct("_id")
    : [];
  const activeBugIds = activeProjectIds.length
    ? await Bug.find({
        workspace: { $in: workspaceIds },
        project: { $in: activeProjectIds },
      }).distinct("_id")
    : [];

  return {
    recipient: userId,
    workspace: { $in: workspaceIds },
    $or: [{ bug: null }, { bug: { $in: activeBugIds } }],
  };
};

const getPendingInvitationNotificationFilter = async (userId) => {
  const pendingInvitations = await Membership.find({
    user: userId,
    status: "invited",
    invitationStatus: { $in: ["pending", null] },
    $or: [
      { invitationExpiresAt: { $gt: new Date() } },
      { invitationExpiresAt: null },
    ],
  })
    .select("_id workspace role invitedBy");

  if (pendingInvitations.length === 0) return null;

  const activeWorkspaces = await Workspace.find({
    _id: { $in: pendingInvitations.map((invitation) => invitation.workspace) },
    status: "active",
  }).select("_id name");
  const activeWorkspaceById = new Map(
    activeWorkspaces.map((workspace) => [String(workspace._id), workspace]),
  );
  const activeInvitations = pendingInvitations.filter((invitation) =>
    activeWorkspaceById.has(String(invitation.workspace)),
  );
  const activeWorkspaceIds = activeWorkspaces.map((workspace) => workspace._id);
  if (activeWorkspaceIds.length === 0) return null;

  for (const invitation of activeInvitations) {
    const workspace = activeWorkspaceById.get(String(invitation.workspace));
    try {
      await Notification.updateOne(
        {
          type: "workspace_invitation",
          invitation: invitation._id,
        },
        {
          $setOnInsert: {
            recipient: userId,
            workspace: invitation.workspace,
            inviter: invitation.invitedBy?._id ?? invitation.invitedBy ?? null,
            message: `You have been invited to ${workspace.name} as ${invitation.role}.`,
            isRead: false,
            type: "workspace_invitation",
            invitation: invitation._id,
            bug: null,
            eventId: null,
          },
        },
        { upsert: true, setDefaultsOnInsert: true },
      );
    } catch (error) {
      if (error?.code !== 11000) throw error;
    }
  }

  return {
    recipient: userId,
    type: "workspace_invitation",
    invitation: { $in: activeInvitations.map((invitation) => invitation._id) },
    workspace: { $in: activeWorkspaceIds },
  };
};

export const getMyNotifications = async (req, res) => {
  try {
    const workspaceNotifications = await Notification.find(
      {
        ...await getVisibleNotificationFilter(req.user._id),
        type: { $ne: "workspace_invitation" },
      },
    )
      .populate({
        path: "bug",
        select: "reference title status project",
        populate: { path: "project", select: "name" },
      })
      .populate("workspace", "name")
      .sort({ createdAt: -1 });
    let invitationNotifications = [];
    const invitationFilter = await getPendingInvitationNotificationFilter(req.user._id);
    if (invitationFilter) {
      invitationNotifications = await Notification.find(invitationFilter)
        .populate("workspace", "name")
        .populate("invitation", "role invitationStatus invitationExpiresAt")
        .populate("inviter", "name email")
        .sort({ createdAt: -1 });
    }

    const notifications = [...workspaceNotifications, ...invitationNotifications]
      .sort((left, right) => right.createdAt - left.createdAt);

    return res.status(200).json({
      success: true,
      count: notifications.length,
      data: notifications,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "getMyNotifications",
      "Failed to fetch notifications",
    );
  }
};


export const markNotificationAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;

    if (!mongoose.isValidObjectId(notificationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification ID",
      });
    }

    const filter = await getVisibleNotificationFilter(req.user._id);
    let notification = await Notification.findOne({
      ...filter,
      type: { $ne: "workspace_invitation" },
      _id: notificationId,
    });
    if (!notification) {
      const invitationFilter = await getPendingInvitationNotificationFilter(req.user._id);
      if (invitationFilter) {
        notification = await Notification.findOne({
          ...invitationFilter,
          _id: notificationId,
        });
      }
    }

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    notification.isRead = true;
    await notification.save();

    return res.status(200).json({
      success: true,
      message: "Notification marked as read",
      data: notification,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "markNotificationAsRead",
      "Failed to update notification",
    );
  }
};



export const markAllNotificationsAsRead = async (req, res) => {
  try {
    const filter = await getVisibleNotificationFilter(req.user._id);
    const result = await Notification.updateMany(
      {
        ...filter,
        type: { $ne: "workspace_invitation" },
        isRead: false,
      },
      {
        $set: { isRead: true },
      }
    );
    const invitationFilter = await getPendingInvitationNotificationFilter(req.user._id);
    const invitationResult = invitationFilter
      ? await Notification.updateMany(
          { ...invitationFilter, isRead: false },
          { $set: { isRead: true } },
        )
      : { modifiedCount: 0 };

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read",
      modifiedCount: result.modifiedCount + invitationResult.modifiedCount,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "markAllNotificationsAsRead",
      "Failed to update notifications",
    );
  }
};


export const deleteNotification = async (req, res) => {
  try {
    const { notificationId } = req.params;

    if (!mongoose.isValidObjectId(notificationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification ID",
      });
    }

    const filter = await getVisibleNotificationFilter(req.user._id);
    const notification = await Notification.findOneAndDelete({
      ...filter,
      type: { $ne: "workspace_invitation" },
      _id: notificationId,
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification deleted successfully",
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "deleteNotification",
      "Failed to delete notification",
    );
  }
};
