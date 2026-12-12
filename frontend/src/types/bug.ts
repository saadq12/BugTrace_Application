export const BUG_STATUSES = [
  "new",
  "under_review",
  "assigned",
  "in_progress",
  "fixed",
  "reopened",
  "closed",
  "rejected",
  "duplicate",
] as const;

export const BUG_SEVERITIES = ["critical", "high", "medium", "low"] as const;
export const BUG_PRIORITIES = ["urgent", "high", "medium", "low"] as const;
export const BUG_FREQUENCIES = [
  "always",
  "frequently",
  "sometimes",
  "once",
] as const;

export type BugStatus = (typeof BUG_STATUSES)[number];
export type BugSeverity = (typeof BUG_SEVERITIES)[number];
export type BugPriority = (typeof BUG_PRIORITIES)[number];
export type BugFrequency = (typeof BUG_FREQUENCIES)[number];

export interface BugUser {
  _id: string;
  name: string;
  email: string;
  avatar?: string;
}

export interface BugAttachment {
  attachmentId?: string;
  publicId?: string;
  url: string;
  filename: string;
  fileType: string;
  resourceType: "image" | "video";
  uploadedBy?: string;
  uploadedAt: string;
}

export interface ReproductionStep {
  stepNumber: number;
  instruction: string;
}

export interface Bug {
  _id: string;
  reference: string;
  title: string;
  description: string;
  project: string | { _id: string; name: string };
  workspace: string | { _id: string; name: string };
  reporter: string | BugUser;
  assignee: string | BugUser | null;
  expectedResult: string;
  actualResult: string;
  reproductionSteps: ReproductionStep[];
  severity: BugSeverity;
  priority: BugPriority;
  frequency: BugFrequency;
  status: BugStatus;
  statusHistory?: BugStatusHistoryEntry[];
  environment?: Record<string, string | number | undefined>;
  attachments: BugAttachment[];
  duplicateOf?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BugStatusHistoryEntry {
  _id: string;
  status: BugStatus;
  changedBy: string | Pick<BugUser, "_id" | "name" | "email"> | null;
  changedAt: string;
  note?: string;
}

export interface BugListFilters {
  search?: string;
  status?: BugStatus | "";
  severity?: BugSeverity | "";
  priority?: BugPriority | "";
  page?: number;
  limit?: number;
}

export interface BugListResponse {
  success: boolean;
  count: number;
  pagination: {
    totalBugs: number;
    currentPage: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  data: Bug[];
}

export interface BugResponse {
  success: boolean;
  data: Bug;
}

export interface CreateBugInput {
  title: string;
  description: string;
  expectedResult: string;
  actualResult: string;
  reproductionSteps: ReproductionStep[];
  severity: BugSeverity;
  priority: BugPriority;
  frequency: BugFrequency;
  attachments: Array<{ attachmentId: string }>;
}

export type UpdateBugInput = Pick<
  CreateBugInput,
  | "title"
  | "description"
  | "expectedResult"
  | "actualResult"
  | "reproductionSteps"
  | "severity"
  | "priority"
  | "frequency"
>;
