import express from "express";
import { Workspacecontroller } from "../controllers/workspaceController.js";
import protect from "../middleware/authMiddleware.js";
import {
  requireActiveWorkspace,
  requireActiveWorkspaceMember,
} from "../middleware/workspaceAccessMiddleware.js";

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Workspaces
 *   description: Workspace and membership management
 */

/**
 * @swagger
 * /api/workspaces:
 *   post:
 *     summary: Create a workspace
 *     tags: [Workspaces]
 *     security:
 *       - BearerAuth: []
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
 *     responses:
 *       201:
 *         description: Workspace created
 *       400:
 *         description: Invalid input
 *
 * /api/workspaces/my-workspaces:
 *   get:
 *     summary: Get my workspaces
 *     tags: [Workspaces]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Workspaces retrieved
 *
 * /api/workspaces/{workspaceId}:
 *   patch:
 *     summary: Update a workspace
 *     tags: [Workspaces]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workspaceId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Workspace updated
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Workspace not found
 *
 *   delete:
 *     summary: Archive a workspace
 *     tags: [Workspaces]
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
 *         description: Workspace archived
 *       403:
 *         description: Forbidden
 *
 * /api/workspaces/{workspaceId}/members:
 *   get:
 *     summary: Get active members and pending invitations
 *     tags: [Workspaces]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workspaceId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: includeInvitations
 *         required: false
 *         schema:
 *           type: boolean
 *         description: Include pending invitations alongside active members
 *     responses:
 *       200:
 *         description: Members retrieved
 *       403:
 *         description: Forbidden
 *
 * /api/workspaces/{workspaceId}/invite:
 *   post:
 *     summary: Invite a workspace member
 *     tags: [Workspaces]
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
 *             required: [email, role]
 *             properties:
 *               email:
 *                 type: string
 *               role:
 *                 type: string
 *                 enum: [manager, qa, developer]
 *     responses:
 *       201:
 *         description: Member invited
 *       400:
 *         description: Invalid invitation
 *       403:
 *         description: Forbidden
 *
 * /api/workspaces/{workspaceId}/accept-invitation:
 *   patch:
 *     summary: Accept workspace invitation
 *     tags: [Workspaces]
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
 *         description: Invitation accepted
 *       404:
 *         description: Invitation not found
 *
 * /api/workspaces/{workspaceId}/decline-invitation:
 *   patch:
 *     summary: Decline a workspace invitation
 *     tags: [Workspaces]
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
 *         description: Invitation declined
 *       404:
 *         description: Invitation not found
 *
 * /api/workspaces/{workspaceId}/members/{memberId}/role:
 *   patch:
 *     summary: Change member role
 *     tags: [Workspaces]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workspaceId
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: memberId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [role]
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [manager, qa, developer]
 *     responses:
 *       200:
 *         description: Member role updated
 *       403:
 *         description: Forbidden
 *
 * /api/workspaces/{workspaceId}/members/{memberId}:
 *   delete:
 *     summary: Remove a workspace member
 *     tags: [Workspaces]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workspaceId
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: memberId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Member removed
 *       403:
 *         description: Forbidden
 */

router.post("/", protect, Workspacecontroller.createWorkspace);
router.get("/my-workspaces", protect, Workspacecontroller.getMyWorkspaces);
router.patch(
  "/:workspaceId/accept-invitation",
  protect,
  requireActiveWorkspace,
  Workspacecontroller.acceptWorkspaceInvitation,
);
router.patch(
  "/:workspaceId/decline-invitation",
  protect,
  requireActiveWorkspace,
  Workspacecontroller.declineWorkspaceInvitation,
);

router.use("/:workspaceId", protect, requireActiveWorkspaceMember);

router.patch("/:workspaceId", Workspacecontroller.updateWorkspace);
router.delete("/:workspaceId", Workspacecontroller.DeleteWorkspace);
router.get(
  "/:workspaceId/members",
  Workspacecontroller.GetWorkspaceMembers,
);
router.post(
  "/:workspaceId/invite",
  Workspacecontroller.inviteWorkspaceMember,
);
router.patch(
  "/:workspaceId/members/:memberId/role",
  Workspacecontroller.updateMemberRole,
);
router.delete(
  "/:workspaceId/members/:memberId",
  Workspacecontroller.removeWorkspaceMember,
);
export default router;
