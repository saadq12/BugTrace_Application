import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getMyWorkspaces: vi.fn(),
  getWorkspaceMembers: vi.fn(),
  acceptWorkspaceInvitation: vi.fn(),
  declineWorkspaceInvitation: vi.fn(),
  getProjects: vi.fn(),
  getProject: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  archiveProject: vi.fn(),
  getBugs: vi.fn(),
  getWorkspaceBugs: vi.fn(),
  getBug: vi.fn(),
  createBug: vi.fn(),
  updateBug: vi.fn(),
  deleteBug: vi.fn(),
  assignBug: vi.fn(),
  updateBugStatus: vi.fn(),
  uploadAttachments: vi.fn(),
  getComments: vi.fn(),
  createComment: vi.fn(),
  deleteComment: vi.fn(),
  getNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  deleteNotification: vi.fn(),
  getDashboard: vi.fn(),
}));

vi.mock("./services/workspaceService", () => ({
  getMyWorkspaces: mocks.getMyWorkspaces,
  getWorkspaceMembers: mocks.getWorkspaceMembers,
  acceptWorkspaceInvitation: mocks.acceptWorkspaceInvitation,
  declineWorkspaceInvitation: mocks.declineWorkspaceInvitation,
}));
vi.mock("./services/projectService", () => ({
  getProjects: mocks.getProjects,
  getProject: mocks.getProject,
  createProject: mocks.createProject,
  updateProject: mocks.updateProject,
  archiveProject: mocks.archiveProject,
}));
vi.mock("./services/bugService", () => ({
  getBugs: mocks.getBugs,
  getWorkspaceBugs: mocks.getWorkspaceBugs,
  getBug: mocks.getBug,
  createBug: mocks.createBug,
  updateBug: mocks.updateBug,
  deleteBug: mocks.deleteBug,
  assignBug: mocks.assignBug,
  updateBugStatus: mocks.updateBugStatus,
}));
vi.mock("./services/attachmentService", () => ({
  uploadAttachments: mocks.uploadAttachments,
}));
vi.mock("./services/commentService", () => ({
  getComments: mocks.getComments,
  createComment: mocks.createComment,
  deleteComment: mocks.deleteComment,
}));
vi.mock("./services/notificationService", () => ({
  getNotifications: mocks.getNotifications,
  markNotificationRead: mocks.markNotificationRead,
  markAllNotificationsRead: mocks.markAllNotificationsRead,
  deleteNotification: mocks.deleteNotification,
}));
vi.mock("./services/dashboardService", () => ({
  getDashboard: mocks.getDashboard,
}));

import AppLayout from "./components/layout/AppLayout";
import DashboardPage from "./pages/DashboardPage";
import ProjectBugsPage from "./pages/ProjectBugsPage";
import AllBugsPage from "./pages/AllBugsPage";
import ProjectsPage from "./pages/ProjectsPage";
import BugDetailPage from "./pages/BugDetailPage";
import NotificationsPage from "./pages/NotificationsPage";
import { useAuthStore } from "./stores/authStore";
import { useWorkspaceStore } from "./stores/workspaceStore";
import type { Workspace } from "./types/workspace";
import type { Project } from "./types/project";
import type { Bug } from "./types/bug";
import type { BugNotification } from "./types/notification";

const user = {
  id: "user-1",
  name: "BugTrace User",
  email: "user@example.test",
  avatar: "",
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const workspace = (id = "workspace-1", name = "Test workspace"): Workspace => ({
  _id: id,
  name,
  slug: id,
  description: "",
  owner: user.id,
  status: "active",
  role: "owner",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

it("lets the assigned developer mark an in-progress bug fixed with an optional note", async () => {
  const developerWorkspace = { ...workspace(), role: "developer" as const };
  useWorkspaceStore.setState({
    currentWorkspace: developerWorkspace,
    availableWorkspaces: [developerWorkspace],
  });
  mocks.getBug.mockResolvedValue({
    success: true,
    data: { ...bug, status: "in_progress", assignee: user.id },
  });

  renderRoute("/projects/project-1/bugs/bug-1");

  fireEvent.click(await screen.findByRole("button", { name: "In Progress" }));
  fireEvent.change(await screen.findByLabelText("Fix description (optional)"), {
    target: { value: "Patched the null check." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Mark as Fixed" }));

  await waitFor(() => expect(mocks.updateBugStatus).toHaveBeenCalledWith(
    "workspace-1",
    "project-1",
    "bug-1",
    "fixed",
    "Patched the null check.",
  ));
});

it("requires a QA reopen reason before enabling the reopen action", async () => {
  const qaWorkspace = { ...workspace(), role: "qa" as const };
  useWorkspaceStore.setState({
    currentWorkspace: qaWorkspace,
    availableWorkspaces: [qaWorkspace],
  });
  mocks.getBug.mockResolvedValue({
    success: true,
    data: { ...bug, status: "fixed", assignee: "developer-1" },
  });

  renderRoute("/projects/project-1/bugs/bug-1");

  fireEvent.click(await screen.findByRole("button", { name: "Fixed / Awaiting QA" }));
  const reopen = await screen.findByRole("button", { name: "Reopen Bug" });
  expect(reopen.hasAttribute("disabled")).toBe(true);
  fireEvent.change(screen.getByLabelText("Reopen reason"), {
    target: { value: "The issue still reproduces." },
  });
  fireEvent.click(reopen);

  await waitFor(() => expect(mocks.updateBugStatus).toHaveBeenCalledWith(
    "workspace-1",
    "project-1",
    "bug-1",
    "reopened",
    "The issue still reproduces.",
  ));
});

const project: Project = {
  _id: "project-1",
  name: "Web app",
  description: "Customer-facing application",
  projectUrl: "",
  workspace: "workspace-1",
  createdBy: { _id: user.id, name: user.name, email: user.email },
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const bug: Bug = {
  _id: "bug-1",
  reference: "BUG-ABC123",
  title: "Saving fails",
  description: "The save action returns an error.",
  project: { _id: project._id, name: project.name },
  workspace: { _id: "workspace-1", name: "Test workspace" },
  reporter: { _id: user.id, name: user.name, email: user.email },
  assignee: null,
  expectedResult: "The form is saved.",
  actualResult: "An error is displayed.",
  reproductionSteps: [{ stepNumber: 1, instruction: "Submit the form." }],
  severity: "high",
  priority: "urgent",
  frequency: "always",
  status: "new",
  attachments: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const notification = (isRead = false): BugNotification => ({
  _id: "notification-1",
  recipient: user.id,
  workspace: { _id: "workspace-1", name: "Test workspace" },
  bug: {
    _id: bug._id,
    reference: bug.reference,
    title: bug.title,
    status: bug.status,
    project: { _id: project._id, name: project.name },
  },
  eventId: "event-1",
  type: "new_comment",
  message: "A teammate commented on a bug.",
  isRead,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

const workspaceInvitation: BugNotification = {
  _id: "invitation-notification-1",
  recipient: "qa-user",
  workspace: { _id: "workspace-2", name: "QA workspace" },
  bug: null,
  eventId: null,
  type: "workspace_invitation",
  message: "Owner invited you to QA workspace as qa.",
  invitation: {
    _id: "membership-invited",
    role: "qa",
    invitationStatus: "pending",
    invitationExpiresAt: "2026-02-01T00:00:00.000Z",
  },
  inviter: { _id: "owner-1", name: "Workspace Owner", email: "owner@example.test" },
  isRead: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const renderRoute = (initialEntry: string) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/bugs" element={<AllBugsPage />} />
          <Route path="/projects/:projectId" element={<p>Project detail route</p>} />
          <Route path="/projects/:projectId/bugs" element={<ProjectBugsPage />} />
          <Route path="/projects/:projectId/bugs/new" element={<ProjectBugsPage />} />
          <Route path="/projects/:projectId/bugs/:bugId" element={<BugDetailPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/workspaces" element={<p>Workspace selection route</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  vi.resetAllMocks();
  useAuthStore.setState({ user, isAuthenticated: true, isInitializing: false, initializationError: null });
  useWorkspaceStore.persist.clearStorage();
  useWorkspaceStore.setState({ currentWorkspace: workspace(), availableWorkspaces: [workspace()] });
  mocks.getMyWorkspaces.mockResolvedValue({ success: true, count: 1, data: [workspace()] });
  mocks.acceptWorkspaceInvitation.mockResolvedValue(undefined);
  mocks.declineWorkspaceInvitation.mockResolvedValue(undefined);
  mocks.getWorkspaceMembers.mockResolvedValue({
    success: true,
    count: 2,
    data: [
      { membershipId: "membership-owner", id: user.id, name: user.name, email: user.email, avatar: "", role: "owner", status: "active", joinedAt: "2026-01-01" },
      { membershipId: "membership-dev", id: "developer-1", name: "Dev One", email: "dev@example.test", avatar: "", role: "developer", status: "active", joinedAt: "2026-01-01" },
    ],
  });
  mocks.getProjects.mockResolvedValue({ success: true, count: 1, data: [] });
  mocks.getProject.mockResolvedValue({ success: true, data: project });
  mocks.createProject.mockResolvedValue({ success: true, data: project });
  mocks.getBugs.mockResolvedValue({
    success: true,
    count: 0,
    pagination: { totalBugs: 0, currentPage: 1, limit: 10, totalPages: 0, hasNextPage: false, hasPrevPage: false },
    data: [],
  });
  mocks.getWorkspaceBugs.mockResolvedValue({
    success: true,
    count: 0,
    pagination: { totalBugs: 0, currentPage: 1, limit: 10, totalPages: 0, hasNextPage: false, hasPrevPage: false },
    data: [],
  });
  mocks.getBug.mockResolvedValue({ success: true, data: bug });
  mocks.createBug.mockResolvedValue({ success: true, data: bug });
  mocks.updateBug.mockResolvedValue({ success: true, data: bug });
  mocks.assignBug.mockResolvedValue({ success: true, data: bug });
  mocks.updateBugStatus.mockResolvedValue({ success: true, data: { ...bug, status: "in_progress" } });
  mocks.uploadAttachments.mockResolvedValue([]);
  mocks.getComments.mockResolvedValue({ success: true, count: 0, data: [] });
  mocks.createComment.mockResolvedValue({ success: true, data: { _id: "comment-1" } });
  mocks.getNotifications.mockResolvedValue({ success: true, count: 0, data: [] });
  mocks.markNotificationRead.mockResolvedValue({ success: true });
  mocks.markAllNotificationsRead.mockResolvedValue({ success: true });
  mocks.deleteNotification.mockResolvedValue({ success: true });
  mocks.getDashboard.mockResolvedValue({
    success: true,
    data: {
      totalBugs: 3,
      bugsByStatus: [{ _id: "new", count: 2 }],
      bugsBySeverity: [{ _id: "high", count: 1 }],
      openBugs: 2,
      resolvedBugs: 1,
      bugsByAssignee: [{ developerId: "developer-1", developerName: "Dev One", totalAssigned: 2 }],
    },
  });
});

afterEach(() => cleanup());

describe("P3 project and bug workflows", () => {
  it("shows workspace bugs with their project and keeps bug links project-scoped", async () => {
    mocks.getWorkspaceBugs.mockResolvedValue({
      success: true,
      count: 1,
      pagination: { totalBugs: 1, currentPage: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPrevPage: false },
      data: [{ ...bug, project: { _id: project._id, name: project.name } }],
    });

    renderRoute("/bugs");

    const bugLink = await screen.findByRole("link", { name: /BUG-ABC123 · Web app/ });
    expect(bugLink.getAttribute("href")).toBe("/projects/project-1/bugs/bug-1");
    expect(mocks.getWorkspaceBugs).toHaveBeenCalledWith(
      "workspace-1",
      expect.objectContaining({ page: 1, limit: 10 }),
    );
  });

  it("lists projects and invalidates the list after creating one", async () => {
    renderRoute("/projects");
    fireEvent.click(await screen.findByRole("button", { name: /New project/ }));
    fireEvent.change(screen.getByLabelText("Project name"), { target: { value: "Payments" } });
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));

    await waitFor(() => expect(mocks.createProject).toHaveBeenCalledWith(
      "workspace-1",
      { name: "Payments", description: "", projectUrl: "" },
    ));
    await waitFor(() => expect(mocks.getProjects).toHaveBeenCalledTimes(2));
  });

  it("creates a bug with the backend's required fields and attachment reference shape", async () => {
    renderRoute("/projects/project-1/bugs");
    fireEvent.click(await screen.findByRole("link", { name: /Report a bug/ }));
    fireEvent.change(await screen.findByLabelText("Title"), { target: { value: "Login is blocked" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Users cannot sign in." } });
    fireEvent.change(screen.getByLabelText("Expected result"), { target: { value: "Sign in succeeds." } });
    fireEvent.change(screen.getByLabelText("Actual result"), { target: { value: "The request fails." } });
    fireEvent.change(screen.getByLabelText(/Reproduction steps/), { target: { value: "Open login\nSubmit valid credentials" } });
    fireEvent.click(screen.getByRole("button", { name: "Create bug" }));

    await waitFor(() => expect(mocks.createBug).toHaveBeenCalledWith(
      "workspace-1",
      "project-1",
      expect.objectContaining({
        title: "Login is blocked",
        reproductionSteps: [
          { stepNumber: 1, instruction: "Open login" },
          { stepNumber: 2, instruction: "Submit valid credentials" },
        ],
        attachments: [],
      }),
    ));
  });

  it("shows a clear attachment upload failure and does not create a bug", async () => {
    mocks.uploadAttachments.mockRejectedValue(new Error("network failed"));
    renderRoute("/projects/project-1/bugs/new");
    fireEvent.change(await screen.findByLabelText("Title"), { target: { value: "Upload issue" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Description" } });
    fireEvent.change(screen.getByLabelText("Expected result"), { target: { value: "Expected" } });
    fireEvent.change(screen.getByLabelText("Actual result"), { target: { value: "Actual" } });
    const file = new File(["image bytes"], "screen.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Attachments"), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Create bug" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Unable to upload attachments.");
    expect(mocks.createBug).not.toHaveBeenCalled();
  });
});

describe("P3 collaboration and dashboard workflows", () => {
  it("updates bug status and assignment, renders details, and creates a comment", async () => {
    renderRoute("/projects/project-1/bugs/bug-1");
    expect(await screen.findByRole("heading", { name: "Saving fails" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "New" }));
    fireEvent.click(screen.getByRole("button", { name: "Send to review" }));
    await waitFor(() => expect(mocks.updateBugStatus).toHaveBeenCalledWith(
      "workspace-1",
      "project-1",
      "bug-1",
      "under_review",
      undefined,
    ));

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "developer-1" } });
    await waitFor(() => expect(mocks.assignBug).toHaveBeenCalledWith(
      "workspace-1",
      "project-1",
      "bug-1",
      "developer-1",
    ));

    fireEvent.change(screen.getByLabelText("Add a comment"), { target: { value: "I can reproduce this." } });
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(mocks.createComment).toHaveBeenCalledWith(
      "workspace-1",
      "project-1",
      "bug-1",
      "I can reproduce this.",
    ));
  });

  it("renders real dashboard totals and status navigation", async () => {
    renderRoute("/dashboard");
    expect(await screen.findByText("3", { selector: "p" })).toBeTruthy();
    expect(screen.getByText("Dev One")).toBeTruthy();
    expect(screen.getByRole("link", { name: /New 2/ }).getAttribute("href")).toBe("/projects?status=new");
  });

  it("marks a notification read and refreshes the unread state", async () => {
    mocks.getNotifications
      .mockResolvedValueOnce({ success: true, count: 1, data: [notification()] })
      .mockResolvedValue({ success: true, count: 1, data: [notification(true)] });
    renderRoute("/notifications");

    expect(await screen.findByText((_text, element) => element?.textContent?.trim() === "1 unread")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));
    await waitFor(() => expect(mocks.markNotificationRead.mock.calls[0]?.[0]).toBe("notification-1"));
    expect(await screen.findByText((_text, element) => element?.textContent?.trim() === "0 unread")).toBeTruthy();
  });

  it("shows invitation details and accepts without selecting an inaccessible workspace", async () => {
    mocks.getNotifications
      .mockResolvedValueOnce({ success: true, count: 1, data: [workspaceInvitation] })
      .mockResolvedValue({ success: true, count: 0, data: [] });
    renderRoute("/notifications");

    expect(await screen.findByText("Invited by Workspace Owner · Role: qa · Status: pending")).toBeTruthy();
    expect(screen.getAllByText(/QA workspace/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));

    await waitFor(() => expect(mocks.acceptWorkspaceInvitation.mock.calls[0]?.[0]).toBe("workspace-2"));
    expect(await screen.findByText(/You're all caught up/)).toBeTruthy();
    expect(useWorkspaceStore.getState().currentWorkspace?._id).toBe("workspace-1");
  });

  it("declines an invitation and refreshes the notification list", async () => {
    mocks.getNotifications
      .mockResolvedValueOnce({ success: true, count: 1, data: [workspaceInvitation] })
      .mockResolvedValue({ success: true, count: 0, data: [] });
    renderRoute("/notifications");

    fireEvent.click(await screen.findByRole("button", { name: "Decline" }));

    await waitFor(() => expect(mocks.declineWorkspaceInvitation.mock.calls[0]?.[0]).toBe("workspace-2"));
    expect(await screen.findByText(/You're all caught up/)).toBeTruthy();
  });
});

it("clears stale selected workspace data when server membership no longer includes it", async () => {
  const oldWorkspace = workspace("workspace-old", "Old workspace");
  const availableWorkspace = workspace("workspace-new", "Current workspace");
  useWorkspaceStore.getState().setCurrentWorkspace(oldWorkspace);
  mocks.getMyWorkspaces.mockResolvedValue({
    success: true,
    count: 1,
    data: [availableWorkspace],
  });

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<p>Old workspace dashboard content</p>} />
            <Route path="/workspaces" element={<p>Workspace selection route</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect(await screen.findByText("Workspace selection route")).toBeTruthy();
  expect(screen.queryByText("Old workspace dashboard content")).toBeNull();
  expect(useWorkspaceStore.getState().currentWorkspace).toBeNull();
});

it("shows selected-project navigation on project routes", async () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/projects/project-1/bugs"]}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/projects/:projectId/bugs" element={<p>Project bugs content</p>} />
            <Route path="/projects" element={<p>All projects content</p>} />
            <Route path="/bugs" element={<p>All bugs content</p>} />
            <Route path="/notifications" element={<p>Notifications content</p>} />
            <Route path="/workspace-settings" element={<p>Settings content</p>} />
            <Route path="/workspaces" element={<p>Workspace selection</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect((await screen.findAllByText("Web app")).length).toBeGreaterThan(0);
  expect(screen.getAllByRole("link", { name: "Project Overview" })[0].getAttribute("href"))
    .toBe("/projects/project-1");
  expect(screen.getAllByRole("link", { name: "Project Bugs" })[0].getAttribute("href"))
    .toBe("/projects/project-1/bugs");
  expect(screen.getAllByRole("link", { name: "All Projects" }).length).toBeGreaterThan(0);
  expect(screen.getAllByRole("link", { name: "All Bugs" }).length).toBeGreaterThan(0);
  expect(screen.getAllByRole("link", { name: "Settings" }).length).toBeGreaterThan(0);
});

it("keeps the mobile navigation keyboard-accessible and closes it with Escape", async () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<p>Dashboard content</p>} />
            <Route path="/workspaces" element={<p>Workspace selection</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  fireEvent.click(await screen.findByRole("button", { name: "Open navigation" }));
  const dialog = await screen.findByRole("dialog", { name: "Mobile navigation" });
  expect(document.activeElement).toBe(screen.getByLabelText("Switch workspace"));

  fireEvent.keyDown(dialog, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Mobile navigation" })).toBeNull());
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open navigation" }));
});
