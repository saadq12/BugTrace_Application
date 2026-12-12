import mongoose from "mongoose";
import Membership from "../models/membership.model.js";
import Project from "../models/projects.model.js";
import Workspace from "../models/workspace.model.js";

export const requireActiveWorkspace = async (req, res, next) => {
  const { workspaceId } = req.params;

  if (!mongoose.isValidObjectId(workspaceId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid workspace ID",
    });
  }

  const workspace = await Workspace.findOne({
    _id: workspaceId,
    status: "active",
  });

  if (!workspace) {
    return res.status(404).json({
      success: false,
      message: "Active workspace not found",
    });
  }

  req.workspace = workspace;
  return next();
};

export const requireActiveWorkspaceMember = async (req, res, next) => {
  await requireActiveWorkspace(req, res, async () => {
    const membership = await Membership.findOne({
      user: req.user._id,
      workspace: req.workspace._id,
      status: "active",
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You are not an active member of this workspace",
      });
    }

    req.workspaceMembership = membership;
    return next();
  });
};

export const requireActiveProject = async (req, res, next) => {
  const { workspaceId, projectId } = req.params;

  if (!mongoose.isValidObjectId(projectId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid project ID",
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
      message: "Active project not found",
    });
  }

  req.project = project;
  return next();
};
