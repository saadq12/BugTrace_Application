import express from "express";
import { rateLimit } from "express-rate-limit";

import protect from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";
import {
  requireActiveProject,
  requireActiveWorkspaceMember,
} from "../middleware/workspaceAccessMiddleware.js";

import { uploadAttachments } from "../controllers/attachmentController.js";

import {
  createBug,
  getBugs,
  getWorkspaceBugs,
  getBug,
  updateBug,
  deleteBug,
  assignBug,updateBugStatus
} from "../controllers/bugController.js";

const router = express.Router();

const attachmentUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many attachment uploads. Please try again later.",
  },
});


/**
 * @swagger
 * tags:
 *   name: Bugs
 *   description: Bug reporting and management
 */

/**
 * @swagger
 * /api/bugs/{workspaceId}/{projectId}/attachments:
 *   post:
 *     summary: Upload bug attachments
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
 *                 description: Each file may be up to 10 MB.
 *     responses:
 *       200:
 *         description: Attachments uploaded and registered for the supplied workspace and project
 *       403:
 *         description: Active workspace membership required
 *       404:
 *         description: Active workspace or project not found
 *       400:
 *         description: Invalid files
 *       413:
 *         description: Attachment exceeds the upload size limit
 *       429:
 *         description: Upload rate limit exceeded
 */

/**
 * @swagger
 * /api/bugs/{workspaceId}:
 *   get:
 *     summary: Get bugs across active projects in a workspace
 *     tags: [Bugs]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workspaceId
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
 *         description: Bugs retrieved from active projects in the authorized workspace
 *       403:
 *         description: Active workspace membership required

 *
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
 *               attachments:
 *                 type: array
 *                 description: Use the attachmentId values returned by the upload endpoint.
 *                 items:
 *                   type: object
 *                   required: [attachmentId]
 *                   properties:
 *                     attachmentId:
 *                       type: string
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
 *         description: Bug deleted; comments and notifications are removed and Cloudinary attachment cleanup is queued safely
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
 *               note:
 *                 type: string
 *                 maxLength: 2000
 *                 description: Optional fix note, or required reason when reopening a fixed bug
 *     responses:
 *       200:
 *         description: Bug status updated
 *       400:
 *         description: Invalid status
 *       403:
 *         description: Forbidden
 */


router.post(
  "/:workspaceId/:projectId/attachments",
  protect,
  requireActiveWorkspaceMember,
  requireActiveProject,
  attachmentUploadLimiter,
  upload.array("attachments", 5),
  uploadAttachments,
);

router.use("/:workspaceId", protect, requireActiveWorkspaceMember);
router.use("/:workspaceId/:projectId", requireActiveProject);

router.post("/:workspaceId/:projectId", createBug);

router.get("/:workspaceId", getWorkspaceBugs);

router.get("/:workspaceId/:projectId", getBugs);

router.get("/:workspaceId/:projectId/:bugId", getBug);

router.patch("/:workspaceId/:projectId/:bugId", updateBug);

router.delete("/:workspaceId/:projectId/:bugId", deleteBug);

router.patch("/:workspaceId/:projectId/:bugId/assign", assignBug);
router.patch(
  "/:workspaceId/:projectId/:bugId/status",
  updateBugStatus,
);

export default router;
