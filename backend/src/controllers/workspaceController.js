import Workspace from "../models/workspace.model.js";
import Membership from "../models/membership.model.js";
import User from "../models/user.model.js";
import Bug from "../models/bugs.model.js";
import Notification from "../models/notification.model.js";
import { respondWithDataError } from "../utils/dataErrors.js";
import { withOptionalTransaction } from "../utils/transactions.js";

const INVITATION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

const createWorkspace = async (req, res) => {
  try {
    const { name, description } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        message: "Workspace name is required",
      });
    }
    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({
        message: "Workspace description must be a string",
      });
    }

    // Generate slug
    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    if (!slug) {
      return res.status(400).json({
        message: "Invalid workspace name",
      });
    }

    // Check if slug already exists
    const existingWorkspace = await Workspace.findOne({ slug });

    if (existingWorkspace) {
      return res.status(409).json({
        message: "Workspace slug already exists",
      });
    }

    const workspaceData = {
      name: name.trim(),
      slug,
      description,
      owner: req.user._id,
    };
    const createRecords = async (session) => {
      const workspace = new Workspace(workspaceData);
      await workspace.save(session ? { session } : undefined);

      const membership = new Membership({
        user: req.user._id,
        workspace: workspace._id,
        role: "owner",
        status: "active",
        joinedAt: new Date(),
      });
      await membership.save(session ? { session } : undefined);
      return workspace;
    };
    const workspace = await withOptionalTransaction(
      (session) => createRecords(session),
      async () => {
        let workspace;
        try {
          workspace = new Workspace(workspaceData);
          await workspace.save();
          const membership = new Membership({
            user: req.user._id,
            workspace: workspace._id,
            role: "owner",
            status: "active",
            joinedAt: new Date(),
          });
          await membership.save();
          return workspace;
        } catch (error) {
          if (workspace) {
            try {
              await Membership.deleteMany({
                user: req.user._id,
                workspace: workspace._id,
              });
              await Workspace.deleteOne({
                _id: workspace._id,
                status: "active",
              });
            } catch (cleanupError) {
              try {
                await Workspace.updateOne(
                  { _id: workspace._id },
                  { $set: { status: "archived" } },
                );
              } catch (archiveError) {
                console.error("Workspace creation compensation failed", {
                  workspaceId: String(workspace._id),
                  errorName: archiveError?.name || "UnknownError",
                });
              }
              console.error("Workspace creation compensation failed", {
                workspaceId: String(workspace._id),
                errorName: cleanupError?.name || "UnknownError",
              });
            }
          }
          throw error;
        }
      },
    );

    return res.status(201).json({
      success: true,
      message: "Workspace created successfully",
      data: {
        ...workspace.toObject(),
        role: "owner",
      },
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "createWorkspace",
      "Failed to create workspace",
    );
  }
};

const getMyWorkspaces = async (req, res) => {
  try {
    const memberships = await Membership.find({
      user: req.user._id,
      status: "active",
    }).populate({
      path: "workspace",
      match: { status: "active" },
    });

   const workspaces = memberships
  .filter(membership => membership.workspace)
  .map(membership => ({
    ...membership.workspace.toObject(),
    role: membership.role
  }));

    return res.status(200).json({
      success: true,
      count: workspaces.length,
      data: workspaces,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "getMyWorkspaces",
      "Failed to retrieve workspaces",
    );
  }
};

const updateWorkspace = async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const { name, description } = req.body;

    const workspace = await Workspace.findById(workspaceId);

    if (!workspace) {
      return res.status(404).json({
        message: "Workspace not found",
      });
    }

    // Check whether user is Owner or Manager
    const membership = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "active",
      role: { $in: ["owner", "manager"] },
    });

    if (!membership) {
      return res.status(403).json({
        message: "You are not authorized to update this workspace",
      });
    }

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          message: "Workspace name cannot be empty",
        });
      }

      workspace.name = name.trim();
    }

    if (description !== undefined) {
      if (typeof description !== "string") {
        return res.status(400).json({
          message: "Workspace description must be a string",
        });
      }
      workspace.description = description;
    }

    await workspace.save();

    return res.status(200).json({
      success: true,
      message: "Workspace updated successfully",
      data: workspace,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "updateWorkspace",
      "Failed to update workspace",
    );
  }
};

const DeleteWorkspace = async (req, res) => {
  try {
    const { workspaceId } = req.params;

    const workspace = await Workspace.findById(workspaceId);

    if (!workspace) {
      return res.status(404).json({
        message: "Workspace not found",
      });
    }
    const membership = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "active",
      role: "owner",
    });

    if (!membership) {
      return res.status(403).json({
        message: "You are not authorized to delete this workspace",
      });
    }

    workspace.status = "archived";
    await workspace.save();

    return res.status(200).json({
      success: true,
      message: "Workspace archived successfully",
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "archiveWorkspace",
      "Failed to archive workspace",
    );
  }
};

const GetWorkspaceMembers = async (req, res) => {
  try {
    const { workspaceId } = req.params;

    const workspace = await Workspace.findById(workspaceId);

    if (!workspace) {
      return res.status(404).json({
        message: "Workspace not found",
      });
    }

    // Check whether user is a member of the workspace
    const membership = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "active",
    });

    if (!membership) {
      return res.status(403).json({
        message: "You are not authorized to view members of this workspace",
      });
    }
    
    const memberFilter =
      req.query?.includeInvitations === "true"
        ? {
            workspace: workspaceId,
            $or: [
              { status: "active" },
              {
                status: "invited",
                $or: [
                  { invitationExpiresAt: { $gt: new Date() } },
                  { invitationExpiresAt: null },
                ],
              },
            ],
          }
        : { workspace: workspaceId, status: "active" };
    const members = await Membership.find(memberFilter).populate("user", "name email avatar");

    return res.status(200).json({
      success: true,
      count: members.length,
      data: members.map((member) => ({
        membershipId: member._id,
        id: member.user._id,
        name: member.user.name,
        email: member.user.email,
        avatar: member.user.avatar,
        role: member.role,
        status: member.status,
        joinedAt: member.joinedAt,
      })),
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "getWorkspaceMembers",
      "Failed to retrieve workspace members",
    );
  }
}


export const inviteWorkspaceMember = async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const { email, role } = req.body;

    // 1. Validate input
    if (typeof email !== "string" || !email.trim() || !role) {
      return res.status(400).json({
        message: "Email and role are required"
      });
    }

    const allowedRoles = ["manager", "qa", "developer"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: "Invalid role"
      });
    }

    // 2. Check inviter permissions
    const inviter = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "active",
      role: { $in: ["owner", "manager"] }
    });

    if (!inviter) {
      return res.status(403).json({
        message: "Only owners and managers can invite members"
      });
    }

   
    const user = await User.findOne({
      email: email.trim().toLowerCase()
    });

    if (!user) {
      return res.status(404).json({
        message: "User not found. They must register first."
      });
    }

    let existingMembership = await Membership.findOne({
      user: user._id,
      workspace: workspaceId
    });

    if (existingMembership) {
      if (
        existingMembership.status === "invited" &&
        existingMembership.invitationExpiresAt &&
        existingMembership.invitationExpiresAt <= new Date()
      ) {
        await Membership.updateOne(
          {
            _id: existingMembership._id,
            status: "invited",
            invitationExpiresAt: { $lte: new Date() },
          },
          {
            $set: {
              status: "inactive",
              invitationStatus: "expired",
            },
          },
        );
        existingMembership = await Membership.findOne({
          user: user._id,
          workspace: workspaceId,
        });
      }

      if (existingMembership.status !== "inactive") {
        return res.status(409).json({
          message: "User already has a membership in this workspace"
        });
      }
    }

    const expiresAt = new Date(Date.now() + INVITATION_LIFETIME_MS);
    let invitation;
    let previousMembership;
    let previousNotification;
    const issueInvitation = async (session) => {
      const sessionOptions = session ? { session } : undefined;
      if (existingMembership) {
        previousMembership = {
          role: existingMembership.role,
          status: existingMembership.status,
          joinedAt: existingMembership.joinedAt,
          invitedBy: existingMembership.invitedBy,
          invitationStatus: existingMembership.invitationStatus,
          invitationExpiresAt: existingMembership.invitationExpiresAt,
        };
        invitation = await Membership.findOneAndUpdate(
          { _id: existingMembership._id, status: "inactive" },
          {
            $set: {
              role,
              status: "invited",
              joinedAt: null,
              invitedBy: req.user._id,
              invitationStatus: "pending",
              invitationExpiresAt: expiresAt,
            },
          },
          { new: true, runValidators: true, ...sessionOptions },
        );
        if (!invitation) {
          throw Object.assign(new Error("Membership is no longer inactive"), {
            code: 11000,
          });
        }
      } else {
        invitation = new Membership({
          user: user._id,
          workspace: workspaceId,
          role,
          status: "invited",
          joinedAt: null,
          invitedBy: req.user._id,
          invitationStatus: "pending",
          invitationExpiresAt: expiresAt,
        });
        await invitation.save(sessionOptions);
      }

      const notificationQuery = Notification.findOne({
        type: "workspace_invitation",
        invitation: invitation._id,
      });
      if (session) notificationQuery.session(session);
      previousNotification = await notificationQuery;
      const notificationOptions = {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
        ...(session ? { session } : {}),
      };
      await Notification.findOneAndUpdate(
        {
          type: "workspace_invitation",
          invitation: invitation._id,
        },
        {
          $set: {
            recipient: user._id,
            workspace: workspaceId,
            inviter: req.user._id,
            message: `${req.user.name} invited you to ${req.workspace.name} as ${role}.`,
            isRead: false,
          },
          $setOnInsert: {
            type: "workspace_invitation",
            invitation: invitation._id,
            bug: null,
            eventId: null,
          },
        },
        notificationOptions,
      );
      return invitation;
    };

    invitation = await withOptionalTransaction(
      issueInvitation,
      async () => {
        try {
          return await issueInvitation(null);
        } catch (error) {
          if (invitation) {
            if (previousMembership) {
              Object.assign(invitation, previousMembership);
              await invitation.save();
            } else {
              await Membership.deleteOne({
                _id: invitation._id,
                status: "invited",
                invitationStatus: "pending",
              });
            }
            if (previousNotification) {
              await Notification.replaceOne(
                { _id: previousNotification._id },
                previousNotification,
              );
            } else {
              await Notification.deleteOne({
                type: "workspace_invitation",
                invitation: invitation._id,
              });
            }
          }
          throw error;
        }
      },
    );

    return res.status(201).json({
      success: true,
      message: "Member invited successfully",
      data: invitation,
    });

  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "User already has a membership in this workspace",
      });
    }

    return respondWithDataError(
      res,
      error,
      "inviteWorkspaceMember",
      "Failed to invite member",
    );
  }
};

const acceptWorkspaceInvitation = async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const now = new Date();
    const invitationFilter = {
      user: req.user._id,
      workspace: workspaceId,
      status: "invited",
      invitationStatus: { $in: ["pending", null] },
      $or: [
        { invitationExpiresAt: { $gt: now } },
        { invitationExpiresAt: null },
      ],
    };
    const membership = await Membership.findOneAndUpdate(
      invitationFilter,
      {
        $set: {
          status: "active",
          invitationStatus: "accepted",
          joinedAt: now,
        },
      },
      { new: true, runValidators: true },
    );

    if (!membership) {
      const existingMembership = await Membership.findOne({
        user: req.user._id,
        workspace: workspaceId,
      });

      if (
        existingMembership?.status === "invited" &&
        existingMembership.invitationExpiresAt &&
        existingMembership.invitationExpiresAt <= now
      ) {
        await Membership.updateOne(
          {
            _id: existingMembership._id,
            status: "invited",
            invitationExpiresAt: { $lte: now },
          },
          {
            $set: {
              status: "inactive",
              invitationStatus: "expired",
            },
          },
        );
        await Notification.deleteOne({
          recipient: req.user._id,
          type: "workspace_invitation",
          invitation: existingMembership._id,
        });
        return res.status(410).json({
          success: false,
          message: "Workspace invitation has expired",
        });
      }

      return res.status(existingMembership ? 409 : 404).json({
        success: false,
        message: existingMembership
          ? `Workspace invitation is ${existingMembership.invitationStatus || existingMembership.status}`
          : "Invitation not found",
      });
    }

    await Notification.deleteOne({
      recipient: req.user._id,
      type: "workspace_invitation",
      invitation: membership._id,
    });

    return res.status(200).json({
      success: true,
      message: "Workspace invitation accepted successfully",
      data: membership,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "acceptWorkspaceInvitation",
      "Failed to accept workspace invitation",
    );
  }
};

const declineWorkspaceInvitation = async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const now = new Date();
    const invitationFilter = {
      user: req.user._id,
      workspace: workspaceId,
      status: "invited",
      invitationStatus: { $in: ["pending", null] },
      $or: [
        { invitationExpiresAt: { $gt: now } },
        { invitationExpiresAt: null },
      ],
    };
    const membership = await Membership.findOneAndUpdate(
      invitationFilter,
      {
        $set: {
          status: "inactive",
          invitationStatus: "declined",
          joinedAt: null,
        },
      },
      { new: true, runValidators: true },
    );

    if (!membership) {
      const existingMembership = await Membership.findOne({
        user: req.user._id,
        workspace: workspaceId,
      });
      if (
        existingMembership?.status === "invited" &&
        existingMembership.invitationExpiresAt &&
        existingMembership.invitationExpiresAt <= now
      ) {
        await Membership.updateOne(
          {
            _id: existingMembership._id,
            status: "invited",
            invitationExpiresAt: { $lte: now },
          },
          {
            $set: {
              status: "inactive",
              invitationStatus: "expired",
            },
          },
        );
        await Notification.deleteOne({
          recipient: req.user._id,
          type: "workspace_invitation",
          invitation: existingMembership._id,
        });
        return res.status(410).json({
          success: false,
          message: "Workspace invitation has expired",
        });
      }
      return res.status(existingMembership ? 409 : 404).json({
        success: false,
        message: existingMembership
          ? `Workspace invitation is ${existingMembership.invitationStatus || existingMembership.status}`
          : "Invitation not found",
      });
    }

    await Notification.deleteOne({
      recipient: req.user._id,
      type: "workspace_invitation",
      invitation: membership._id,
    });

    return res.status(200).json({
      success: true,
      message: "Workspace invitation declined",
      data: membership,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "declineWorkspaceInvitation",
      "Failed to decline workspace invitation",
    );
  }
};


 const updateMemberRole = async (req, res) => {
  try {
    const { workspaceId, memberId } = req.params;
    const { role } = req.body;

    const allowedRoles = ["manager", "qa", "developer"];

    if (!role || !allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role",
      });
    }

    // Only owners and managers can change roles
    const currentMembership = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "active",
      role: { $in: ["owner", "manager"] },
    });

    if (!currentMembership) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to change member roles",
      });
    }

    const targetMembership = await Membership.findOne({
      _id: memberId,
      workspace: workspaceId,
      status: "active",
    });

    if (!targetMembership) {
      return res.status(404).json({
        success: false,
        message: "Workspace member not found",
      });
    }

    if (
      currentMembership.role === "manager" &&
      ["owner", "manager"].includes(targetMembership.role)
    ) {
      return res.status(403).json({
        success: false,
        message: "Managers cannot change this member's role",
      });
    }

    if (targetMembership.role === "owner") {
      return res.status(403).json({
        success: false,
        message: "Owner role cannot be changed",
      });
    }

    targetMembership.role = role;
    await targetMembership.save();

    return res.status(200).json({
      success: true,
      message: "Member role updated successfully",
      data: targetMembership,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "updateMemberRole",
      "Failed to update member role",
    );
  }
};


const removeWorkspaceMember = async (req, res) => {
  try {
    const { workspaceId, memberId } = req.params;

    // Check current user's permissions
    const currentMembership = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "active",
      role: { $in: ["owner", "manager"] },
    });

    if (!currentMembership) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to remove members",
      });
    }

    // Find target membership
    const targetMembership = await Membership.findOne({
      _id: memberId,
      workspace: workspaceId,
      status: { $in: ["active", "invited", "inactive"] },
    });

    if (!targetMembership) {
      return res.status(404).json({
        success: false,
        message: "Member not found",
      });
    }

    // Prevent removing yourself
    if (targetMembership.user.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot remove yourself",
      });
    }

    // Prevent removing the workspace owner
    if (targetMembership.role === "owner") {
      return res.status(403).json({
        success: false,
        message: "Workspace owner cannot be removed",
      });
    }

    // Managers cannot remove other managers
    if (
      currentMembership.role === "manager" &&
      targetMembership.role === "manager"
    ) {
      return res.status(403).json({
        success: false,
        message: "Managers cannot remove other managers",
      });
    }

    const removeMembershipAndAssignments = async (session) => {
      if (targetMembership.status !== "inactive") {
        if (targetMembership.status === "invited") {
          targetMembership.invitationStatus = "revoked";
        }
        targetMembership.status = "inactive";
        await targetMembership.save(session ? { session } : undefined);
      }

      const options = session ? { session } : undefined;
      await Bug.updateMany(
        {
          workspace: workspaceId,
          assignee: targetMembership.user,
        },
        { $set: { assignee: null } },
        options,
      );
      await Notification.deleteMany(
        {
          recipient: targetMembership.user,
          workspace: workspaceId,
        },
        options,
      );
    };

    await withOptionalTransaction(
      (session) => removeMembershipAndAssignments(session),
      () => removeMembershipAndAssignments(null),
    );

    return res.status(200).json({
      success: true,
      message: "Workspace member removed successfully",
      data: targetMembership,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "removeWorkspaceMember",
      "Failed to remove workspace member",
    );
  }
};


 



export const Workspacecontroller = {
  createWorkspace,
  getMyWorkspaces,
  updateWorkspace,
  DeleteWorkspace,
  GetWorkspaceMembers,
    inviteWorkspaceMember,
    acceptWorkspaceInvitation,
    declineWorkspaceInvitation,
    updateMemberRole,
    removeWorkspaceMember

};
