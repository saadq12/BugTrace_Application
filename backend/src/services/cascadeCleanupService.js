import cloudinary from "../config/cloudinary.js";
import Attachment from "../models/attachment.model.js";
import Bug from "../models/bugs.model.js";
import CascadeCleanup from "../models/cascadeCleanup.model.js";
import Comment from "../models/comment.model.js";
import Notification from "../models/notification.model.js";

const RETRY_DELAY_MS = 60_000;
const MANAGED_ATTACHMENT_FOLDER = "bugtrace/attachments/";

const safeErrorCode = (error) => {
  const code = error?.http_code ?? error?.code ?? error?.name;
  const normalizedCode = String(code || "CLEANUP_FAILED");
  return /^[A-Z0-9_-]{1,40}$/i.test(normalizedCode)
    ? normalizedCode
    : "CLEANUP_FAILED";
};

export const cloudinaryPublicIdFromUrl = (url, resourceType) => {
  if (typeof url !== "string" || !["image", "video"].includes(resourceType)) {
    return null;
  }

  try {
    const parsedUrl = new URL(url);
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    if (
      parsedUrl.hostname !== "res.cloudinary.com" ||
      !cloudName
    ) {
      return null;
    }

    const prefix = `/${cloudName}/${resourceType}/upload/`;
    const prefixIndex = parsedUrl.pathname.indexOf(prefix);
    if (prefixIndex === -1) return null;

    const path = parsedUrl.pathname.slice(prefixIndex + prefix.length);
    const segments = path.split("/").filter(Boolean);
    if (segments[0]?.startsWith("v") && /^v\d+$/.test(segments[0])) {
      segments.shift();
    }

    if (segments.length === 0) return null;
    segments[segments.length - 1] = segments.at(-1).replace(/\.[^.]+$/, "");
    return segments.every(Boolean) ? segments.join("/") : null;
  } catch {
    return null;
  }
};

export const registerBugAttachmentsForCleanup = async (bug) => {
  for (const attachment of bug.attachments || []) {
    const publicId =
      attachment.publicId ||
      cloudinaryPublicIdFromUrl(attachment.url, attachment.resourceType);
    if (!publicId?.startsWith(MANAGED_ATTACHMENT_FOLDER)) continue;

    const existing = await Attachment.findOne({ publicId });
    if (existing) {
      if (
        String(existing.bug || "") === String(bug._id) &&
        existing.status === "attached"
      ) {
        continue;
      }

      if (!existing.bug && existing.status === "uploaded") {
        existing.bug = bug._id;
        existing.status = "attached";
        await existing.save();
      }
      continue;
    }

    try {
      await Attachment.create({
        publicId,
        url: attachment.url,
        filename: attachment.filename || "attachment",
        fileType: attachment.fileType || "application/octet-stream",
        resourceType: attachment.resourceType,
        uploadedBy: attachment.uploadedBy || bug.reporter,
        workspace: bug.workspace,
        project: bug.project,
        bug: bug._id,
        status: "attached",
        uploadedAt: attachment.uploadedAt || new Date(),
      });
    } catch (error) {
      if (error?.code !== 11000) throw error;

      const racedRecord = await Attachment.findOne({ publicId });
      if (
        racedRecord &&
        !racedRecord.bug &&
        racedRecord.status === "uploaded"
      ) {
        racedRecord.bug = bug._id;
        racedRecord.status = "attached";
        await racedRecord.save();
      }
    }
  }
};

export const scheduleBugCascadeCleanup = async (bugId) => {
  try {
    return await CascadeCleanup.findOneAndUpdate(
      { bugId },
      {
        $setOnInsert: {
          bugId,
          status: "pending",
          nextAttemptAt: new Date(),
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
    return CascadeCleanup.findOne({ bugId });
  }
};

const deferCleanup = async (task, error) => {
  await CascadeCleanup.updateOne(
    { _id: task._id, status: "pending" },
    {
      $inc: { attempts: 1 },
      $set: {
        nextAttemptAt: new Date(Date.now() + RETRY_DELAY_MS),
        lastErrorCode: safeErrorCode(error),
      },
    },
  );
};

const processAttachmentCleanup = async (attachment) => {
  if (
    attachment.bug &&
    (await Bug.exists({ _id: attachment.bug }))
  ) {
    await Attachment.updateOne(
      { _id: attachment._id, status: "cleanup_pending" },
      { $set: { nextCleanupAt: new Date(Date.now() + RETRY_DELAY_MS) } },
    );
    return;
  }

  if (!attachment.publicId.startsWith(MANAGED_ATTACHMENT_FOLDER)) {
    await Attachment.updateOne(
      { _id: attachment._id, status: "cleanup_pending" },
      {
        $set: {
          status: "retained",
          bug: null,
          lastCleanupErrorCode: "OUTSIDE_MANAGED_FOLDER",
        },
      },
    );
    return;
  }

  const referencedElsewhere = await Bug.exists({
    _id: { $ne: attachment.bug },
    $or: [
      { "attachments.publicId": attachment.publicId },
      { "attachments.url": attachment.url },
    ],
  });

  if (referencedElsewhere) {
    await Attachment.updateOne(
      { _id: attachment._id, status: "cleanup_pending" },
      {
        $set: {
          status: "retained",
          bug: null,
          lastCleanupErrorCode: "SHARED_REFERENCE",
        },
      },
    );
    return;
  }

  try {
    const result = await cloudinary.uploader.destroy(attachment.publicId, {
      resource_type: attachment.resourceType,
    });

    if (!["ok", "not found"].includes(result?.result)) {
      throw Object.assign(new Error("Cloudinary deletion was not confirmed"), {
        code: "DELETE_NOT_CONFIRMED",
      });
    }

    await Attachment.updateOne(
      { _id: attachment._id, status: "cleanup_pending" },
      {
        $set: {
          status: "cleaned",
          bug: null,
          cleanedAt: new Date(),
          lastCleanupErrorCode: null,
        },
      },
    );
  } catch (error) {
    await Attachment.updateOne(
      { _id: attachment._id, status: "cleanup_pending" },
      {
        $inc: { cleanupAttempts: 1 },
        $set: {
          nextCleanupAt: new Date(Date.now() + RETRY_DELAY_MS),
          lastCleanupErrorCode: safeErrorCode(error),
        },
      },
    );
  }
};

export const processBugCascadeCleanup = async (taskId) => {
  const task = await CascadeCleanup.findById(taskId);
  if (!task || task.status === "completed") return task;

  if (await Bug.exists({ _id: task.bugId })) {
    await deferCleanup(task, { code: "BUG_STILL_EXISTS" });
    return task;
  }

  await Comment.deleteMany({ bug: task.bugId });
  await Notification.deleteMany({ bug: task.bugId });
  await Attachment.updateMany(
    { bug: task.bugId, status: "attached" },
    { $set: { status: "cleanup_pending", nextCleanupAt: new Date() } },
  );

  const attachments = await Attachment.find({
    bug: task.bugId,
    status: "cleanup_pending",
    nextCleanupAt: { $lte: new Date() },
  });

  for (const attachment of attachments) {
    await processAttachmentCleanup(attachment);
  }

  const pendingAttachments = await Attachment.exists({
    bug: task.bugId,
    status: "cleanup_pending",
  });
  if (pendingAttachments) {
    await deferCleanup(task, { code: "ATTACHMENT_CLEANUP_PENDING" });
    return task;
  }

  task.status = "completed";
  task.completedAt = new Date();
  task.lastErrorCode = null;
  await task.save();
  return task;
};

export const processPendingCascadeCleanups = async () => {
  const tasks = await CascadeCleanup.find({
    status: "pending",
    nextAttemptAt: { $lte: new Date() },
  })
    .sort({ createdAt: 1 })
    .limit(25);

  for (const task of tasks) {
    try {
      await processBugCascadeCleanup(task._id);
    } catch (error) {
      console.error("Bug cascade cleanup failed", {
        taskId: String(task._id),
        errorCode: safeErrorCode(error),
      });
      await deferCleanup(task, error);
    }
  }
};

export const processPendingAttachmentCleanups = async () => {
  const uploadExpiry = new Date(Date.now() - 24 * 60 * 60 * 1000);
  await Attachment.updateMany(
    {
      status: "uploaded",
      createdAt: { $lte: uploadExpiry },
    },
    {
      $set: {
        status: "cleanup_pending",
        nextCleanupAt: new Date(),
        lastCleanupErrorCode: "UNCLAIMED_UPLOAD_EXPIRED",
      },
    },
  );

  const attachments = await Attachment.find({
    status: "cleanup_pending",
    nextCleanupAt: { $lte: new Date() },
  }).limit(50);

  for (const attachment of attachments) {
    await processAttachmentCleanup(attachment);
  }
};

export const startCascadeCleanupWorker = () => {
  const timer = setInterval(() => {
    void Promise.all([
      processPendingCascadeCleanups(),
      processPendingAttachmentCleanups(),
    ]).catch((error) => {
      console.error("Cleanup worker failed", {
        errorCode: safeErrorCode(error),
      });
    });
  }, RETRY_DELAY_MS);

  timer.unref();
  void Promise.all([
    processPendingCascadeCleanups(),
    processPendingAttachmentCleanups(),
  ]).catch((error) => {
    console.error("Initial cleanup pass failed", {
      errorCode: safeErrorCode(error),
    });
  });
  return timer;
};
