
export interface DashboardStatus {
  _id: string;
  count: number;
}

export interface DashboardSeverity {
  _id: string;
  count: number;
}

export interface DashboardAssignee {
  totalAssigned: number;
  developerId: string;
  developerName: string;
}

export interface DashboardData {
  totalBugs: number;
  bugsByStatus: DashboardStatus[];
  bugsBySeverity: DashboardSeverity[];
  openBugs: number;
  resolvedBugs: number;
  awaitingQaBugs?: number;
  bugsByAssignee: DashboardAssignee[];
}

export interface DashboardResponse {
  success: boolean;
  data: DashboardData;
}
