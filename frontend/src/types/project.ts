export interface Project {
  _id: string;
  name: string;
  description: string;
  projectUrl: string;
  workspace: string;
  createdBy: string | { _id: string; name: string; email: string };
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
}

export interface ProjectResponse {
  success: boolean;
  data: Project;
}

export interface ProjectsResponse {
  success: boolean;
  count: number;
  data: Project[];
}
