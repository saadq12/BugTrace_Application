import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  Bell,
  Bug,
  ChevronDown,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  X,
  CheckCircle2,
  Check,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useMatch, useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "motion/react";
import axios from "axios";

import { getMyWorkspaces } from "../../services/workspaceService";
import { getProject } from "../../services/projectService";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  deleteNotification,
} from "../../services/notificationService";
import { useAuthStore } from "../../stores/authStore";
import { useWorkspaceStore } from "../../stores/workspaceStore";
import { getApiErrorMessage } from "../../lib/apiErrors";
import ThemeToggle from "../layout/ThemeToggle";
import BugLoader from "../common/BugLoader";

const workspaceNavigation = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/projects", label: "All Projects", icon: FolderKanban, end: true },
];

const bugManagementNavigation = [
  { to: "/bugs", label: "All Bugs", icon: Bug, end: true },
];

const otherNavigation = [
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/workspace-settings", label: "Settings", icon: Settings },
];

const panelClass =
  "rounded-3xl border border-[#DCDAD4] bg-white/85 shadow-[0_8px_30px_rgb(0,0,0,0.04)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)]";

const dropdownClass =
  "absolute right-0 mt-2 origin-top-right rounded-2xl border border-[#DCDAD4] bg-white/95 shadow-xl backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/95";

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const projectMatch = useMatch({ path: "/projects/:projectId", end: false });
  const queryClient = useQueryClient();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [workspaceDropdownOpen, setWorkspaceDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuRef = useRef<HTMLElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const workspaceDropdownRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace);
  const setCurrentWorkspace = useWorkspaceStore((state) => state.setCurrentWorkspace);
  const setAvailableWorkspaces = useWorkspaceStore((state) => state.setAvailableWorkspaces);
  const clearCurrentWorkspace = useWorkspaceStore((state) => state.clearCurrentWorkspace);
  const projectId = projectMatch?.params.projectId;

  const workspacesQuery = useQuery({
    queryKey: ["workspaces", user?.id],
    queryFn: getMyWorkspaces,
    enabled: Boolean(user?.id),
  });
  const notificationQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: getNotifications,
    enabled: Boolean(user?.id),
  });

  const workspaces = useMemo(
    () => workspacesQuery.data?.data.filter((workspace) => workspace.status === "active"),
    [workspacesQuery.data],
  );
  const verifiedWorkspace = workspaces?.find((workspace) => workspace._id === currentWorkspace?._id);
  const selectedProjectQuery = useQuery({
    queryKey: ["project", verifiedWorkspace?._id, projectId],
    queryFn: () => getProject(verifiedWorkspace!._id, projectId!),
    enabled: Boolean(verifiedWorkspace?._id && projectId),
  });
  const selectedProject = selectedProjectQuery.data?.data;
  const requiresWorkspace =
    location.pathname === "/dashboard" ||
    location.pathname === "/projects" ||
    location.pathname.startsWith("/projects/") ||
    location.pathname === "/bugs" ||
    location.pathname === "/workspace-settings";

  const notifications = notificationQuery.data?.data ?? [];
  const unreadCount = notifications.filter((item) => !item.isRead).length;

  // Notifications mutations
  const markReadMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const deleteNotificationMutation = useMutation({
    mutationFn: deleteNotification,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  useEffect(() => {
    if (!workspaces) return;

    setAvailableWorkspaces(workspaces);
    if (verifiedWorkspace) {
      if (currentWorkspace !== verifiedWorkspace) {
        setCurrentWorkspace(verifiedWorkspace);
      }
    } else if (currentWorkspace) {
      clearCurrentWorkspace();
    }

    if (requiresWorkspace && !verifiedWorkspace) {
      navigate(workspaces.length > 0 ? "/workspaces" : "/onboarding", {
        replace: true,
      });
    }
  }, [
    clearCurrentWorkspace,
    currentWorkspace,
    navigate,
    requiresWorkspace,
    setAvailableWorkspaces,
    setCurrentWorkspace,
    verifiedWorkspace,
    workspaces,
  ]);

  useEffect(() => {
    if (
      projectId &&
      axios.isAxiosError(selectedProjectQuery.error) &&
      [403, 404].includes(selectedProjectQuery.error.response?.status ?? 0)
    ) {
      navigate("/projects", { replace: true });
    }
  }, [navigate, projectId, selectedProjectQuery.error]);

  const handleWorkspaceChange = (workspaceId: string) => {
    const nextWorkspace = workspaces?.find((workspace) => workspace._id === workspaceId);
    if (!nextWorkspace || nextWorkspace._id === currentWorkspace?._id) return;

    const previousWorkspaceId = currentWorkspace?._id;
    setCurrentWorkspace(nextWorkspace);
    if (previousWorkspaceId) {
      queryClient.removeQueries({
        predicate: (query) => query.queryKey.includes(previousWorkspaceId),
      });
    }
    setMobileMenuOpen(false);
    setWorkspaceDropdownOpen(false);
    navigate("/dashboard", { replace: true });
  };

  const handleLogout = async () => {
    await logout();
    queryClient.clear();
    navigate("/login", { replace: true });
  };

  const workspaceQueryError = workspacesQuery.isError
    ? getApiErrorMessage(workspacesQuery.error, "Unable to verify workspace access.")
    : "";

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    mobileMenuRef.current
      ?.querySelector<HTMLElement>("#mobile-workspace-switcher")
      ?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
      if (workspaceDropdownRef.current && !workspaceDropdownRef.current.contains(target)) {
        setWorkspaceDropdownOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleMobileMenuKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      setMobileMenuOpen(false);
      menuButtonRef.current?.focus();
      return;
    }
    if (event.key !== "Tab" || !mobileMenuRef.current) return;

    const focusable = mobileMenuRef.current.querySelectorAll<HTMLElement>(
      "a[href], button:not([disabled]), select:not([disabled])",
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  if (requiresWorkspace && workspacesQuery.isLoading) {
    return (
      <BugLoader
        variant="fullscreen"
        label="Verifying workspace access..."
      />
    );
  }

  if (requiresWorkspace && workspacesQuery.isError) {
    return (
      <main className="flex h-screen items-center justify-center bg-[#F4F3EF] p-6 text-[#171717] dark:bg-[#0C0D0F] dark:text-[#F1F0EC]">
        <section className={`max-w-md p-6 ${panelClass}`}>
          <h1 className="text-lg font-semibold">Workspace verification failed</h1>
          <p className="mt-2 text-sm text-[#686762] dark:text-[#A1A1A5]" role="alert">
            {workspaceQueryError}
          </p>
          <button
            type="button"
            className="mt-5 rounded-xl bg-[#171717] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#2E2E32] dark:bg-[#F1F0EC] dark:text-[#0C0D0F] dark:hover:bg-white"
            onClick={() => void workspacesQuery.refetch()}
          >
            Retry
          </button>
        </section>
      </main>
    );
  }

  const renderNavItem = (
    item: { to: string; label: string; icon: typeof Bug; end?: boolean },
    isMobile: boolean,
  ) => {
    const { to, label, icon: Icon } = item;
    return (
      <NavLink
        key={label}
        to={to}
        end={item.end}
        onClick={() => setMobileMenuOpen(false)}
        className={({ isActive }) =>
          `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
            isActive
              ? "font-semibold text-[#171717] dark:text-[#F1F0EC]"
              : "text-[#686762] hover:text-[#171717] dark:text-[#A1A1A5] dark:hover:text-[#F1F0EC]"
          }`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <motion.span
                layoutId={isMobile ? `active-nav-mobile-${label}` : `active-nav-${label}`}
                className="absolute inset-0 z-0 rounded-xl bg-[#ECEAE3] dark:bg-white/10"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
              />
            )}
            <span className="relative z-10 flex w-full items-center gap-3">
              <Icon
                aria-hidden="true"
                size={18}
                className={
                  isActive
                    ? "text-[#171717] dark:text-[#F1F0EC]"
                    : "text-[#686762] group-hover:text-[#171717] dark:text-[#A1A1A5] dark:group-hover:text-[#F1F0EC]"
                }
              />
              {label}
              {label === "Notifications" && unreadCount > 0 && (
                <span className="ml-auto rounded-full bg-[#171717] px-2 py-0.5 text-[10px] font-bold text-white dark:bg-[#F1F0EC] dark:text-[#0C0D0F]">
                  {unreadCount}
                </span>
              )}
            </span>
          </>
        )}
      </NavLink>
    );
  };

  const renderNav = (isMobile = false) => (
    <nav aria-label="Main navigation" className="space-y-4">
      <div>
        <p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-[#A1A1A5] dark:text-[#68686D]">
          Workspace
        </p>
        <div className="space-y-1">
          {workspaceNavigation.map((item) => renderNavItem(item, isMobile))}
        </div>
      </div>

      {selectedProject && (
        <div>
          <p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-[#A1A1A5] dark:text-[#68686D]">
            Selected Project
          </p>
          <p className="mb-1 truncate px-3 text-xs font-semibold text-[#171717] dark:text-[#F1F0EC]" title={selectedProject.name}>
            {selectedProject.name}
          </p>
          <div className="space-y-1">
            {renderNavItem({
              to: `/projects/${encodeURIComponent(selectedProject._id)}`,
              label: "Project Overview",
              icon: FolderKanban,
              end: true,
            }, isMobile)}
            {renderNavItem({
              to: `/projects/${encodeURIComponent(selectedProject._id)}/bugs`,
              label: "Project Bugs",
              icon: Bug,
            }, isMobile)}
          </div>
        </div>
      )}

      <div>
        <p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-[#A1A1A5] dark:text-[#68686D]">
          Bug Management
        </p>
        <div className="space-y-1">
          {bugManagementNavigation.map((item) => renderNavItem(item, isMobile))}
        </div>
      </div>

      <div>
        <p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-[#A1A1A5] dark:text-[#68686D]">
          Other
        </p>
        <div className="space-y-1">
          {otherNavigation.map((item) => renderNavItem(item, isMobile))}
        </div>
      </div>
    </nav>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F4F3EF] p-3 text-[#171717] transition-colors duration-300 dark:bg-[#0C0D0F] dark:text-[#F1F0EC] sm:p-5">
      {/* Desktop Sidebar - Floating */}
      <motion.aside
        initial={{ x: -20, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className={`z-20 hidden h-full w-64 shrink-0 flex-col overflow-hidden lg:flex ${panelClass}`}
      >
        <div className="flex h-16 items-center px-5">
          <Link
            to="/dashboard"
            className="flex items-center gap-2.5 font-bold tracking-tight text-[#171717] dark:text-[#F1F0EC]"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#171717] text-white dark:bg-[#F1F0EC] dark:text-[#0C0D0F]">
              <Bug size={18} />
            </div>
            BugTrace
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-2">
          <AnimatePresence mode="popLayout">
            {currentWorkspace && (
              <motion.div
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: "auto", marginBottom: 16 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                className="overflow-hidden"
              >
                <div className="rounded-2xl border border-[#DCDAD4] bg-[#ECEAE3]/50 p-3.5 transition-colors hover:bg-[#ECEAE3] dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10">
                  <p className="truncate text-sm font-semibold">{currentWorkspace.name}</p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <p className="text-[11px] font-medium capitalize text-[#686762] dark:text-[#A1A1A5]">
                      {currentWorkspace.role}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {renderNav(false)}
        </div>

        <div className="border-t border-[#DCDAD4] p-4 dark:border-white/10">
          <Link
            to="/workspaces"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#686762] transition-all hover:bg-[#ECEAE3] hover:pl-4 hover:text-[#171717] dark:text-[#A1A1A5] dark:hover:bg-white/5 dark:hover:text-[#F1F0EC]"
          >
            <Settings size={18} /> Manage workspaces
          </Link>
        </div>
      </motion.aside>

      {/* Right Side Content Wrapper */}
      <div className="flex flex-1 flex-col overflow-hidden pl-0 lg:pl-5">
        {/* Floating Header */}
        <motion.header
          initial={{ x: 20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.4, ease: "easeOut", delay: 0.1 }}
          className={`z-10 mb-4 flex h-16 shrink-0 items-center justify-between gap-3 self-end rounded-full px-2 py-2 sm:px-3 ${panelClass}`}
        >
          {/* Left: Mobile Menu & Branding */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              ref={menuButtonRef}
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#686762] transition-colors hover:bg-[#ECEAE3] hover:text-[#171717] dark:text-[#A1A1A5] dark:hover:bg-white/10 dark:hover:text-[#F1F0EC]"
              aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <Link to="/dashboard" className="flex items-center gap-2 font-bold tracking-tight">
              <Bug size={18} />
              BugTrace
            </Link>
          </div>

          {/* Right: Grouped Controls */}
          <div className="flex min-w-0 items-center gap-1 sm:gap-2">
            {/* 1. Workspace Switcher */}
            <div className="relative hidden sm:block" ref={workspaceDropdownRef}>
              <button
                type="button"
                onClick={() => setWorkspaceDropdownOpen(!workspaceDropdownOpen)}
                className="flex items-center gap-2 rounded-full border border-[#DCDAD4] bg-[#F4F3EF]/50 px-3 py-1.5 text-sm font-semibold text-[#171717] transition-colors hover:bg-[#ECEAE3] dark:border-white/10 dark:bg-[#1E2025]/50 dark:text-[#F1F0EC] dark:hover:bg-white/5"
                aria-expanded={workspaceDropdownOpen}
                aria-haspopup="true"
              >
                <LayoutDashboard size={14} className="text-[#686762] dark:text-[#A1A1A5]" />
                <span className="max-w-[120px] truncate sm:max-w-[160px]">
                  {verifiedWorkspace?.name ?? "Select workspace"}
                </span>
                <ChevronDown
                  size={14}
                  className={`text-[#686762] transition-transform duration-200 dark:text-[#A1A1A5] ${workspaceDropdownOpen ? "rotate-180" : ""}`}
                />
              </button>

              <AnimatePresence>
                {workspaceDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className={`w-56 p-1.5 ${dropdownClass}`}
                  >
                    <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#686762] dark:text-[#A1A1A5]">
                      Switch Workspace
                    </p>
                    {workspaces?.length === 0 ? (
                      <p className="px-3 py-2 text-xs text-[#686762] dark:text-[#A1A1A5]">No workspaces found</p>
                    ) : (
                      workspaces?.map((workspace) => (
                        <button
                          key={workspace._id}
                          type="button"
                          onClick={() => handleWorkspaceChange(workspace._id)}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                            workspace._id === verifiedWorkspace?._id
                              ? "bg-[#ECEAE3] font-semibold text-[#171717] dark:bg-white/10 dark:text-[#F1F0EC]"
                              : "text-[#686762] hover:bg-[#F4F3EF] hover:text-[#171717] dark:text-[#A1A1A5] dark:hover:bg-white/5 dark:hover:text-[#F1F0EC]"
                          }`}
                        >
                          <span className="truncate">{workspace.name}</span>
                          {workspace._id === verifiedWorkspace?._id && (
                            <CheckCircle2 size={14} className="shrink-0 text-[#171717] dark:text-[#F1F0EC]" />
                          )}
                        </button>
                      ))
                    )}
                    <div className="my-1.5 border-t border-[#DCDAD4] dark:border-white/10"></div>
                    <Link
                      to="/workspaces"
                      onClick={() => setWorkspaceDropdownOpen(false)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#686762] transition-colors hover:bg-[#ECEAE3] hover:text-[#171717] dark:text-[#A1A1A5] dark:hover:bg-white/5 dark:hover:text-[#F1F0EC]"
                    >
                      <Settings size={14} /> Manage workspaces
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Divider */}
            <div className="mx-1 hidden h-6 w-px bg-[#DCDAD4] dark:bg-white/10 sm:block" />

            {/* 2. Notifications Bell */}
            <div className="relative" ref={notificationsRef}>
              <button
                type="button"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="relative flex h-9 w-9 items-center justify-center rounded-full text-[#686762] transition-colors hover:bg-[#ECEAE3] hover:text-[#171717] dark:text-[#A1A1A5] dark:hover:bg-white/10 dark:hover:text-[#F1F0EC]"
                aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
                aria-expanded={notificationsOpen}
                aria-haspopup="true"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notificationsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className={`w-80 ${dropdownClass}`}
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-[#DCDAD4] p-3 dark:border-white/10">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#171717] dark:text-[#F1F0EC]">Notifications</h3>
                        {unreadCount > 0 && (
                          <span className="rounded-full bg-[#171717] px-2 py-0.5 text-[10px] font-bold text-white dark:bg-[#F1F0EC] dark:text-[#0C0D0F]">
                            {unreadCount}
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllReadMutation.mutate()}
                          disabled={markAllReadMutation.isPending}
                          aria-busy={markAllReadMutation.isPending}
                          className="flex items-center gap-1 text-xs font-semibold text-[#171717] hover:underline disabled:opacity-50 dark:text-[#F1F0EC]"
                        >
                          {markAllReadMutation.isPending ? <BugLoader variant="button" /> : <Check size={12} />}
                          Mark all read
                        </button>
                      )}
                    </div>

                    {/* List */}
                    <div className="max-h-[320px] overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center">
                          <Bell size={24} className="mx-auto text-[#A1A1A5] dark:text-[#68686D]" />
                          <p className="mt-2 text-sm text-[#686762] dark:text-[#A1A1A5]">You're all caught up</p>
                        </div>
                      ) : (
                        notifications.slice(0, 5).map((notification) => (
                          <div
                            key={notification._id}
                            className={`group flex flex-col gap-2 border-b border-[#DCDAD4] p-3 transition-colors last:border-0 hover:bg-[#F4F3EF]/50 dark:border-white/10 dark:hover:bg-white/5 ${
                              notification.isRead ? "" : "bg-[#F4F3EF]/30 dark:bg-white/[0.02]"
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              {!notification.isRead && (
                                <span className="mt-1 flex h-2 w-2 shrink-0 rounded-full bg-[#171717] dark:bg-[#F1F0EC]" />
                              )}
                              <p className={`flex-1 text-sm leading-snug ${notification.isRead ? "text-[#686762] dark:text-[#A1A1A5]" : "font-medium text-[#171717] dark:text-[#F1F0EC]"}`}>
                                {notification.message}
                              </p>
                            </div>
                            <div className="flex items-center justify-between gap-2 pl-4">
                              <span className="text-[10px] font-medium text-[#A1A1A5] dark:text-[#68686D]">
                                {new Date(notification.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                              </span>
                              {notification.type === "workspace_invitation" ? (
                                <Link
                                  to="/notifications"
                                  onClick={() => setNotificationsOpen(false)}
                                  className="rounded-md px-1.5 py-1 text-[10px] font-semibold text-[#171717] hover:bg-[#ECEAE3] dark:text-[#F1F0EC] dark:hover:bg-white/10"
                                >
                                  Review invitation
                                </Link>
                              ) : (
                                <div className="flex gap-1">
                                  {!notification.isRead && (
                                    <button
                                      type="button"
                                      onClick={() => markReadMutation.mutate(notification._id)}
                                      disabled={markReadMutation.isPending}
                                      aria-busy={markReadMutation.isPending && markReadMutation.variables === notification._id}
                                      className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-semibold text-[#171717] transition-colors hover:bg-[#ECEAE3] dark:text-[#F1F0EC] dark:hover:bg-white/10"
                                    >
                                      {markReadMutation.isPending && markReadMutation.variables === notification._id ? (
                                        <BugLoader variant="button" />
                                      ) : (
                                        <Check size={10} />
                                      )}
                                      Read
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => deleteNotificationMutation.mutate(notification._id)}
                                    disabled={deleteNotificationMutation.isPending}
                                    aria-busy={deleteNotificationMutation.isPending && deleteNotificationMutation.variables === notification._id}
                                    className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                                  >
                                    {deleteNotificationMutation.isPending && deleteNotificationMutation.variables === notification._id ? (
                                      <BugLoader variant="button" />
                                    ) : (
                                      <Trash2 size={10} />
                                    )}
                                    Clear
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Footer */}
                    <Link
                      to="/notifications"
                      onClick={() => setNotificationsOpen(false)}
                      className="flex items-center justify-center gap-1.5 border-t border-[#DCDAD4] p-3 text-xs font-semibold text-[#171717] transition-colors hover:bg-[#F4F3EF] dark:border-white/10 dark:text-[#F1F0EC] dark:hover:bg-white/5"
                    >
                      View all notifications <ExternalLink size={12} />
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Divider */}
            <div className="mx-1 hidden h-6 w-px bg-[#DCDAD4] dark:bg-white/10 sm:block" />

            {/* 3. Theme Toggle */}
            <ThemeToggle />

            {/* Divider */}
            <div className="mx-1 hidden h-6 w-px bg-[#DCDAD4] dark:bg-white/10 sm:block" />

            {/* 4. Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex cursor-pointer items-center gap-2 rounded-full p-0.5 pr-2 transition-all hover:bg-[#ECEAE3] dark:hover:bg-white/5 sm:pr-3"
                aria-expanded={profileOpen}
                aria-haspopup="true"
              >
                {user?.avatar ? (
                  <img
                    src={user.avatar}
                    alt=""
                    className="h-8 w-8 rounded-full object-cover ring-2 ring-transparent transition-all hover:ring-[#DCDAD4] dark:hover:ring-white/20"
                  />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#171717] text-xs font-semibold text-white dark:bg-[#F1F0EC] dark:text-[#0C0D0F]">
                    {user?.name.slice(0, 1).toUpperCase() ?? "U"}
                  </span>
                )}
                <span className="hidden max-w-24 truncate text-sm font-semibold sm:block">{user?.name}</span>
                <ChevronDown
                  size={14}
                  className={`hidden text-[#686762] transition-transform duration-200 dark:text-[#A1A1A5] sm:block ${profileOpen ? "rotate-180" : ""}`}
                />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className={`w-64 p-2 ${dropdownClass}`}
                  >
                    <div className="px-3 py-2">
                      <p className="truncate text-sm font-bold">{user?.name}</p>
                      <p className="mt-0.5 truncate text-xs text-[#686762] dark:text-[#A1A1A5]">{user?.email}</p>
                      {currentWorkspace && (
                        <p className="mt-2 inline-flex items-center rounded-md bg-[#ECEAE3] px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#171717] dark:bg-white/10 dark:text-[#F1F0EC]">
                          {currentWorkspace.role}
                        </p>
                      )}
                    </div>
                    <div className="my-2 border-t border-[#DCDAD4] dark:border-white/10"></div>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                    >
                      <LogOut size={16} /> Sign out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.header>

        {/* Main Content Panel */}
        <main className="flex-1 overflow-hidden">
          <div className={`h-full overflow-y-auto p-4 sm:p-6 lg:p-8 ${panelClass}`}>
            {requiresWorkspace && !verifiedWorkspace ? (
              <BugLoader
                variant="inline"
                label="Opening workspace selection..."
                className="py-16"
              />
            ) : (
              <Outlet />
            )}
          </div>
        </main>
      </div>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <motion.aside
              ref={mobileMenuRef}
              id="mobile-navigation"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="flex h-full w-[min(20rem,85vw)] flex-col overflow-hidden rounded-r-3xl border-r border-[#DCDAD4] bg-white/95 p-4 shadow-2xl backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/95"
              onKeyDown={handleMobileMenuKeyDown}
            >
              <div className="mb-4 flex items-center justify-between px-3">
                <Link
                  to="/dashboard"
                  className="flex items-center gap-2 font-bold tracking-tight"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Bug size={20} />
                  BugTrace
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#686762] transition-colors hover:bg-[#ECEAE3] dark:text-[#A1A1A5] dark:hover:bg-white/10"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="relative mb-5">
                <label
                  className="mb-1 block px-1 text-[10px] font-bold uppercase tracking-wider text-[#686762] dark:text-[#A1A1A5]"
                  htmlFor="mobile-workspace-switcher"
                >
                  Switch workspace
                </label>
                <select
                  id="mobile-workspace-switcher"
                  className="w-full cursor-pointer appearance-none rounded-xl border border-[#DCDAD4] bg-[#F4F3EF]/50 py-2 pl-3 pr-9 text-sm font-medium text-[#171717] outline-none transition-colors hover:bg-[#ECEAE3] focus:border-[#686762] dark:border-white/10 dark:bg-[#1E2025]/50 dark:text-[#F1F0EC] dark:hover:bg-white/5"
                  value={verifiedWorkspace?._id ?? ""}
                  onChange={(event) => handleWorkspaceChange(event.target.value)}
                  disabled={!workspaces || workspaces.length === 0}
                >
                  {!verifiedWorkspace && <option value="" disabled hidden>Select workspace</option>}
                  {workspaces?.map((workspace) => (
                    <option key={workspace._id} value={workspace._id}>
                      {workspace.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="pointer-events-none absolute bottom-3 right-3 text-[#686762] dark:text-[#A1A1A5]"
                />
              </div>

              {renderNav(true)}

              <div className="mt-6 border-t border-[#DCDAD4] pt-4 dark:border-white/10">
                <Link
                  to="/workspaces"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#686762] transition-colors hover:bg-[#ECEAE3] hover:text-[#171717] dark:text-[#A1A1A5] dark:hover:bg-white/5 dark:hover:text-[#F1F0EC]"
                >
                  <Settings size={18} aria-hidden="true" /> Manage workspaces
                </Link>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}