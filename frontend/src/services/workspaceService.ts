
import api from "../lib/axios";
import type {
  WorkspaceResponse,
  Workspace,
} from "../types/workspace";

export interface WorkspaceMember {
  membershipId: string;
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: Workspace["role"];
  status: "active" | "invited";
  joinedAt: string;
}

interface WorkspaceMembersResponse {
  success: boolean;
  count: number;
  data: WorkspaceMember[];
}

export const getMyWorkspaces = async (): Promise<WorkspaceResponse> => {
  const response = await api.get<WorkspaceResponse>(
    "/workspaces/my-workspaces"
  );

  return response.data;
};

export const createWorkspace = async (data: {
  name: string;
  description: string;
}): Promise<Workspace> => {
  const response = await api.post<{
    success: boolean;
    data: Workspace;
  }>("/workspaces", data);

  return response.data.data;
};

export const updateWorkspace = async (
  workspaceId: string,
  data: { name?: string; description?: string },
): Promise<Workspace> => {
  const response = await api.patch<{ success: boolean; data: Workspace }>(
    `/workspaces/${encodeURIComponent(workspaceId)}`,
    data,
  );
  return response.data.data;
};

export const archiveWorkspace = async (workspaceId: string): Promise<void> => {
  await api.delete(`/workspaces/${encodeURIComponent(workspaceId)}`);
};

export const getWorkspaceMembers = async (
  workspaceId: string,
  includeInvitations = false,
): Promise<WorkspaceMembersResponse> => {
  const response = await api.get<WorkspaceMembersResponse>(
    `/workspaces/${encodeURIComponent(workspaceId)}/members${
      includeInvitations ? "?includeInvitations=true" : ""
    }`,
  );
  return response.data;
};

export const inviteWorkspaceMember = async (
  workspaceId: string,
  data: { email: string; role: Exclude<Workspace["role"], "owner"> },
): Promise<void> => {
  await api.post(`/workspaces/${encodeURIComponent(workspaceId)}/invite`, data);
};

export const acceptWorkspaceInvitation = async (
  workspaceId: string,
): Promise<void> => {
  await api.patch(
    `/workspaces/${encodeURIComponent(workspaceId)}/accept-invitation`,
  );
};

export const declineWorkspaceInvitation = async (
  workspaceId: string,
): Promise<void> => {
  await api.patch(
    `/workspaces/${encodeURIComponent(workspaceId)}/decline-invitation`,
  );
};

export const updateWorkspaceMemberRole = async (
  workspaceId: string,
  memberId: string,
  role: Exclude<Workspace["role"], "owner">,
): Promise<void> => {
  await api.patch(
    `/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(memberId)}/role`,
    { role },
  );
};

export const removeWorkspaceMember = async (
  workspaceId: string,
  memberId: string,
): Promise<void> => {
  await api.delete(
    `/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(memberId)}`,
  );
};
