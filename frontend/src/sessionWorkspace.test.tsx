import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders, type AxiosAdapter } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  logoutUser: vi.fn(),
  getMyWorkspaces: vi.fn(),
  createWorkspace: vi.fn(),
  getDashboard: vi.fn(),
  getNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  deleteNotification: vi.fn(),
}));

vi.mock("./services/authService", () => ({
  getCurrentUser: mocks.getCurrentUser,
  logoutUser: mocks.logoutUser,
}));

vi.mock("./services/workspaceService", () => ({
  getMyWorkspaces: mocks.getMyWorkspaces,
  createWorkspace: mocks.createWorkspace,
}));

vi.mock("./services/dashboardService", () => ({
  getDashboard: mocks.getDashboard,
}));
vi.mock("./services/notificationService", () => ({
  getNotifications: mocks.getNotifications,
  markNotificationRead: mocks.markNotificationRead,
  markAllNotificationsRead: mocks.markAllNotificationsRead,
  deleteNotification: mocks.deleteNotification,
}));

import App from "./App";
import AppLayout from "./components/layout/AppLayout";
import DashboardPage from "./pages/DashboardPage";
import WorkspaceSelectionPage from "./pages/WorkspaceSelectionPage";
import { useAuthStore } from "./stores/authStore";
import { useWorkspaceStore } from "./stores/workspaceStore";
import api from "./lib/axios";
import type { Workspace } from "./types/workspace";

const user = {
  id: "user-1",
  name: "BugTrace User",
  email: "user@example.com",
  avatar: "",
  isActive: true,
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
};

const workspace = (
  id: string,
  name: string,
  status: Workspace["status"] = "active",
): Workspace => ({
  _id: id,
  name,
  slug: name.toLowerCase().replaceAll(" ", "-"),
  description: "",
  owner: "owner-1",
  status,
  role: "owner",
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
});

const setAuthState = () =>
  useAuthStore.setState({
    user: null,
    isAuthenticated: false,
    isInitializing: false,
    initializationError: null,
  });

const setWorkspaceState = () => {
  useWorkspaceStore.persist.clearStorage();
  useWorkspaceStore.setState({
    currentWorkspace: null,
    availableWorkspaces: null,
  });
};

const renderWorkspaceSelection = () => {
  useAuthStore.setState({ user, isAuthenticated: true });
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/workspaces"]}>
        <Routes>
          <Route path="/workspaces" element={<WorkspaceSelectionPage />} />
          <Route path="/onboarding" element={<p>Onboarding destination</p>} />
          <Route path="/dashboard" element={<p>Dashboard destination</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  vi.resetAllMocks();
  Object.defineProperty(window, "scrollTo", {
    value: vi.fn(),
    writable: true,
  });
  sessionStorage.clear();
  setAuthState();
  setWorkspaceState();
  mocks.getCurrentUser.mockResolvedValue(user);
  mocks.logoutUser.mockResolvedValue({ message: "Logged out" });
  mocks.getMyWorkspaces.mockResolvedValue({ success: true, data: [] });
  mocks.getNotifications.mockResolvedValue({ success: true, count: 0, data: [] });
});

afterEach(() => {
  cleanup();
});

describe("authenticated workspace initialization", () => {
  it("restores and refreshes a persisted active workspace from the server", async () => {
    const savedWorkspace = workspace("workspace-1", "Old Name");
    const serverWorkspace = workspace("workspace-1", "Fresh Name");
    sessionStorage.setItem("accessToken", "valid-token");
    useWorkspaceStore.getState().setCurrentWorkspace(savedWorkspace);
    mocks.getMyWorkspaces.mockResolvedValue({
      success: true,
      data: [serverWorkspace],
    });

    await useAuthStore.getState().initialize();

    expect(useWorkspaceStore.getState().currentWorkspace).toEqual(
      serverWorkspace,
    );
    expect(useWorkspaceStore.getState().availableWorkspaces).toEqual([
      serverWorkspace,
    ]);
  });

  it.each([
    ["deleted", []],
    ["revoked", []],
    ["archived", [workspace("workspace-1", "Archived", "archived")]],
  ])("clears a persisted %s workspace", async (_reason, available) => {
    sessionStorage.setItem("accessToken", "valid-token");
    useWorkspaceStore
      .getState()
      .setCurrentWorkspace(workspace("workspace-1", "Saved"));
    mocks.getMyWorkspaces.mockResolvedValue({
      success: true,
      data: available,
    });

    await useAuthStore.getState().initialize();

    expect(useWorkspaceStore.getState().currentWorkspace).toBeNull();
  });

  it("preserves the token on a temporary initialization failure and exposes retry state", async () => {
    sessionStorage.setItem("accessToken", "valid-token");
    useWorkspaceStore
      .getState()
      .setCurrentWorkspace(workspace("workspace-1", "Saved"));
    mocks.getCurrentUser.mockRejectedValue(new Error("network unavailable"));

    await useAuthStore.getState().initialize();

    expect(sessionStorage.getItem("accessToken")).toBe("valid-token");
    expect(useWorkspaceStore.getState().currentWorkspace?._id).toBe(
      "workspace-1",
    );
    expect(useAuthStore.getState().isInitializing).toBe(false);
    expect(useAuthStore.getState().initializationError).toContain("retry");
  });

  it("clears invalid-session credentials and workspace state", async () => {
    sessionStorage.setItem("accessToken", "expired-token");
    useWorkspaceStore
      .getState()
      .setCurrentWorkspace(workspace("workspace-1", "Saved"));
    mocks.getCurrentUser.mockRejectedValue(
      Object.assign(new Error("Unauthorized"), {
        isAxiosError: true,
        response: { status: 401 },
      }),
    );

    await useAuthStore.getState().initialize();

    expect(sessionStorage.getItem("accessToken")).toBeNull();
    expect(useWorkspaceStore.getState().currentWorkspace).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it("clears local auth and workspace state even when logout fails", async () => {
    sessionStorage.setItem("accessToken", "valid-token");
    useAuthStore.setState({ user, isAuthenticated: true });
    useWorkspaceStore
      .getState()
      .setCurrentWorkspace(workspace("workspace-1", "Saved"));
    mocks.logoutUser.mockRejectedValue(new Error("network unavailable"));

    await useAuthStore.getState().logout();

    expect(sessionStorage.getItem("accessToken")).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useWorkspaceStore.getState().currentWorkspace).toBeNull();
  });
});

describe("workspace selection", () => {
  it("routes users with zero active workspaces to onboarding", async () => {
    renderWorkspaceSelection();

    expect(
      await screen.findByText("Onboarding destination"),
    ).toBeTruthy();
    expect(mocks.getMyWorkspaces).toHaveBeenCalledTimes(1);
  });

  it("shows one workspace and keeps workspace creation available", async () => {
    const onlyWorkspace = workspace("workspace-1", "One Workspace");
    mocks.getMyWorkspaces.mockResolvedValue({
      success: true,
      data: [onlyWorkspace],
    });

    renderWorkspaceSelection();

    expect(
      await screen.findByRole("heading", { name: "One Workspace" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Create workspace" }),
    ).toBeTruthy();
  });

  it("allows explicit selection among multiple workspaces", async () => {
    const first = workspace("workspace-1", "First Workspace");
    const second = workspace("workspace-2", "Second Workspace");
    useWorkspaceStore.getState().setAvailableWorkspaces([first, second]);
    mocks.getMyWorkspaces.mockResolvedValue({
      success: true,
      data: [first, second],
    });

    renderWorkspaceSelection();

    expect(
      await screen.findByRole("heading", { name: "First Workspace" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Second Workspace/ }));

    expect(
      await screen.findByText("Dashboard destination"),
    ).toBeTruthy();
    expect(useWorkspaceStore.getState().currentWorkspace?._id).toBe(
      "workspace-2",
    );
  });

  it("does not trap users when the server returns only archived workspaces", async () => {
    mocks.getMyWorkspaces.mockResolvedValue({
      success: true,
      data: [workspace("workspace-1", "Archived", "archived")],
    });

    renderWorkspaceSelection();

    expect(
      await screen.findByText("Onboarding destination"),
    ).toBeTruthy();
  });

  it("does not request dashboard data without a selected workspace", async () => {
    useAuthStore.setState({ user, isAuthenticated: true });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={["/dashboard"]}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/workspaces" element={<p>Workspace selection</p>} />
              <Route path="/onboarding" element={<p>Onboarding destination</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Onboarding destination")).toBeTruthy();
    expect(mocks.getDashboard).not.toHaveBeenCalled();
  });
});

it("clears auth and workspace state after an authenticated API request receives 401", async () => {
  const activeWorkspace = workspace("workspace-1", "Workspace");
  sessionStorage.setItem("accessToken", "valid-token");
  mocks.getMyWorkspaces.mockResolvedValue({
    success: true,
    data: [activeWorkspace],
  });
  useWorkspaceStore.getState().setCurrentWorkspace(activeWorkspace);

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/workspaces"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  await waitFor(() =>
    expect(useAuthStore.getState().isAuthenticated).toBe(true),
  );

  const adapter: AxiosAdapter = async (config) => {
    const response = {
      data: {},
      status: 401,
      statusText: "Unauthorized",
      headers: new AxiosHeaders(),
      config,
    };
    throw new AxiosError(
      "Unauthorized",
      "ERR_BAD_REQUEST",
      config,
      undefined,
      response,
    );
  };

  await expect(api.get("/protected", { adapter })).rejects.toBeInstanceOf(
    AxiosError,
  );

  await waitFor(() => {
    expect(sessionStorage.getItem("accessToken")).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useWorkspaceStore.getState().currentWorkspace).toBeNull();
  });
});
