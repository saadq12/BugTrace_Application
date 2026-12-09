
import express from "express";
import  protect  from "../middleware/authMiddleware.js";
import {projectController} from "../controllers/projectController.js";

const router = express.Router();

// Create project
router.post("/:workspaceId", protect, projectController.createProject);
router.get("/:workspaceId", protect, projectController.getWorkspaceProjects);
router.get("/:workspaceId/:projectId", protect, projectController.getProjectById);
router.patch("/:workspaceId/:projectId", protect, projectController.updateProject);
router.delete("/:workspaceId/:projectId", protect, projectController.deleteProject);


export default router;
