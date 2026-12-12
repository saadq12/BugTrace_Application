import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, Paperclip, Pencil, Send, Trash2, Loader2, AlertCircle, CheckCircle2, ChevronDown, FileText, User, Clock } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { motion, AnimatePresence } from "motion/react";

import { ErrorState, EmptyState, LoadingState } from "../components/ui/PageState";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import BugBadge from "../components/bugs/BugBadge";
import {
  assignBug,
  deleteBug,
  getBug,
  updateBug,
  updateBugStatus,
} from "../services/bugService";
import {
  createComment,
  deleteComment,
  getComments,
} from "../services/commentService";
import { getWorkspaceMembers } from "../services/workspaceService";
import { getApiErrorMessage } from "../lib/apiErrors";
import { useAuthStore } from "../stores/authStore";
import { useWorkspaceStore } from "../stores/workspaceStore";
import {
  BUG_FREQUENCIES,
  BUG_PRIORITIES,
  BUG_SEVERITIES,
  type BugStatus,
  type UpdateBugInput,
} from "../types/bug";
import type { BugComment } from "../types/comment";

const entityId = (value: string | { _id: string } | null | undefined) =>
  typeof value === "string" ? value : value?._id;

const displayPerson = (value: string | { name: string } | null | undefined) =>
  typeof value === "object" && value ? value.name : "Unknown user";

const labelize = (value: string) => value.replaceAll("_", " ");

const panelClass = "rounded-3xl border border-[#DCDAD4] bg-white/85 shadow-[0_8px_30px_rgb(0,0,0,0.04)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)]";
const inputClass = "w-full rounded-xl border border-[#DCDAD4] bg-white/60 px-3.5 py-2.5 text-sm outline-none transition-all placeholder:text-[#A1A1A5] focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 disabled:opacity-50 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:placeholder:text-[#68686D] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10";

const fadeUp = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" as const } }
};

export default function BugDetailPage() {
  const { projectId = "", bugId = "" } = useParams();
  const workspace = useWorkspaceStore((state) => state.currentWorkspace);
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  
  const [editing, setEditing] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [formError, setFormError] = useState("");
  const [mutationMessage, setMutationMessage] = useState("");
  const [fixNote, setFixNote] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  
  const [confirmation, setConfirmation] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  
  const [editForm, setEditForm] = useState<UpdateBugInput>({
    title: "",
    description: "",
    expectedResult: "",
    actualResult: "",
    reproductionSteps: [],
    severity: "medium",
    priority: "medium",
    frequency: "sometimes",
  });
  
  const canManage = Boolean(workspace && ["owner", "manager"].includes(workspace.role));
  
  const bugQuery = useQuery({
    queryKey: ["bug", workspace?._id, projectId, bugId],
    queryFn: () => getBug(workspace!._id, projectId, bugId),
    enabled: Boolean(workspace?._id && projectId && bugId),
  });
  
  const commentsQuery = useQuery({
    queryKey: ["comments", workspace?._id, projectId, bugId],
    queryFn: () => getComments(workspace!._id, projectId, bugId),
    enabled: Boolean(workspace?._id && projectId && bugId),
  });
  
  const membersQuery = useQuery({
    queryKey: ["workspace-members", workspace?._id],
    queryFn: () => getWorkspaceMembers(workspace!._id),
    enabled: Boolean(canManage && workspace?._id),
  });

  const bug = bugQuery.data?.data;
  useEffect(() => {
    if (!bug) return;
    setEditForm({
      title: bug.title,
      description: bug.description,
      expectedResult: bug.expectedResult,
      actualResult: bug.actualResult,
      reproductionSteps: bug.reproductionSteps ?? [],
      severity: bug.severity,
      priority: bug.priority,
      frequency: bug.frequency,
    });
  }, [bug]);

  const invalidateBugData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["bug", workspace?._id, projectId, bugId] }),
      queryClient.invalidateQueries({ queryKey: ["bugs", workspace?._id, projectId] }),
      queryClient.invalidateQueries({ queryKey: ["all-bugs", workspace?._id] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard", workspace?._id] }),
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    ]);
  };

  const saveBug = useMutation({
    mutationFn: () => updateBug(workspace!._id, projectId, bugId, editForm),
    onSuccess: async () => {
      await invalidateBugData();
      setEditing(false);
      setFormError("");
      setMutationMessage("Bug details saved.");
      setTimeout(() => setMutationMessage(""), 3000);
    },
    onError: (error) => setFormError(getApiErrorMessage(error, "Unable to update bug.")),
  });

  const changeStatus = useMutation({
    mutationFn: ({ status, note }: { status: BugStatus; note?: string }) =>
      updateBugStatus(workspace!._id, projectId, bugId, status, note),
    onSuccess: async (_result, { status }) => {
      await invalidateBugData();
      setFormError("");
      setFixNote("");
      setReopenReason("");
      setMutationMessage(
        status === "fixed"
          ? "Bug marked fixed and sent to QA."
          : status === "closed"
            ? "Fix confirmed and bug closed."
            : status === "reopened"
              ? "Bug reopened and assigned developer notified."
              : "Bug status updated.",
      );
      setTimeout(() => setMutationMessage(""), 3000);
    },
    onError: (error) => setFormError(getApiErrorMessage(error, "Unable to update status.")),
  });

  const changeAssignee = useMutation({
    mutationFn: (assigneeId: string) => assignBug(workspace!._id, projectId, bugId, assigneeId),
    onSuccess: async () => {
      await invalidateBugData();
      setFormError("");
      setMutationMessage("Bug assigned.");
      setTimeout(() => setMutationMessage(""), 3000);
    },
    onError: (error) => setFormError(getApiErrorMessage(error, "Unable to assign this bug.")),
  });

  const removeBug = useMutation({
    mutationFn: () => deleteBug(workspace!._id, projectId, bugId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ["bug", workspace?._id, projectId, bugId] });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bugs", workspace?._id, projectId] }),
        queryClient.invalidateQueries({ queryKey: ["all-bugs", workspace?._id] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", workspace?._id] }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
      navigate(`/projects/${encodeURIComponent(projectId)}/bugs`, { replace: true });
    },
    onError: (error) => setFormError(getApiErrorMessage(error, "Unable to delete bug.")),
  });

  const addComment = useMutation({
    mutationFn: (content: string) => createComment(workspace!._id, projectId, bugId, content),
    onSuccess: async () => {
      setCommentText("");
      setMutationMessage("Comment added.");
      setTimeout(() => setMutationMessage(""), 3000);
      setFormError("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["comments", workspace?._id, projectId, bugId] }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
    },
    onError: (error) => setFormError(getApiErrorMessage(error, "Unable to add comment.")),
  });

  const removeComment = useMutation({
    mutationFn: (commentId: string) => deleteComment(workspace!._id, projectId, bugId, commentId),
    onSuccess: async () => {
      setConfirmation(null);
      setMutationMessage("Comment deleted.");
      setTimeout(() => setMutationMessage(""), 3000);
      await queryClient.invalidateQueries({ queryKey: ["comments", workspace?._id, projectId, bugId] });
    },
    onError: (error) => setFormError(getApiErrorMessage(error, "Unable to delete comment.")),
  });

  const isReporterOrAssignee = Boolean(
    bug && user && [entityId(bug.reporter), entityId(bug.assignee)].includes(user.id),
  );
  const canEdit = canManage || isReporterOrAssignee;
  const isAssignedDeveloper = Boolean(
    workspace?.role === "developer" && bug && entityId(bug.assignee) === user?.id,
  );
  const isQa = workspace?.role === "qa";
  const managerTransitions: Partial<Record<BugStatus, BugStatus[]>> = {
    new: ["under_review", "assigned", "rejected", "duplicate"],
    under_review: ["assigned", "in_progress", "rejected", "duplicate"],
    assigned: ["in_progress", "rejected", "duplicate"],
    in_progress: ["assigned", "rejected", "duplicate"],
    reopened: ["assigned", "in_progress"],
  };
  const statusActions: Array<{ status: BugStatus; label: string }> = bug
    ? canManage
      ? (managerTransitions[bug.status] ?? []).map((status) => ({
          status,
          label: status === "under_review"
            ? "Send to review"
            : status === "assigned"
              ? "Mark assigned"
              : status === "in_progress"
                ? "Start work"
                : status === "rejected"
                  ? "Reject"
                  : "Mark duplicate",
        }))
      : isAssignedDeveloper && ["under_review", "assigned", "reopened"].includes(bug.status)
        ? [{ status: "in_progress", label: "Start work" }]
        : isAssignedDeveloper && bug.status === "in_progress"
          ? [{ status: "fixed", label: "Mark as Fixed" }]
          : isQa && bug.status === "fixed"
            ? [
                { status: "closed", label: "Confirm Fixed" },
                { status: "reopened", label: "Reopen Bug" },
              ]
            : []
    : [];
  const statusNoteRequired = isQa && bug?.status === "fixed";

  const submitEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    if (!editForm.title.trim() || !editForm.description.trim() || !editForm.expectedResult.trim() || !editForm.actualResult.trim()) {
      setFormError("Complete the required bug fields.");
      return;
    }
    saveBug.mutate();
  };

  const submitComment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = commentText.trim();
    if (!content) {
      setFormError("Write a comment before submitting.");
      return;
    }
    setFormError("");
    addComment.mutate(content);
  };

  if (bugQuery.isLoading) return <LoadingState label="Loading bug..." />;
  if (bugQuery.isError) {
    return <ErrorState message={getApiErrorMessage(bugQuery.error, "Unable to load bug details.")} onRetry={() => void bugQuery.refetch()} />;
  }
  if (!bug) return <EmptyState title="Bug unavailable" description="This bug may have been deleted or is no longer available in this project." />;

  const imageAttachments = bug.attachments?.filter((a) => a.resourceType === "image") ?? [];
  const fileAttachments = bug.attachments?.filter((a) => a.resourceType !== "image") ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      {/* Breadcrumb */}
      <motion.div initial="hidden" animate="visible" variants={fadeUp}>
        <Link to={`/projects/${encodeURIComponent(projectId)}/bugs`} className="inline-flex items-center gap-2 text-sm font-medium text-[#686762] transition-colors hover:text-[#171717] dark:text-[#A1A1A5] dark:hover:text-[#F1F0EC]">
          <ArrowLeft size={16} /> Project bugs
        </Link>
      </motion.div>

      {/* Header */}
      <motion.header initial="hidden" animate="visible" variants={fadeUp} className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#686762] dark:text-[#A1A1A5]">
            <span className="rounded-md bg-[#ECEAE3] px-2 py-0.5 dark:bg-white/10">{bug.reference}</span>
            <span>•</span>
            <span className="truncate">{workspace?.name}</span>
          </div>
          <h1 className="mt-2 break-words text-3xl font-bold tracking-tight text-[#171717] dark:text-[#F1F0EC]">{bug.title}</h1>
          <p className="mt-2 text-sm text-[#686762] dark:text-[#A1A1A5]">
            Reported by <span className="font-medium text-[#171717] dark:text-[#F1F0EC]">{displayPerson(bug.reporter)}</span> on {new Date(bug.createdAt).toLocaleString()}
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <button 
              type="button" 
              className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all ${
                editing ? "border-[#686762] bg-[#ECEAE3] text-[#171717] dark:border-[#A1A1A5] dark:bg-white/10 dark:text-[#F1F0EC]" : "border-[#DCDAD4] bg-white/60 text-[#171717] hover:bg-[#ECEAE3] dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:hover:bg-white/5"
              }`} 
              onClick={() => setEditing((value) => !value)}
            >
              <Pencil size={15} /> {editing ? "Cancel edit" : "Edit"}
            </button>
          )}
          {canManage && (
            <button 
              type="button" 
              className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-600 transition-all hover:bg-red-500/20 disabled:opacity-50 dark:border-red-500/30 dark:text-red-400" 
              disabled={removeBug.isPending} 
              onClick={() => setConfirmation({
                title: `Delete ${bug.reference}?`,
                description: "The bug, comments, and notifications will be removed. Attachment cleanup will be queued for processing.",
                confirmLabel: "Delete bug",
                onConfirm: () => removeBug.mutate(),
              })}
            >
              {removeBug.isPending ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} Delete
            </button>
          )}
        </div>
      </motion.header>

      {/* Feedback Messages */}
      <AnimatePresence mode="wait">
        {mutationMessage && (
          <motion.div key="success" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400">
            <CheckCircle2 size={18} /> {mutationMessage}
          </motion.div>
        )}
        {formError && (
          <motion.div key="error" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-400">
            <AlertCircle size={18} /> {formError}
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={confirmation !== null}
        title={confirmation?.title ?? ""}
        description={confirmation?.description ?? ""}
        confirmLabel={confirmation?.confirmLabel ?? ""}
        tone="danger"
        onCancel={() => setConfirmation(null)}
        onConfirm={() => confirmation?.onConfirm()}
        isPending={removeBug.isPending || removeComment.isPending}
      />

      {/* Info Grid */}
      <motion.section initial="hidden" animate="visible" variants={fadeUp} className={`grid gap-4 p-5 sm:grid-cols-2 sm:p-6 ${panelClass}`}>
        <div>
          <p id="bug-status-label" className="mb-1.5 text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Status</p>
          <div className="space-y-2">
            <div aria-labelledby="bug-status-label" className="flex h-[42px] items-center rounded-xl border border-[#DCDAD4] bg-[#ECEAE3]/50 px-3.5 dark:border-white/10 dark:bg-white/5">
              <BugBadge kind="status" value={bug.status} />
            </div>
            {statusNoteRequired && statusActions.some((action) => action.status === "reopened") && (
              <div>
                <label htmlFor="reopen-reason" className="mb-1 block text-xs font-medium text-[#686762] dark:text-[#A1A1A5]">
                  Reopen reason
                </label>
                <textarea
                  id="reopen-reason"
                  className={`${inputClass} min-h-20 resize-y`}
                  value={reopenReason}
                  onChange={(event) => setReopenReason(event.target.value)}
                  maxLength={2000}
                  disabled={changeStatus.isPending}
                  placeholder="Describe what remains unresolved."
                />
              </div>
            )}
            {isAssignedDeveloper && bug.status === "in_progress" && (
              <div>
                <label htmlFor="fix-note" className="mb-1 block text-xs font-medium text-[#686762] dark:text-[#A1A1A5]">
                  Fix description (optional)
                </label>
                <textarea
                  id="fix-note"
                  className={`${inputClass} min-h-20 resize-y`}
                  value={fixNote}
                  onChange={(event) => setFixNote(event.target.value)}
                  maxLength={2000}
                  disabled={changeStatus.isPending}
                />
              </div>
            )}
            {statusActions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {statusActions.map((action) => (
                  <button
                    key={action.status}
                    type="button"
                    disabled={
                      changeStatus.isPending ||
                      (action.status === "reopened" && !reopenReason.trim())
                    }
                    onClick={() => {
                      setFormError("");
                      changeStatus.mutate({
                        status: action.status,
                        ...(action.status === "fixed" && fixNote.trim()
                          ? { note: fixNote.trim() }
                          : {}),
                        ...(action.status === "reopened"
                          ? { note: reopenReason.trim() }
                          : {}),
                      });
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#DCDAD4] bg-white/70 px-3 py-2 text-xs font-semibold text-[#171717] transition-colors hover:bg-[#ECEAE3] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-[#F1F0EC] dark:hover:bg-white/10"
                  >
                    {changeStatus.isPending && changeStatus.variables?.status === action.status && (
                      <Loader2 size={14} className="animate-spin" />
                    )}
                    {action.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Severity</label>
          <div className="flex h-[42px] items-center rounded-xl border border-[#DCDAD4] bg-[#ECEAE3]/50 px-3.5 dark:border-white/10 dark:bg-white/5">
            <BugBadge kind="severity" value={bug.severity} />
          </div>
        </div>
        
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Priority</label>
          <div className="flex h-[42px] items-center rounded-xl border border-[#DCDAD4] bg-[#ECEAE3]/50 px-3.5 dark:border-white/10 dark:bg-white/5">
            <BugBadge kind="priority" value={bug.priority} />
          </div>
        </div>
        
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Assignee</label>
          {canManage ? (
            <div className="relative">
              <select
                className={`${inputClass} appearance-none pr-9`}
                value={entityId(bug.assignee) ?? ""}
                disabled={changeAssignee.isPending || membersQuery.isLoading}
                onChange={(event) => {
                  if (event.target.value) changeAssignee.mutate(event.target.value);
                }}
              >
                {!bug.assignee && <option value="" disabled>Select a developer</option>}
                {bug.assignee && !membersQuery.data?.data.some((member) => member.id === entityId(bug.assignee)) && (
                  <option value={entityId(bug.assignee)}>{displayPerson(bug.assignee)}</option>
                )}
                {(membersQuery.data?.data ?? []).filter((member) => member.role === "developer").map((member) => (
                  <option key={member.id} value={member.id}>{member.name}</option>
                ))}
              </select>
              {changeAssignee.isPending ? (
                <Loader2 size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-[#686762] dark:text-[#A1A1A5]" />
              ) : (
                <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#686762] dark:text-[#A1A1A5]" />
              )}
            </div>
          ) : (
            <div className="flex h-[42px] items-center rounded-xl border border-[#DCDAD4] bg-[#ECEAE3]/50 px-3.5 text-sm font-medium text-[#171717] dark:border-white/10 dark:bg-white/5 dark:text-[#F1F0EC]">
              {displayPerson(bug.assignee)}
            </div>
          )}
        </div>
        
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Reporter</label>
          <div className="flex h-[42px] items-center gap-2 rounded-xl border border-[#DCDAD4] bg-[#ECEAE3]/50 px-3.5 text-sm font-medium text-[#171717] dark:border-white/10 dark:bg-white/5 dark:text-[#F1F0EC]">
            <User size={14} className="text-[#686762] dark:text-[#A1A1A5]" /> {displayPerson(bug.reporter)}
          </div>
        </div>
        
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Last Updated</label>
          <div className="flex h-[42px] items-center gap-2 rounded-xl border border-[#DCDAD4] bg-[#ECEAE3]/50 px-3.5 text-sm font-medium text-[#171717] dark:border-white/10 dark:bg-white/5 dark:text-[#F1F0EC]">
            <Clock size={14} className="text-[#686762] dark:text-[#A1A1A5]" /> {new Date(bug.updatedAt).toLocaleString()}
          </div>
        </div>
      </motion.section>

      {bug.statusHistory && bug.statusHistory.length > 0 && (
        <section className={`space-y-4 p-5 sm:p-6 ${panelClass}`}>
          <h2 className="text-lg font-semibold text-[#171717] dark:text-[#F1F0EC]">Status history</h2>
          <ol className="space-y-3">
            {bug.statusHistory.map((entry) => (
              <li key={entry._id} className="border-l-2 border-[#DCDAD4] pl-3 dark:border-white/10">
                <p className="text-sm font-medium capitalize text-[#171717] dark:text-[#F1F0EC]">
                  {labelize(entry.status)} · {displayPerson(entry.changedBy)}
                </p>
                <time dateTime={entry.changedAt} className="text-xs text-[#686762] dark:text-[#A1A1A5]">
                  {new Date(entry.changedAt).toLocaleString()}
                </time>
                {entry.note && (
                  <p className="mt-1 whitespace-pre-wrap text-sm text-[#686762] dark:text-[#A1A1A5]">
                    {entry.note}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Edit Form */}
      <AnimatePresence>
        {editing && canEdit && (
          <motion.form 
            initial={{ opacity: 0, height: 0, overflow: "hidden" }}
            animate={{ opacity: 1, height: "auto", overflow: "visible" }}
            exit={{ opacity: 0, height: 0, overflow: "hidden" }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className={`grid gap-4 p-5 md:grid-cols-2 sm:p-6 ${panelClass}`} 
            onSubmit={submitEdit}
          >
            <div className="md:col-span-2">
              <h2 className="text-lg font-semibold text-[#171717] dark:text-[#F1F0EC]">Edit bug details</h2>
            </div>
            
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Title</label>
              <input className={inputClass} value={editForm.title} onChange={(e) => setEditForm(f => ({ ...f, title: e.target.value }))} required />
            </div>
            
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Description</label>
              <textarea className={`${inputClass} min-h-[100px] resize-y`} value={editForm.description} onChange={(e) => setEditForm(f => ({ ...f, description: e.target.value }))} required rows={3} />
            </div>
            
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Expected Result</label>
              <textarea className={`${inputClass} min-h-[100px] resize-y`} value={editForm.expectedResult} onChange={(e) => setEditForm(f => ({ ...f, expectedResult: e.target.value }))} required rows={3} />
            </div>
            
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Actual Result</label>
              <textarea className={`${inputClass} min-h-[100px] resize-y`} value={editForm.actualResult} onChange={(e) => setEditForm(f => ({ ...f, actualResult: e.target.value }))} required rows={3} />
            </div>
            
            <div className="relative">
              <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Severity</label>
              <select className={`${inputClass} appearance-none capitalize pr-9`} value={editForm.severity} onChange={(e) => setEditForm(f => ({ ...f, severity: e.target.value as UpdateBugInput["severity"] }))}>
                {BUG_SEVERITIES.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute bottom-3.5 right-3 text-[#686762] dark:text-[#A1A1A5]" />
            </div>
            
            <div className="relative">
              <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Priority</label>
              <select className={`${inputClass} appearance-none capitalize pr-9`} value={editForm.priority} onChange={(e) => setEditForm(f => ({ ...f, priority: e.target.value as UpdateBugInput["priority"] }))}>
                {BUG_PRIORITIES.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute bottom-3.5 right-3 text-[#686762] dark:text-[#A1A1A5]" />
            </div>
            
            <div className="relative">
              <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Frequency</label>
              <select className={`${inputClass} appearance-none capitalize pr-9`} value={editForm.frequency} onChange={(e) => setEditForm(f => ({ ...f, frequency: e.target.value as UpdateBugInput["frequency"] }))}>
                {BUG_FREQUENCIES.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute bottom-3.5 right-3 text-[#686762] dark:text-[#A1A1A5]" />
            </div>
            
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Reproduction Steps <span className="font-normal text-[#A1A1A5]">(one step per line)</span></label>
              <textarea 
                className={`${inputClass} min-h-[100px] resize-y`} 
                rows={3} 
                value={editForm.reproductionSteps.map((step) => step.instruction).join("\n")} 
                onChange={(e) => setEditForm(f => ({ ...f, reproductionSteps: e.target.value.split("\n").map((instruction) => instruction.trim()).filter(Boolean).map((instruction, index) => ({ stepNumber: index + 1, instruction })) }))} 
              />
            </div>
            
            <div className="md:col-span-2 flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setEditing(false)} className="rounded-xl border border-[#DCDAD4] bg-white/60 px-5 py-2.5 text-sm font-semibold text-[#171717] transition-all hover:bg-[#ECEAE3] dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:hover:bg-white/5">
                Cancel
              </button>
              <button type="submit" className="flex items-center gap-2 rounded-xl bg-[#171717] px-6 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#2E2E32] disabled:opacity-60 dark:bg-[#F1F0EC] dark:text-[#0C0D0F] dark:hover:bg-white" disabled={saveBug.isPending}>
                {saveBug.isPending && <Loader2 size={16} className="animate-spin" />}
                {saveBug.isPending ? "Saving..." : "Save bug"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Read-only Details */}
      <motion.section initial="hidden" animate="visible" variants={fadeUp} className={`space-y-6 p-5 sm:p-6 ${panelClass}`}>
        <div>
          <h2 className="text-lg font-semibold text-[#171717] dark:text-[#F1F0EC]">Description</h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#2C2C2E] dark:text-[#D4D4D8]">{bug.description}</p>
        </div>
        
        <div className="grid gap-6 md:grid-cols-2 border-t border-[#DCDAD4] pt-6 dark:border-white/10">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 size={16} /> Expected Result
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#686762] dark:text-[#A1A1A5]">{bug.expectedResult}</p>
          </div>
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-red-600 dark:text-red-400">
              <AlertCircle size={16} /> Actual Result
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#686762] dark:text-[#A1A1A5]">{bug.actualResult}</p>
          </div>
        </div>
        
        {bug.reproductionSteps.length > 0 && (
          <div className="border-t border-[#DCDAD4] pt-6 dark:border-white/10">
            <h3 className="text-sm font-semibold text-[#171717] dark:text-[#F1F0EC]">Reproduction Steps</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#686762] dark:text-[#A1A1A5]">
              {bug.reproductionSteps.map((step, idx) => (
                <li key={idx} className="pl-1 leading-relaxed">{step.instruction}</li>
              ))}
            </ol>
          </div>
        )}
      </motion.section>

      {/* Attachments Carousel */}
      <motion.section initial="hidden" animate="visible" variants={fadeUp} className={`p-5 sm:p-6 ${panelClass}`}>
        <div className="flex items-center gap-2 mb-4">
          <Paperclip size={18} className="text-[#171717] dark:text-[#F1F0EC]" />
          <h2 className="text-lg font-semibold text-[#171717] dark:text-[#F1F0EC]">Attachments</h2>
          <span className="ml-auto text-xs font-medium text-[#686762] dark:text-[#A1A1A5]">{bug.attachments?.length ?? 0} files</span>
        </div>
        
        {!bug.attachments?.length ? (
          <p className="text-sm text-[#686762] dark:text-[#A1A1A5]">No attachments for this bug.</p>
        ) : (
          <div className="space-y-6">
            {/* Image Slider */}
            {imageAttachments.length > 0 && (
              <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-[#DCDAD4] dark:scrollbar-thumb-white/10">
                {imageAttachments.map((img, idx) => (
                  <a 
                    key={idx} 
                    href={img.url} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="group relative h-48 w-72 shrink-0 snap-center overflow-hidden rounded-2xl border border-[#DCDAD4] bg-[#ECEAE3] dark:border-white/10 dark:bg-white/5"
                  >
                    <img src={img.url} alt={img.filename} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all duration-300 group-hover:bg-black/40 group-hover:opacity-100">
                      <div className="rounded-full bg-white/20 p-2 backdrop-blur-md">
                        <ExternalLink size={20} className="text-white" />
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            )}
            
            {/* Non-image files */}
            {fileAttachments.length > 0 && (
              <ul className="grid gap-3 sm:grid-cols-2">
                {fileAttachments.map((file, idx) => (
                  <li key={idx}>
                    <a href={file.url} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-3 rounded-xl border border-[#DCDAD4] bg-white/50 p-3 transition-colors hover:bg-[#ECEAE3] dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#ECEAE3] dark:bg-white/10">
                        <FileText size={18} className="text-[#686762] dark:text-[#A1A1A5]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#171717] dark:text-[#F1F0EC]">{file.filename || "Attachment"}</p>
                      </div>
                      <ExternalLink size={16} className="shrink-0 text-[#686762] dark:text-[#A1A1A5]" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </motion.section>

      {/* Comments Section */}
      <motion.section initial="hidden" animate="visible" variants={fadeUp} className={`p-5 sm:p-6 ${panelClass}`}>
        <div className="mb-6 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#171717] dark:text-[#F1F0EC]">Comments</h2>
          <span className="rounded-md bg-[#ECEAE3] px-2.5 py-1 text-xs font-bold text-[#171717] dark:bg-white/10 dark:text-[#F1F0EC]">{commentsQuery.data?.count ?? 0}</span>
        </div>
        
        {commentsQuery.isLoading ? (
          <LoadingState label="Loading comments..." />
        ) : commentsQuery.isError ? (
          <ErrorState message={getApiErrorMessage(commentsQuery.error, "Unable to load comments.")} onRetry={() => void commentsQuery.refetch()} />
        ) : commentsQuery.data?.data.length ? (
          <ul className="space-y-4 mb-6">
            {commentsQuery.data.data.map((comment) => (
              <CommentRow
                key={comment._id}
                comment={comment}
                userId={user?.id ?? ""}
                canManage={canManage}
                deleting={removeComment.isPending}
                onDelete={() => setConfirmation({
                  title: "Delete this comment?",
                  description: "This comment will be removed from the bug discussion.",
                  confirmLabel: "Delete comment",
                  onConfirm: () => removeComment.mutate(comment._id),
                })}
              />
            ))}
          </ul>
        ) : (
          <p className="mb-6 text-sm text-[#686762] dark:text-[#A1A1A5]">No comments yet. Start the discussion.</p>
        )}
        
        <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={submitComment}>
          <div className="flex-1">
            <label className="sr-only" htmlFor="new-comment">Add a comment</label>
            <textarea 
              id="new-comment" 
              className={`${inputClass} min-h-[80px] resize-y`} 
              value={commentText} 
              onChange={(event) => setCommentText(event.target.value)} 
              placeholder="Write a comment..." 
              rows={2} 
              required 
            />
          </div>
          <button type="submit" className="flex h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#171717] px-5 text-sm font-semibold text-white transition-all hover:bg-[#2E2E32] disabled:opacity-60 dark:bg-[#F1F0EC] dark:text-[#0C0D0F] dark:hover:bg-white" disabled={addComment.isPending}>
            {addComment.isPending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            <span className="hidden sm:inline">{addComment.isPending ? "Posting..." : "Post"}</span>
          </button>
        </form>
      </motion.section>
    </div>
  );
}

function CommentRow({
  comment,
  userId,
  canManage,
  deleting,
  onDelete,
}: {
  comment: BugComment;
  userId: string;
  canManage: boolean;
  deleting: boolean;
  onDelete: () => void;
}) {
  const authorId = entityId(comment.author);
  const authorName = displayPerson(comment.author);
  const mayDelete = canManage || authorId === userId;

  return (
    <li className="flex gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#171717] text-xs font-bold text-white dark:bg-[#F1F0EC] dark:text-[#0C0D0F]">
        {authorName.slice(0, 1).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-[#F4F3EF]/70 p-3.5 dark:bg-white/5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-sm font-bold text-[#171717] dark:text-[#F1F0EC]">{authorName}</p>
            <time className="text-[10px] font-medium text-[#686762] dark:text-[#A1A1A5]" dateTime={comment.createdAt}>
              {new Date(comment.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </time>
          </div>
          {mayDelete && (
            <button 
              type="button" 
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#686762] transition-colors hover:bg-red-50 hover:text-red-600 dark:text-[#A1A1A5] dark:hover:bg-red-500/10 dark:hover:text-red-400" 
              aria-label={`Delete comment by ${authorName}`} 
              disabled={deleting} 
              onClick={onDelete}
            >
              {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
            </button>
          )}
        </div>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#2C2C2E] dark:text-[#D4D4D8]">{comment.content}</p>
      </div>
    </li>
  );
}