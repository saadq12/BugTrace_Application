import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, MailPlus, Save, UserMinus, Users, AlertCircle, CheckCircle2, ChevronDown } from "lucide-react";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "motion/react";

import ConfirmDialog from "../components/ui/ConfirmDialog";
import {
  archiveWorkspace,
  getWorkspaceMembers,
  inviteWorkspaceMember,
  removeWorkspaceMember,
  updateWorkspace,
  updateWorkspaceMemberRole,
} from "../services/workspaceService";
import type { WorkspaceMember } from "../services/workspaceService";
import { getApiErrorMessage } from "../lib/apiErrors";
import { useAuthStore } from "../stores/authStore";
import { useWorkspaceStore } from "../stores/workspaceStore";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/PageState";
import BugLoader from "../components/common/BugLoader";
import type { Workspace } from "../types/workspace";

const editableRoles: Exclude<Workspace["role"], "owner">[] = [
  "manager",
  "qa",
  "developer",
];

const panelClass = "rounded-3xl border border-[#DCDAD4] bg-white/85 shadow-[0_8px_30px_rgb(0,0,0,0.04)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)]";
const inputClass = "w-full rounded-xl border border-[#DCDAD4] bg-white/60 px-3.5 py-2.5 text-sm outline-none transition-all placeholder:text-[#A1A1A5] focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 disabled:opacity-50 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:placeholder:text-[#68686D] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10";

const fadeUp = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" as const } }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
};

export default function WorkspaceManagementPage() {
  const workspace = useWorkspaceStore((state) => state.currentWorkspace);
  const user = useAuthStore((state) => state.user);
  const setCurrentWorkspace = useWorkspaceStore((state) => state.setCurrentWorkspace);
  const clearWorkspace = useWorkspaceStore((state) => state.clearWorkspace);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  
  const [name, setName] = useState(workspace?.name ?? "");
  const [description, setDescription] = useState(workspace?.description ?? "");
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<Workspace["role"], "owner">>("developer");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  
  const [confirmation, setConfirmation] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    tone: "default" | "danger";
    onConfirm: () => void;
  } | null>(null);
  
  const canManage = Boolean(workspace && ["owner", "manager"].includes(workspace.role));
  const canArchive = workspace?.role === "owner";

  const membersQuery = useQuery({
    queryKey: ["workspace-members", workspace?._id],
    queryFn: () => getWorkspaceMembers(workspace!._id, true),
    enabled: Boolean(workspace?._id),
  });

  const refreshMembers = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["workspace-members", workspace?._id] }),
      queryClient.invalidateQueries({ queryKey: ["workspaces", user?.id] }),
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      queryClient.invalidateQueries({
        predicate: (query) => query.queryKey.includes(workspace?._id),
      }),
    ]);
  };

  const saveWorkspace = useMutation({
    mutationFn: () => updateWorkspace(workspace!._id, { name: name.trim(), description: description.trim() }),
    onSuccess: async (updated) => {
      setCurrentWorkspace({ ...updated, role: workspace!.role });
      setMessage("Workspace updated.");
      setError("");
      await queryClient.invalidateQueries({ queryKey: ["workspaces", user?.id] });
    },
    onError: (mutationError) => setError(getApiErrorMessage(mutationError, "Unable to update workspace.")),
  });

  const inviteMember = useMutation({
    mutationFn: () => inviteWorkspaceMember(workspace!._id, { email: email.trim(), role: inviteRole }),
    onSuccess: async () => {
      setEmail("");
      setMessage("Invitation sent. The person must already have a BugTrace account.");
      setError("");
      await refreshMembers();
    },
    onError: (mutationError) => setError(getApiErrorMessage(mutationError, "Unable to invite this member.")),
  });

  const changeRole = useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: Exclude<Workspace["role"], "owner"> }) =>
      updateWorkspaceMemberRole(workspace!._id, memberId, role),
    onSuccess: async () => {
      setMessage("Member role updated.");
      setError("");
      await refreshMembers();
    },
    onError: (mutationError) => setError(getApiErrorMessage(mutationError, "Unable to update this role.")),
  });

  const removeMember = useMutation({
    mutationFn: (memberId: string) => removeWorkspaceMember(workspace!._id, memberId),
    onSuccess: async () => {
      setMessage("Member access removed or pending invitation revoked.");
      setError("");
      setConfirmation(null);
      await refreshMembers();
    },
    onError: (mutationError) => setError(getApiErrorMessage(mutationError, "Unable to remove this member.")),
  });

  const archive = useMutation({
    mutationFn: () => archiveWorkspace(workspace!._id),
    onSuccess: async () => {
      const currentId = workspace!._id;
      setConfirmation(null);
      clearWorkspace();
      await queryClient.removeQueries({
        predicate: (query) => query.queryKey.includes(currentId),
      });
      await queryClient.invalidateQueries({ queryKey: ["workspaces", user?.id] });
      navigate("/workspaces", { replace: true });
    },
    onError: (mutationError) => setError(getApiErrorMessage(mutationError, "Unable to archive workspace.")),
  });

  const submitWorkspace = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!name.trim()) {
      setError("Workspace name cannot be empty.");
      return;
    }
    saveWorkspace.mutate();
  };

  const submitInvite = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!email.trim()) {
      setError("Enter the email address of a registered BugTrace user.");
      return;
    }
    inviteMember.mutate();
  };

  if (!workspace) return <LoadingState label="Opening workspace..." />;
  if (membersQuery.isLoading) return <LoadingState label="Loading workspace members..." />;
  if (membersQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(membersQuery.error, "Unable to load workspace members.")}
        onRetry={() => void membersQuery.refetch()}
      />
    );
  }

  const members = membersQuery.data?.data ?? [];

  const canEditTargetRole = (member: WorkspaceMember) =>
    canManage &&
    member.status === "active" &&
    member.role !== "owner" &&
    !(workspace.role === "manager" && member.role === "manager");
  const canRemoveTarget = (member: WorkspaceMember) =>
    canManage &&
    member.id !== user?.id &&
    member.role !== "owner" &&
    !(workspace.role === "manager" && member.role === "manager");

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      {/* Header */}
      <motion.header initial="hidden" animate="visible" variants={fadeUp}>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#686762] dark:text-[#A1A1A5]">Workspace settings</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#171717] dark:text-[#F1F0EC]">{workspace.name}</h1>
        <p className="mt-2 text-sm text-[#686762] dark:text-[#A1A1A5]">Manage workspace information, active team members, and pending invitations.</p>
      </motion.header>

      {/* Feedback Messages */}
      <AnimatePresence mode="wait">
        {message && (
          <motion.div 
            key="success"
            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400"
          >
            <CheckCircle2 size={18} /> {message}
          </motion.div>
        )}
        {error && (
          <motion.div 
            key="error"
            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-400"
          >
            <AlertCircle size={18} /> {error}
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={confirmation !== null}
        title={confirmation?.title ?? ""}
        description={confirmation?.description ?? ""}
        confirmLabel={confirmation?.confirmLabel ?? ""}
        tone={confirmation?.tone}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => confirmation?.onConfirm()}
        isPending={archive.isPending || removeMember.isPending}
      />

      {/* Workspace Details */}
      <motion.section initial="hidden" animate="visible" variants={fadeUp} className={`p-5 sm:p-6 ${panelClass}`}>
        <h2 className="text-lg font-semibold text-[#171717] dark:text-[#F1F0EC]">Workspace details</h2>
        
        <form onSubmit={submitWorkspace} className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="settings-workspace-name" className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Name</label>
            <input id="settings-workspace-name" className={inputClass} value={name} onChange={(event) => setName(event.target.value)} disabled={!canManage} required />
          </div>
          
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Your role</label>
            <div className="flex h-[42px] items-center rounded-xl border border-[#DCDAD4] bg-[#ECEAE3]/50 px-3.5 text-sm font-semibold capitalize text-[#171717] dark:border-white/10 dark:bg-white/5 dark:text-[#F1F0EC]">
              {workspace.role}
            </div>
          </div>
          
          <div className="md:col-span-2">
            <label htmlFor="settings-workspace-description" className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">Description</label>
            <textarea id="settings-workspace-description" className={`${inputClass} min-h-[100px] resize-y`} value={description} onChange={(event) => setDescription(event.target.value)} disabled={!canManage} rows={3} />
          </div>
          
          {canManage && (
            <div className="md:col-span-2 flex justify-end">
              <button type="submit" className="flex items-center gap-2 rounded-xl bg-[#171717] px-6 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#2E2E32] disabled:opacity-60 dark:bg-[#F1F0EC] dark:text-[#0C0D0F] dark:hover:bg-white" disabled={saveWorkspace.isPending} aria-busy={saveWorkspace.isPending}>
                {saveWorkspace.isPending ? <BugLoader variant="button" /> : <Save size={16} />}
                {saveWorkspace.isPending ? "Saving..." : "Save workspace"}
              </button>
            </div>
          )}
        </form>

        {/* Danger Zone */}
        {canArchive && (
          <div className="mt-8 rounded-2xl border border-red-500/20 bg-red-500/5 p-5 dark:border-red-500/20 dark:bg-red-500/10">
            <h3 className="text-sm font-bold text-red-600 dark:text-red-400">Danger zone</h3>
            <p className="mt-1 text-sm text-red-600/80 dark:text-red-400/80">Archiving preserves workspace history and removes it from active access.</p>
            <button 
              type="button" 
              className="mt-4 flex items-center gap-2 rounded-xl border border-red-500/30 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition-all hover:bg-red-50 dark:border-red-500/30 dark:bg-[#1E2025] dark:text-red-400 dark:hover:bg-red-500/10" 
              disabled={archive.isPending}
              aria-busy={archive.isPending}
              onClick={() => setConfirmation({
                title: "Archive this workspace?",
                description: "Workspace data and history will be preserved, but all workspace routes will be removed from active access.",
                confirmLabel: "Archive workspace",
                tone: "danger",
                onConfirm: () => archive.mutate(),
              })}
            >
              {archive.isPending ? <BugLoader variant="button" /> : <Archive size={16} />}
              {archive.isPending ? "Archiving..." : "Archive workspace"}
            </button>
          </div>
        )}
      </motion.section>

      {/* Invite Member */}
      {canManage && (
        <motion.section initial="hidden" animate="visible" variants={fadeUp} className={`p-5 sm:p-6 ${panelClass}`}>
          <div className="flex items-center gap-2">
            <MailPlus size={18} className="text-[#171717] dark:text-[#F1F0EC]" />
            <h2 className="text-lg font-semibold text-[#171717] dark:text-[#F1F0EC]">Invite a member</h2>
          </div>
          <p className="mt-1 text-sm text-[#686762] dark:text-[#A1A1A5]">Invitations are available for existing BugTrace accounts.</p>
          
          <form onSubmit={submitInvite} className="mt-5 grid gap-3 sm:grid-cols-[1fr_180px_auto]">
            <div>
              <label className="sr-only" htmlFor="invite-email">Member email</label>
              <input id="invite-email" className={inputClass} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="member@example.com" required />
            </div>
            
            <div className="relative">
              <label className="sr-only" htmlFor="invite-role">Invitation role</label>
              <select 
                id="invite-role" 
                className={`${inputClass} appearance-none capitalize pr-9`} 
                value={inviteRole} 
                onChange={(event) => setInviteRole(event.target.value as Exclude<Workspace["role"], "owner">)}
              >
                {editableRoles.map((role) => <option key={role} value={role}>{role}</option>)}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#686762] dark:text-[#A1A1A5]" />
            </div>
            
            <button type="submit" className="flex items-center justify-center gap-2 rounded-xl bg-[#171717] px-6 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#2E2E32] disabled:opacity-60 dark:bg-[#F1F0EC] dark:text-[#0C0D0F] dark:hover:bg-white" disabled={inviteMember.isPending} aria-busy={inviteMember.isPending}>
              {inviteMember.isPending && <BugLoader variant="button" />}
              {inviteMember.isPending ? "Sending..." : "Send invite"}
            </button>
          </form>
        </motion.section>
      )}

      {/* Members List */}
      <motion.section initial="hidden" animate="visible" variants={fadeUp} className={`overflow-hidden ${panelClass}`}>
        <div className="flex items-center gap-2 border-b border-[#DCDAD4] p-5 dark:border-white/10 sm:px-6">
          <Users size={18} className="text-[#171717] dark:text-[#F1F0EC]" />
          <h2 className="text-lg font-semibold text-[#171717] dark:text-[#F1F0EC]">Members</h2>
          <span className="ml-auto rounded-md bg-[#ECEAE3] px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-[#171717] dark:bg-white/10 dark:text-[#F1F0EC]">
            {members.filter((member) => member.status === "active").length} active
            {members.some((member) => member.status === "invited") &&
              ` · ${members.filter((member) => member.status === "invited").length} pending`}
          </span>
        </div>
        
        {members.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No active members" description="Invite teammates to collaborate in this workspace." />
          </div>
        ) : (
          <motion.ul variants={staggerContainer} initial="hidden" animate="visible" className="divide-y divide-[#DCDAD4] dark:divide-white/10">
            {members.map((member) => (
              <motion.li variants={fadeUp} key={member.id} className="flex flex-wrap items-center gap-3 p-4 transition-colors hover:bg-[#F4F3EF]/50 dark:hover:bg-white/5 sm:px-6">
                {member.avatar ? (
                  <img src={member.avatar} alt="" className="h-9 w-9 rounded-full object-cover" />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ECEAE3] text-xs font-bold text-[#171717] dark:bg-white/10 dark:text-[#F1F0EC]">{member.name.slice(0, 1).toUpperCase()}</span>
                )}
                
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#171717] dark:text-[#F1F0EC]">
                    {member.name}{member.id === user?.id ? <span className="ml-1 text-[#686762] dark:text-[#A1A1A5] font-normal">(you)</span> : ""}
                  </p>
                  <p className="truncate text-xs text-[#686762] dark:text-[#A1A1A5]">{member.email}</p>
                  {member.status === "invited" && (
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Invitation pending</p>
                  )}
                </div>
                
                {canEditTargetRole(member) ? (
                  <div className="relative">
                    <label className="sr-only">Role for {member.name}</label>
                    <select 
                      className="w-28 appearance-none rounded-lg border border-[#DCDAD4] bg-white py-1.5 pl-3 pr-8 text-xs font-medium capitalize text-[#171717] outline-none transition-all focus:border-[#686762] focus:ring-1 focus:ring-[#686762] disabled:opacity-50 dark:border-white/10 dark:bg-[#1E2025] dark:text-[#F1F0EC] dark:focus:border-[#A1A1A5]" 
                      value={member.role} 
                      disabled={changeRole.isPending}
                      aria-busy={changeRole.isPending && changeRole.variables?.memberId === member.membershipId}
                      onChange={(event) => changeRole.mutate({ memberId: member.membershipId, role: event.target.value as Exclude<Workspace["role"], "owner"> })}
                    >
                      {editableRoles.map((role) => <option key={role} value={role}>{role}</option>)}
                    </select>
                    {changeRole.isPending && changeRole.variables?.memberId === member.membershipId ? (
                      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">
                        <BugLoader variant="button" />
                      </span>
                    ) : (
                      <ChevronDown size={12} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#686762] dark:text-[#A1A1A5]" />
                    )}
                  </div>
                ) : (
                  <span className="rounded-lg border border-[#DCDAD4] px-3 py-1.5 text-xs font-medium capitalize text-[#686762] dark:border-white/10 dark:text-[#A1A1A5]">
                    {member.role}
                  </span>
                )}
                
                {canRemoveTarget(member) && (
                  <button
                    type="button"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#686762] transition-colors hover:bg-red-50 hover:text-red-600 dark:text-[#A1A1A5] dark:hover:bg-red-500/10 dark:hover:text-red-400"
                    aria-label={member.status === "invited"
                      ? `Revoke invitation for ${member.name}`
                      : `Remove ${member.name}`}
                    disabled={removeMember.isPending}
                    aria-busy={removeMember.isPending && removeMember.variables === member.membershipId}
                    onClick={() => setConfirmation({
                      title: member.status === "invited"
                        ? `Revoke invitation for ${member.name}?`
                        : `Remove ${member.name}?`,
                      description: member.status === "invited"
                        ? "This cancels the pending invitation before they can join."
                        : "This revokes their workspace access. Projects, bugs, comments, and shared history will be preserved.",
                      confirmLabel: member.status === "invited"
                        ? "Revoke invitation"
                        : "Remove member",
                      tone: "danger",
                      onConfirm: () => removeMember.mutate(member.membershipId),
                    })}
                  >
                    {removeMember.isPending && removeMember.variables === member.membershipId
                      ? <BugLoader variant="button" />
                      : <UserMinus size={16} />}
                  </button>
                )}
              </motion.li>
            ))}
          </motion.ul>
        )}
      </motion.section>
    </div>
  );
}