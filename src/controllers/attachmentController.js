import cloudinary from "../config/cloudinary.js";
import { Readable } from "stream";

export const uploadAttachments = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please select at least one file",
      });
    }

    const uploadedFiles = await Promise.all(
      req.files.map((file) => {
        return new Promise((resolve, reject) => {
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

              resolve({
                url: result.secure_url,
                filename: file.originalname,
                fileType: file.mimetype,
                resourceType,
                uploadedBy: req.user._id,
                uploadedAt: new Date(),
              });
            }
          );

          Readable.from(file.buffer).pipe(uploadStream);
        });
      })
    );

    return res.status(200).json({
      success: true,
      message: "Attachments uploaded successfully",
      data: uploadedFiles,
    });
  } catch (error) {
    console.error("Upload Attachments Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to upload attachments",
    });
  }
};