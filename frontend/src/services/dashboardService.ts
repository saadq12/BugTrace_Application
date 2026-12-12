
import api from "../lib/axios";
import type { DashboardResponse } from "../types/dashboard";

export const getDashboard = async (
  workspaceId: string
): Promise<DashboardResponse> => {
  const response = await api.get<DashboardResponse>(
    `/dashboard/${workspaceId}`
  );

  return response.data;
};
