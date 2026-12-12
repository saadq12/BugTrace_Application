
import express from "express";
import  protect  from "../middleware/authMiddleware.js";
import { getDashboardStats } from "../controllers/dashboardController.js";
import { requireActiveWorkspaceMember } from "../middleware/workspaceAccessMiddleware.js";

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Dashboard
 *   description: Workspace dashboard statistics
 */

/**
 * @swagger
 * /api/dashboard/{workspaceId}:
 *   get:
 *     summary: Get workspace dashboard statistics
 *     tags: [Dashboard]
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
 *         description: Dashboard statistics retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     totalBugs:
 *                       type: integer
 *                     bugsByStatus:
 *                       type: array
 *                       items:
 *                         type: object
 *                     bugsBySeverity:
 *                       type: array
 *                       items:
 *                         type: object
 *                     openBugs:
 *                       type: integer
 *                     resolvedBugs:
 *                       type: integer
 *                     bugsByAssignee:
 *                       type: array
 *                       items:
 *                         type: object
 *       403:
 *         description: Forbidden
 */

router.get(
  "/:workspaceId",
  protect,
  requireActiveWorkspaceMember,
  getDashboardStats,
);

export default router;
