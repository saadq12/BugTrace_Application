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
