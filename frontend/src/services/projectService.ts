import api from "../lib/axios";
import type {
  Project,
  ProjectResponse,
  ProjectsResponse,
} from "../types/project";

export const getProjects = async (
  workspaceId: string,
): Promise<ProjectsResponse> => {
  const response = await api.get<ProjectsResponse>(
    `/projects/${encodeURIComponent(workspaceId)}`,
  );
  return response.data;
};

export const getProject = async (
  workspaceId: string,
  projectId: string,
): Promise<ProjectResponse> => {
  const response = await api.get<ProjectResponse>(
    `/projects/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}`,
  );
  return response.data;
};

export const createProject = async (
  workspaceId: string,
  data: Pick<Project, "name" | "description" | "projectUrl">,
): Promise<ProjectResponse> => {
  const response = await api.post<ProjectResponse>(
    `/projects/${encodeURIComponent(workspaceId)}`,
    data,
  );
  return response.data;
};

export const updateProject = async (
  workspaceId: string,
  projectId: string,
  data: Partial<Pick<Project, "name" | "description" | "projectUrl">>,
): Promise<ProjectResponse> => {
  const response = await api.patch<ProjectResponse>(
    `/projects/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}`,
    data,
  );
  return response.data;
};

export const archiveProject = async (
  workspaceId: string,
  projectId: string,
): Promise<void> => {
  await api.delete(
    `/projects/${encodeURIComponent(workspaceId)}/${encodeURIComponent(projectId)}`,
  );
};
