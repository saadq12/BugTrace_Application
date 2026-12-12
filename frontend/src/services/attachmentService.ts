import api from "../lib/axios";

export interface BugAttachment {
  attachmentId: string;
  publicId: string;
  url: string;
  filename: string;
  fileType: string;
  resourceType: "image" | "video";
  uploadedBy: string;
  uploadedAt: string;
}

interface UploadAttachmentsResponse {
  success: boolean;
  message: string;
  data: BugAttachment[];
}

export const uploadAttachments = async (
  workspaceId: string,
  projectId: string,
  files: File[],
  onProgress?: (progress: number) => void,
): Promise<BugAttachment[]> => {
  const formData = new FormData();
  for (const file of files) {
    formData.append("attachments", file);
  }

  const response = await api.post<UploadAttachmentsResponse>(
    `/bugs/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}/attachments`,
    formData,
    {
      headers: {
        "Content-Type": undefined,
      },
      onUploadProgress: (event) => {
        if (event.total) {
          onProgress?.(Math.round((event.loaded / event.total) * 100));
        }
      },
    },
  );

  return response.data.data;
};
