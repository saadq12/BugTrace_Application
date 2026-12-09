import express from "express";

import protect from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

import { uploadAttachments } from "../controllers/attachmentController.js";

import {
  createBug,
  getBugs,
  getBug,
  updateBug,
  deleteBug,
  assignBug,updateBugStatus
} from "../controllers/bugController.js";

const router = express.Router();


/**
 * @swagger
 * tags:
 *   name: Bugs
 *   description: Bug reporting and management
 */

/**
 * @swagger
 * /api/bugs/attachments:
 *   post:
 *     summary: Upload bug attachments
 *     tags: [Bugs]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               attachments:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 maxItems: 5
 *     responses:
 *       200:
 *         description: Attachments uploaded
 *       400:
 *         description: Invalid files
 */

/**
 * @swagger
 * /api/bugs/{workspaceId}/{projectId}:
 *   post:
 *     summary: Create a bug
 *     tags: [Bugs]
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
 *             required:
 *               - title
 *               - description
 *               - expectedResult
 *               - actualResult
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               expectedResult:
 *                 type: string
 *               actualResult:
 *                 type: string
 *               severity:
 *                 type: string
 *                 enum: [critical, high, medium, low]
 *               priority:
 *                 type: string
 *                 enum: [urgent, high, medium, low]
 *     responses:
 *       201:
 *         description: Bug created
 *       400:
 *         description: Invalid input
 *       403:
 *         description: Forbidden
 *
 *   get:
 *     summary: Get bugs with search, filters and pagination
 *     tags: [Bugs]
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
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *       - in: query
 *         name: severity
 *         schema:
 *           type: string
 *       - in: query
 *         name: priority
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Bugs retrieved successfully
 *       400:
 *         description: Invalid filters or pagination
 *
 * /api/bugs/{workspaceId}/{projectId}/{bugId}:
 *   get:
 *     summary: Get a single bug
 *     tags: [Bugs]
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
 *       - in: path
 *         name: bugId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Bug retrieved
 *       404:
 *         description: Bug not found
 *
 *   patch:
 *     summary: Update a bug
 *     tags: [Bugs]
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
 *       - in: path
 *         name: bugId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               severity:
 *                 type: string
 *               priority:
 *                 type: string
 *     responses:
 *       200:
 *         description: Bug updated
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Bug not found
 *
 *   delete:
 *     summary: Delete a bug
 *     tags: [Bugs]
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
 *       - in: path
 *         name: bugId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Bug deleted
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Bug not found
 *
 * /api/bugs/{workspaceId}/{projectId}/{bugId}/assign:
 *   patch:
 *     summary: Assign bug to a developer
 *     tags: [Bugs]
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
 *       - in: path
 *         name: bugId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [assigneeId]
 *             properties:
 *               assigneeId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Bug assigned
 *       403:
 *         description: Forbidden
 *
 * /api/bugs/{workspaceId}/{projectId}/{bugId}/status:
 *   patch:
 *     summary: Update bug status
 *     tags: [Bugs]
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
 *       - in: path
 *         name: bugId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [new, under_review, assigned, in_progress, fixed, reopened, closed, rejected, duplicate]
 *     responses:
 *       200:
 *         description: Bug status updated
 *       400:
 *         description: Invalid status
 *       403:
 *         description: Forbidden
 */


router.post(
  "/attachments",
  protect,
  upload.array("attachments", 5),
  uploadAttachments,
);

router.post("/:workspaceId/:projectId", protect, createBug);

router.get("/:workspaceId/:projectId", protect, getBugs);

router.get("/:workspaceId/:projectId/:bugId", protect, getBug);

router.patch("/:workspaceId/:projectId/:bugId", protect, updateBug);

router.delete("/:workspaceId/:projectId/:bugId", protect, deleteBug);

router.patch("/:workspaceId/:projectId/:bugId/assign", protect, assignBug);
router.patch(
  "/:workspaceId/:projectId/:bugId/status",
  protect,
  updateBugStatus,
);

export default router;
