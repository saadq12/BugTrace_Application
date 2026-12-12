import api from "../lib/axios";
import type {
  CommentResponse,
  CommentsResponse,
} from "../types/comment";

export const getComments = async (
  workspaceId: string,
  projectId: string,
  bugId: string,
): Promise<CommentsResponse> => {
  const response = await api.get<CommentsResponse>(
    `/comments/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}/${encodeURIComponent(bugId)}`,
  );
  return response.data;
};

export const createComment = async (
  workspaceId: string,
  projectId: string,
  bugId: string,
  content: string,
): Promise<CommentResponse> => {
  const response = await api.post<CommentResponse>(
    `/comments/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}/${encodeURIComponent(bugId)}`,
    { content },
  );
  return response.data;
};

export const deleteComment = async (
  workspaceId: string,
  projectId: string,
  bugId: string,
  commentId: string,
): Promise<void> => {
  await api.delete(
    `/comments/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}/${encodeURIComponent(bugId)}/${encodeURIComponent(commentId)}`,
  );
};
