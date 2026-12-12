
export interface Workspace {
  _id: string;
  name: string;
  slug: string;
  description: string;
  owner: string;
  status: "active" | "archived";
  role: "owner" | "manager" | "qa" | "developer";
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceResponse {
  success: boolean;
  count: number;
  data: Workspace[];
}
