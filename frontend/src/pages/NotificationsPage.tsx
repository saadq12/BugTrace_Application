import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck, ExternalLink, Trash2, AlertCircle } from "lucide-react";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "motion/react";

import { EmptyState, ErrorState, LoadingState } from "../components/ui/PageState";
import BugLoader from "../components/common/BugLoader";
import { getApiErrorMessage } from "../lib/apiErrors";
import {
  acceptWorkspaceInvitation,
  declineWorkspaceInvitation,
} from "../services/workspaceService";
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notificationService";
import { useWorkspaceStore } from "../stores/workspaceStore";
import { useAuthStore } from "../stores/authStore";
import type { BugNotification } from "../types/notification";

const panelClass = "rounded-3xl border border-[#DCDAD4] bg-white/85 shadow-[0_8px_30px_rgb(0,0,0,0.04)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)]";

const fadeUp = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" as const } }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
};

const referenceId = (value: string | { _id: string } | null | undefined) =>
  typeof value === "string" ? value : value?._id;

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const workspaces = useWorkspaceStore((state) => state.availableWorkspaces) ?? [];
  const setCurrentWorkspace = useWorkspaceStore((state) => state.setCurrentWorkspace);
  const user = useAuthStore((state) => state.user);
  const [queryError, setQueryError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const query = useQuery({
    queryKey: ["notifications"],
    queryFn: getNotifications,
  });
  
  const notifications = query.data?.data ?? [];
  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  const refresh = async (workspaceId?: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      queryClient.invalidateQueries({ queryKey: ["workspaces", user?.id] }),
      ...(workspaceId
        ? [
            queryClient.invalidateQueries({
              predicate: (cachedQuery) => cachedQuery.queryKey.includes(workspaceId),
            }),
          ]
        : []),
    ]);
  };
  
  const markRead = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => refresh(),
    onError: (error) => setQueryError(getApiErrorMessage(error, "Unable to update notification.")),
  });
  
  const markAllRead = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => refresh(),
    onError: (error) => setQueryError(getApiErrorMessage(error, "Unable to mark notifications as read.")),
  });
  
  const remove = useMutation({
    mutationFn: deleteNotification,
    onSuccess: () => refresh(),
    onError: (error) => setQueryError(getApiErrorMessage(error, "Unable to delete notification.")),
  });

  const acceptInvitation = useMutation({
    mutationFn: acceptWorkspaceInvitation,
    onSuccess: async (_result, workspaceId) => {
      setQueryError("");
      setActionMessage("Workspace invitation accepted.");
      await refresh(workspaceId);
    },
    onError: (error) => setQueryError(getApiErrorMessage(error, "Unable to accept invitation.")),
  });

  const declineInvitation = useMutation({
    mutationFn: declineWorkspaceInvitation,
    onSuccess: async (_result, workspaceId) => {
      setQueryError("");
      setActionMessage("Workspace invitation declined.");
      await refresh(workspaceId);
    },
    onError: (error) => setQueryError(getApiErrorMessage(error, "Unable to decline invitation.")),
  });

  const openNotification = async (notification: BugNotification) => {
    setQueryError("");
    const workspaceId = referenceId(notification.workspace);
    const workspace = workspaces.find((item) => item._id === workspaceId);
    if (!workspace) {
      setQueryError("This workspace is no longer available to your account.");
      return;
    }

    if (!notification.isRead) {
      try {
        await markRead.mutateAsync(notification._id);
      } catch {
        return;
      }
    }

    setCurrentWorkspace(workspace);
    const projectId = notification.bug && typeof notification.bug === "object"
      ? referenceId(notification.bug.project)
      : undefined;
    const bugId = referenceId(notification.bug);
    if (bugId && projectId) {
      navigate(`/projects/${encodeURIComponent(projectId)}/bugs/${encodeURIComponent(bugId)}`);
    } else {
      navigate("/dashboard");
    }
  };

  if (query.isLoading) return <LoadingState label="Loading notifications..." />;
  if (query.isError) {
    return <ErrorState message={getApiErrorMessage(query.error, "Unable to load notifications.")} onRetry={() => void query.refetch()} />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-12">
      {/* Header */}
      <motion.header initial="hidden" animate="visible" variants={fadeUp} className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#686762] dark:text-[#A1A1A5]">Updates</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#171717] dark:text-[#F1F0EC]">Notifications</h1>
          <p className="mt-1 text-sm text-[#686762] dark:text-[#A1A1A5]">
            <span className="font-semibold text-[#171717] dark:text-[#F1F0EC]">{unreadCount}</span> unread
          </p>
        </div>
        
        {unreadCount > 0 && (
          <button 
            type="button" 
            className="flex w-fit items-center gap-2 rounded-xl border border-[#DCDAD4] bg-white/60 px-4 py-2.5 text-sm font-semibold text-[#171717] transition-all hover:bg-[#ECEAE3] disabled:opacity-60 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:hover:bg-white/5" 
            disabled={markAllRead.isPending}
            aria-busy={markAllRead.isPending}
            onClick={() => {
              setQueryError("");
              markAllRead.mutate();
            }}
          >
            {markAllRead.isPending ? <BugLoader variant="button" /> : <CheckCheck size={16} />}
            {markAllRead.isPending ? "Updating..." : "Mark all as read"}
          </button>
        )}
      </motion.header>

      {/* Error Alert */}
      <AnimatePresence>
        {(queryError || actionMessage) && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: -10 }} 
            className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium ${
              queryError
                ? "border border-red-500/20 bg-red-500/10 text-red-600 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-400"
                : "border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400"
            }`}
          >
            {queryError ? <AlertCircle size={18} className="shrink-0" /> : <Check size={18} className="shrink-0" />}
            {queryError || actionMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Notifications List */}
      {notifications.length === 0 ? (
        <motion.div initial="hidden" animate="visible" variants={fadeUp}>
          <EmptyState title="You're all caught up" description="Workspace invitations, bug assignments, status changes, and comments will appear here." />
        </motion.div>
      ) : (
        <motion.ul 
          variants={staggerContainer} 
          initial="hidden" 
          animate="visible" 
          className={`divide-y divide-[#DCDAD4] overflow-hidden dark:divide-white/10 ${panelClass}`}
        >
          <AnimatePresence mode="popLayout">
            {notifications.map((notification) => {
              const isInvitation = notification.type === "workspace_invitation";
              const workspaceId = referenceId(notification.workspace);
              const inviterName = notification.inviter && typeof notification.inviter === "object"
                ? notification.inviter.name
                : "A workspace member";
              const notificationContent = (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-sm ${notification.isRead ? "font-medium text-[#686762] dark:text-[#A1A1A5]" : "font-semibold text-[#171717] dark:text-[#F1F0EC]"}`}>
                      {notification.message}
                    </span>
                    {!notification.isRead && (
                      <span className="flex h-2 w-2 rounded-full bg-[#171717] dark:bg-[#F1F0EC]" aria-hidden="true" />
                    )}
                  </div>
                  <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#686762] dark:text-[#A1A1A5]">
                    {typeof notification.bug === "object" && notification.bug && (
                      <span className="font-semibold">{notification.bug.reference} ·</span>
                    )}
                    <span>{typeof notification.workspace === "object" ? notification.workspace.name : "Workspace"} ·</span>
                    <time dateTime={notification.createdAt}>{new Date(notification.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
                  </span>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#171717] dark:text-[#F1F0EC]">
                    {isInvitation ? "Invitation details" : notification.bug ? "Open bug" : "Open workspace"}
                    {!isInvitation && <ExternalLink size={12} />}
                  </span>
                </>
              );
              return (
              <motion.li 
                layout
                variants={fadeUp}
                exit={{ opacity: 0, x: -20, height: 0, overflow: "hidden" }}
                transition={{ duration: 0.2 }}
                key={notification._id} 
                className={`group relative flex flex-col gap-3 p-4 transition-colors hover:bg-[#F4F3EF]/50 sm:flex-row sm:items-start sm:p-5 dark:hover:bg-white/5 ${
                  notification.isRead ? "" : "bg-[#F4F3EF]/80 dark:bg-white/[0.02]"
                }`}
              >
                {/* Unread Indicator Bar */}
                {!notification.isRead && (
                  <div className="absolute left-0 top-0 h-full w-1 bg-[#171717] dark:bg-[#F1F0EC]" />
                )}

                {/* Icon */}
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
                  notification.isRead 
                    ? "bg-[#ECEAE3] text-[#686762] dark:bg-white/5 dark:text-[#A1A1A5]" 
                    : "bg-[#171717] text-white shadow-sm dark:bg-[#F1F0EC] dark:text-[#0C0D0F]"
                }`}>
                  <Bell size={18} />
                </span>

                {/* Content */}
                {isInvitation ? (
                  <div className="min-w-0 flex-1">
                    {notificationContent}
                    <p className="mt-2 text-xs text-[#686762] dark:text-[#A1A1A5]">
                      Invited by {inviterName} · Role: {notification.invitation?.role ?? "unknown"} · Status: {notification.invitation?.invitationStatus ?? "pending"}
                    </p>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717] dark:focus-visible:outline-[#F1F0EC]"
                    onClick={() => void openNotification(notification)}
                  >
                    {notificationContent}
                  </button>
                )}

                {/* Actions */}
                {isInvitation ? (
                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-start">
                    <button
                      type="button"
                      className="rounded-lg bg-[#171717] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 dark:bg-[#F1F0EC] dark:text-[#0C0D0F]"
                      disabled={!workspaceId || acceptInvitation.isPending || declineInvitation.isPending}
                      aria-busy={acceptInvitation.isPending && acceptInvitation.variables === workspaceId}
                      onClick={() => {
                        setQueryError("");
                        setActionMessage("");
                        if (workspaceId) acceptInvitation.mutate(workspaceId);
                      }}
                    >
                      {acceptInvitation.isPending && acceptInvitation.variables === workspaceId
                        ? <><BugLoader variant="button" /> Accepting...</>
                        : "Accept"}
                    </button>
                    <button
                      type="button"
                      className="rounded-lg border border-[#DCDAD4] px-3 py-2 text-xs font-semibold text-[#171717] disabled:opacity-50 dark:border-white/10 dark:text-[#F1F0EC]"
                      disabled={!workspaceId || acceptInvitation.isPending || declineInvitation.isPending}
                      aria-busy={declineInvitation.isPending && declineInvitation.variables === workspaceId}
                      onClick={() => {
                        setQueryError("");
                        setActionMessage("");
                        if (workspaceId) declineInvitation.mutate(workspaceId);
                      }}
                    >
                      {declineInvitation.isPending && declineInvitation.variables === workspaceId
                        ? <><BugLoader variant="button" /> Declining...</>
                        : "Decline"}
                    </button>
                  </div>
                ) : (
                <div className="flex shrink-0 items-center gap-1 self-end sm:self-start">
                  {!notification.isRead && (
                    <button 
                      type="button" 
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#686762] transition-colors hover:bg-[#ECEAE3] hover:text-[#171717] disabled:opacity-50 dark:text-[#A1A1A5] dark:hover:bg-white/10 dark:hover:text-[#F1F0EC]" 
                      aria-label="Mark as read" 
                      disabled={markRead.isPending}
                      aria-busy={markRead.isPending && markRead.variables === notification._id}
                      onClick={() => {
                        setQueryError("");
                        markRead.mutate(notification._id);
                      }}
                    >
                      {markRead.isPending && markRead.variables === notification._id ? (
                        <BugLoader variant="button" />
                      ) : (
                        <Check size={16} />
                      )}
                    </button>
                  )}
                  
                  <button 
                    type="button" 
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#686762] transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:text-[#A1A1A5] dark:hover:bg-red-500/10 dark:hover:text-red-400" 
                    aria-label="Delete notification" 
                    disabled={remove.isPending}
                    aria-busy={remove.isPending && remove.variables === notification._id}
                    onClick={() => {
                      setQueryError("");
                      remove.mutate(notification._id);
                    }}
                  >
                    {remove.isPending && remove.variables === notification._id ? (
                      <BugLoader variant="button" />
                    ) : (
                      <Trash2 size={16} />
                    )}
                  </button>
                </div>
                )}
              </motion.li>
              );
            })}
          </AnimatePresence>
        </motion.ul>
      )}
    </div>
  );
}