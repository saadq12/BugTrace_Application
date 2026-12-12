import Workspace from "../models/workspace.model.js";
import Membership from "../models/membership.model.js";
import Project from "../models/projects.model.js";
import { respondWithDataError } from "../utils/dataErrors.js";

const createProject = async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const { name, description, projectUrl } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Project name is required",
      });
    }
    if (
      (description !== undefined && typeof description !== "string") ||
      (projectUrl !== undefined && typeof projectUrl !== "string")
    ) {
      return res.status(400).json({
        success: false,
        message: "Project description and URL must be strings",
      });
    }

    // Check workspace
    const workspace = await Workspace.findById(workspaceId);

    if (!workspace || workspace.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active workspace not found",
      });
    }

    // Check membership and permissions
    const membership = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "active",
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You are not a member of this workspace",
      });
    }

    if (!["owner", "manager"].includes(membership.role)) {
      return res.status(403).json({
        success: false,
        message: "Only owners and managers can create projects",
      });
    }

    // Create project
    const project = await Project.create({
      name: name.trim(),
      description,
      projectUrl,
      workspace: workspaceId,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Project created successfully",
      data: project,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "createProject",
      "Failed to create project",
    );
  }
};

const getWorkspaceProjects = async (req, res) => {
  try {
    const { workspaceId } = req.params;

    // Check workspace membership
    const membership = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "active",
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view these projects",
      });
    }

    // Find projects
    const projects = await Project.find({
      workspace: workspaceId,
      status: "active",
    })
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: projects.length,
      data: projects,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "getWorkspaceProjects",
      "Failed to retrieve projects",
    );
  }
};

const getProjectById = async (req, res) => {
  try {
    const { workspaceId, projectId } = req.params;

    // Verify workspace membership
    const membership = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "active",
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this project",
      });
    }

    // Find project
    const project = await Project.findOne({
      _id: projectId,
      workspace: workspaceId,
      status: "active",
    }).populate("createdBy", "name email");

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: project,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "getProjectById",
      "Failed to retrieve project",
    );
  }
};

const updateProject = async (req, res) => {
  try {
    const { workspaceId, projectId } = req.params;
    const { name, description, projectUrl } = req.body || {};

    if (
      (name !== undefined &&
        (typeof name !== "string" || !name.trim())) ||
      (description !== undefined && typeof description !== "string") ||
      (projectUrl !== undefined && typeof projectUrl !== "string")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid project update",
      });
    }

    // Verify workspace membership
    const membership = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "active",
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to update this project",
      });
    }

    // Only owner and manager can update projects
    if (!["owner", "manager"].includes(membership.role)) {
      return res.status(403).json({
        success: false,
        message: "Only owners and managers can update projects",
      });
    }

    // Find active workspace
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

    // Find project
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

    // Update only provided fields
    if (name !== undefined) {
      project.name = name.trim();
    }

    if (description !== undefined) {
      project.description = description.trim();
    }

    if (projectUrl !== undefined) {
      project.projectUrl = projectUrl.trim();
    }

    await project.save();

    return res.status(200).json({
      success: true,
      message: "Project updated successfully",
      data: project,
    });
  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "updateProject",
      "Failed to update project",
    );
  }
};

const deleteProject = async (req, res) => {
  try {
    const { workspaceId, projectId } = req.params;

    const membership = await Membership.findOne({
      user: req.user._id,
      workspace: workspaceId,
      status: "active",
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to archive this project",
      });
    }

    if (!["owner", "manager"].includes(membership.role)) {
      return res.status(403).json({
        success: false,
        message: "Only owners and managers can archive projects",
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

    project.status = "archived";
    await project.save();

    return res.status(200).json({
      success: true,
      message: "Project archived successfully",
      data: project,
    });

  } catch (error) {
    return respondWithDataError(
      res,
      error,
      "archiveProject",
      "Failed to archive project",
    );
  }
};

export const projectController = {
  createProject,
  getWorkspaceProjects,
  getProjectById,updateProject,deleteProject
};
