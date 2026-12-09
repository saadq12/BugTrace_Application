import Workspace from "../models/workspace.model.js";
import Membership from "../models/membership.model.js";
import User from "../models/user.model.js";

const createWorkspace = async (req, res) => {
  try {
    const { name, description } = req.body;

    // Validate workspace name
    if (!name || !name.trim()) {
      return res.status(400).json({
        message: "Workspace name is required",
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

    // Create workspace
    const workspace = await Workspace.create({
      name: name.trim(),
      slug,
      description,
      owner: req.user._id,
    });

    // Create owner membership
    await Membership.create({
      user: req.user._id,
      workspace: workspace._id,
      role: "owner",
      status: "active",
      joinedAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: "Workspace created successfully",
      data: workspace,
    });
  } catch (error) {
    console.error("Create Workspace Error:", error);

    return res.status(500).json({
      message: "Failed to create workspace",
    });
  }
};

const getMyWorkspaces = async (req, res) => {
  try {
    const memberships = await Membership.find({
      user: req.user._id,
      status: "active",
    }).populate("workspace");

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
    console.error("Get Workspaces Error:", error);

    return res.status(500).json({
      message: "Failed to retrieve workspaces",
    });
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
      if (!name.trim()) {
        return res.status(400).json({
          message: "Workspace name cannot be empty",
        });
      }

      workspace.name = name.trim();
    }

    if (description !== undefined) {
      workspace.description = description;
    }

    await workspace.save();

    return res.status(200).json({
      success: true,
      message: "Workspace updated successfully",
      data: workspace,
    });
  } catch (error) {
    console.error("Update Workspace Error:", error);

    return res.status(500).json({
      message: "Failed to update workspace",
    });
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

    await Workspace.findByIdAndDelete(workspaceId);

    return res.status(200).json({
      success: true,
      message: "Workspace deleted successfully",
    });
  } catch (error) {
    console.error("Delete Workspace Error:", error);

    return res.status(500).json({
      message: "Failed to delete workspace",
    });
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
    
    const members = await Membership.find({ workspace: workspaceId, status: "active" }).populate("user", "name email avatar");

    return res.status(200).json({
      success: true,
      count: members.length,
      data: members.map((member) => ({
        id: member.user._id,
        name: member.user.name,
        email: member.user.email,
        avatar: member.user.avatar,
        role: member.role,
        joinedAt: member.joinedAt,
      })),
    });
  } catch (error) {
    console.error("Get Workspace Members Error:", error);

    return res.status(500).json({
      message: "Failed to retrieve workspace members",
    });
  }
}


export const inviteWorkspaceMember = async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const { email, role } = req.body;

    // 1. Validate input
    if (!email || !role) {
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

    const existingMembership = await Membership.findOne({
      user: user._id,
      workspace: workspaceId
    });

    if (existingMembership) {
      return res.status(409).json({
        message: "User already has a membership in this workspace"
      });
    }

 
    const invitation = await Membership.create({
      user: user._id,
      workspace: workspaceId,
      role,
      status: "invited",
      joinedAt: null
    });

 
    return res.status(201).json({
      success: true,
      message: "Member invited successfully",
      data: invitation
    });

  } catch (error) {
    console.error("Invite Member Error:", error);

    return res.status(500).json({
      message: "Failed to invite member"
    });
  }
};

const acceptWorkspaceInvitation = async (req, res) => {
  try {
    const { workspaceId } = req.params;

    const membership = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "invited",
    });

    if (!membership) {
      return res.status(404).json({
        success: false,
        message: "Invitation not found",
      });
    }

    membership.status = "active";
    membership.joinedAt = new Date();

    await membership.save();

    return res.status(200).json({
      success: true,
      message: "Workspace invitation accepted successfully",
      data: membership,
    });
  } catch (error) {
    console.error("Accept Invitation Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to accept workspace invitation",
    });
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
    console.error("Update Member Role Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update member role",
    });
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
      status: { $in: ["active", "invited"] },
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

    targetMembership.status = "inactive";
    await targetMembership.save();

    return res.status(200).json({
      success: true,
      message: "Workspace member removed successfully",
      data: targetMembership,
    });
  } catch (error) {
    console.error("Remove Member Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove workspace member",
    });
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
    updateMemberRole,
    removeWorkspaceMember

};
