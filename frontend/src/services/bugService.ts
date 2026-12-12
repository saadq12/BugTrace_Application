import api from "../lib/axios";
import type {
  BugListFilters,
  BugListResponse,
  BugResponse,
  CreateBugInput,
  UpdateBugInput,
  BugStatus,
} from "../types/bug";

export const getBugs = async (
  workspaceId: string,
  projectId: string,
  filters: BugListFilters,
): Promise<BugListResponse> => {
  const response = await api.get<BugListResponse>(
    `/bugs/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}`,
    { params: filters },
  );
  return response.data;
};

export const getWorkspaceBugs = async (
  workspaceId: string,
  filters: BugListFilters,
): Promise<BugListResponse> => {
  const response = await api.get<BugListResponse>(
    `/bugs/${encodeURIComponent(workspaceId)}`,
    { params: filters },
  );
  return response.data;
};

export const getBug = async (
  workspaceId: string,
  projectId: string,
  bugId: string,
): Promise<BugResponse> => {
  const response = await api.get<BugResponse>(
    `/bugs/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}/${encodeURIComponent(bugId)}`,
  );
  return response.data;
};

export const createBug = async (
  workspaceId: string,
  projectId: string,
  input: CreateBugInput,
): Promise<BugResponse> => {
  const response = await api.post<BugResponse>(
    `/bugs/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}`,
    input,
  );
  return response.data;
};

export const updateBug = async (
  workspaceId: string,
  projectId: string,
  bugId: string,
  input: UpdateBugInput,
): Promise<BugResponse> => {
  const response = await api.patch<BugResponse>(
    `/bugs/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}/${encodeURIComponent(bugId)}`,
    input,
  );
  return response.data;
};

export const deleteBug = async (
  workspaceId: string,
  projectId: string,
  bugId: string,
): Promise<void> => {
  await api.delete(
    `/bugs/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}/${encodeURIComponent(bugId)}`,
  );
};

export const assignBug = async (
  workspaceId: string,
  projectId: string,
  bugId: string,
  assigneeId: string,
): Promise<BugResponse> => {
  const response = await api.patch<BugResponse>(
    `/bugs/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}/${encodeURIComponent(bugId)}/assign`,
    { assigneeId },
  );
  return response.data;
};

export const updateBugStatus = async (
  workspaceId: string,
  projectId: string,
  bugId: string,
  status: BugStatus,
  note?: string,
): Promise<BugResponse> => {
  const response = await api.patch<BugResponse>(
    `/bugs/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}/${encodeURIComponent(bugId)}/status`,
    { status, ...(note ? { note } : {}) },
  );
  return response.data;
};
