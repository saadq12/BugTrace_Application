
import express from "express";
import  protect  from "../middleware/authMiddleware.js";
import {projectController} from "../controllers/projectController.js";

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Projects
 *   description: Project management within workspaces
 */

/**
 * @swagger
 * /api/projects/{workspaceId}:
 *   post:
 *     summary: Create a project
 *     tags: [Projects]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workspaceId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               projectUrl:
 *                 type: string
 *     responses:
 *       201:
 *         description: Project created
 *       400:
 *         description: Invalid input
 *       403:
 *         description: Forbidden
 *
 *   get:
 *     summary: Get all projects in a workspace
 *     tags: [Projects]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workspaceId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Projects retrieved
 *       403:
 *         description: Forbidden
 *
 * /api/projects/{workspaceId}/{projectId}:
 *   get:
 *     summary: Get a project by ID
 *     tags: [Projects]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workspaceId
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Project retrieved
 *       404:
 *         description: Project not found
 *
 *   patch:
 *     summary: Update a project
 *     tags: [Projects]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workspaceId
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               projectUrl:
 *                 type: string
 *     responses:
 *       200:
 *         description: Project updated
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Project not found
 *
 *   delete:
 *     summary: Archive a project
 *     tags: [Projects]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workspaceId
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Project archived
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Project not found
 */

// Create project
router.post("/:workspaceId", protect, projectController.createProject);
router.get("/:workspaceId", protect, projectController.getWorkspaceProjects);
router.get("/:workspaceId/:projectId", protect, projectController.getProjectById);
router.patch("/:workspaceId/:projectId", protect, projectController.updateProject);
router.delete("/:workspaceId/:projectId", protect, projectController.deleteProject);


export default router;
