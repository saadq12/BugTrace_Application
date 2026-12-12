import { Readable } from "stream";
import cloudinary from "../config/cloudinary.js";
import Attachment from "../models/attachment.model.js";
import {
  processPendingAttachmentCleanups,
} from "../services/cascadeCleanupService.js";
import { respondWithDataError } from "../utils/dataErrors.js";

const errorCode = (error) => {
  const code = error?.http_code ?? error?.code ?? error?.name;
  const normalizedCode = String(code || "UPLOAD_FAILED");
  return /^[A-Z0-9_-]{1,40}$/i.test(normalizedCode)
    ? normalizedCode
    : "UPLOAD_FAILED";
};

const uploadFile = (file) =>
  new Promise((resolve, reject) => {
    const resourceType = file.mimetype.startsWith("video/")
      ? "video"
      : "image";
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: resourceType,
        folder: "bugtrace/attachments",
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result?.public_id || !result.secure_url) {
          return reject(Object.assign(new Error("Upload was not confirmed"), {
            code: "UPLOAD_NOT_CONFIRMED",
          }));
        }

        resolve({ result, resourceType });
      },
    );

    uploadStream.on("error", reject);
    Readable.from([file.buffer]).pipe(uploadStream);
  });

const compensateUpload = async ({
  publicId,
  url,
  resourceType,
  file,
  req,
}) => {
  let existing;
  try {
    existing = await Attachment.findOne({ publicId });
  } catch (error) {
    console.error("Unable to verify upload compensation target", {
      errorCode: errorCode(error),
    });
    return;
  }
  if (existing) return;

  try {
    await Attachment.create({
      publicId,
      url,
      filename: file.originalname || "attachment",
      fileType: file.mimetype,
      resourceType,
      uploadedBy: req.user._id,
      workspace: req.params.workspaceId,
      project: req.params.projectId,
      status: "cleanup_pending",
      nextCleanupAt: new Date(),
      lastCleanupErrorCode: "UPLOAD_COMPENSATION_PENDING",
    });
  } catch (error) {
    console.error("Unable to record Cloudinary compensation", {
      errorCode: errorCode(error),
    });
    return;
  }

  try {
    await processPendingAttachmentCleanups();
  } catch (error) {
    console.error("Cloudinary upload compensation queued for retry", {
      errorCode: errorCode(error),
    });
  }
};

export const uploadAttachments = async (req, res) => {
  const uploaded = [];

  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please select at least one file",
      });
    }

    for (const file of req.files) {
      const { result, resourceType } = await uploadFile(file);
      let attachment;

      try {
        attachment = await Attachment.create({
          publicId: result.public_id,
          url: result.secure_url,
          filename: file.originalname,
          fileType: file.mimetype,
          resourceType,
          uploadedBy: req.user._id,
          workspace: req.params.workspaceId,
          project: req.params.projectId,
          status: "uploaded",
        });
      } catch (error) {
        await compensateUpload({
          publicId: result.public_id,
          url: result.secure_url,
          resourceType,
          file,
          req,
        });
        throw error;
      }

      uploaded.push(attachment);
    }

    return res.status(200).json({
      success: true,
      message: "Attachments uploaded successfully",
      data: uploaded.map((attachment) => ({
        attachmentId: attachment._id,
        publicId: attachment.publicId,
        url: attachment.url,
        filename: attachment.filename,
        fileType: attachment.fileType,
        resourceType: attachment.resourceType,
        uploadedBy: attachment.uploadedBy,
        uploadedAt: attachment.uploadedAt,
      })),
    });
  } catch (error) {
    if (uploaded.length > 0) {
      await Attachment.updateMany(
        {
          _id: { $in: uploaded.map((attachment) => attachment._id) },
          status: "uploaded",
        },
        {
          $set: {
            status: "cleanup_pending",
            nextCleanupAt: new Date(),
            lastCleanupErrorCode: "BATCH_UPLOAD_ABORTED",
          },
        },
      );
      try {
        await processPendingAttachmentCleanups();
      } catch (cleanupError) {
        console.error("Upload cleanup queued for retry", {
          errorCode: errorCode(cleanupError),
        });
      }
    }

    return respondWithDataError(
      res,
      error,
      "uploadAttachments",
      "Failed to upload attachments",
    );
  }
};
