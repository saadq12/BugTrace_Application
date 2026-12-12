
import express from "express";
import  protect from "../middleware/authMiddleware.js";
import {
  requireActiveProject,
  requireActiveWorkspaceMember,
} from "../middleware/workspaceAccessMiddleware.js";

import {
  createComment,
  getComments,
  deleteComment,
} from "../controllers/commentController.js";

const router = express.Router();

router.use("/:workspaceId", protect, requireActiveWorkspaceMember);
router.use("/:workspaceId/:projectId", requireActiveProject);

/**
 * @swagger
 * tags:
 *   name: Comments
 *   description: Bug discussion and comments
 */

/**
 * @swagger
 * /api/comments/{workspaceId}/{projectId}/{bugId}:
 *   post:
 *     summary: Create a comment on a bug
 *     tags: [Comments]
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
 *             required: [content]
 *             properties:
 *               content:
 *                 type: string
 *     responses:
 *       201:
 *         description: Comment created
 *       400:
 *         description: Invalid comment
 *       403:
 *         description: Forbidden
 *
 *   get:
 *     summary: Get comments for a bug
 *     tags: [Comments]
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
 *         description: Comments retrieved
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Bug not found
 *
 * /api/comments/{workspaceId}/{projectId}/{bugId}/{commentId}:
 *   delete:
 *     summary: Delete a comment
 *     tags: [Comments]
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
 *       - in: path
 *         name: commentId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Comment deleted
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Comment not found
 */

router.post(
  "/:workspaceId/:projectId/:bugId",
  createComment
);

router.get(
  "/:workspaceId/:projectId/:bugId",
  getComments
);

router.delete(
  "/:workspaceId/:projectId/:bugId/:commentId",
  deleteComment
);

export default router;
