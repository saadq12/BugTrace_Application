import express from "express";
import { Workspacecontroller } from "../controllers/workspaceController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", protect, Workspacecontroller.createWorkspace);
router.get("/my-workspaces", protect, Workspacecontroller.getMyWorkspaces);
router.patch("/:workspaceId", protect, Workspacecontroller.updateWorkspace);
router.delete("/:workspaceId", protect, Workspacecontroller.DeleteWorkspace);
router.get(
  "/:workspaceId/members",
  protect,
  Workspacecontroller.GetWorkspaceMembers,
);
router.post(
  "/:workspaceId/invite",
  protect,
  Workspacecontroller.inviteWorkspaceMember,
);
router.patch(
  "/:workspaceId/accept-invitation",
  protect,
  Workspacecontroller.acceptWorkspaceInvitation,
);
router.patch(
  "/:workspaceId/members/:memberId/role",
  protect,
  Workspacecontroller.updateMemberRole,
);
router.delete(
  "/:workspaceId/members/:memberId",
  protect,
  Workspacecontroller.removeWorkspaceMember,
);
export default router;
