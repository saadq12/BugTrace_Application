import type { BugStatus } from "./bug";

export interface NotificationBug {
  _id: string;
  reference: string;
  title: string;
  status: BugStatus;
  project?: string | { _id: string; name: string };
}

export interface NotificationWorkspace {
  _id: string;
  name: string;
}

export interface BugNotification {
  _id: string;
  recipient: string;
  workspace: string | NotificationWorkspace;
  bug: string | NotificationBug | null;
  eventId: string | null;
  type:
    | "bug_assigned"
    | "status_changed"
    | "new_comment"
    | "workspace_invitation"
    | "bug_ready_for_qa"
    | "qa_confirmed_fix"
    | "qa_reopened";
  message: string;
  invitation?: {
    _id: string;
    role: "manager" | "qa" | "developer";
    invitationStatus: "pending" | "accepted" | "declined" | "revoked" | "expired" | null;
    invitationExpiresAt: string | null;
  } | null;
  inviter?: { _id: string; name: string; email: string } | string | null;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationsResponse {
  success: boolean;
  count: number;
  data: BugNotification[];
}
