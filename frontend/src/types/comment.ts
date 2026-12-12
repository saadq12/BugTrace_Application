import type { BugUser } from "./bug";

export interface BugComment {
  _id: string;
  bug: string;
  author: string | BugUser;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommentsResponse {
  success: boolean;
  count: number;
  data: BugComment[];
}

export interface CommentResponse {
  success: boolean;
  data: BugComment;
}
