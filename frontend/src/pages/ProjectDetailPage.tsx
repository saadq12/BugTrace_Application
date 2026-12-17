import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArrowLeft, ExternalLink, Pencil, Calendar, Folder, Link as LinkIcon, Bug } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { motion, AnimatePresence } from "motion/react";

import ConfirmDialog from "../components/ui/ConfirmDialog";
import { archiveProject, getProject, updateProject } from "../services/projectService";
import { getApiErrorMessage } from "../lib/apiErrors";
import { useWorkspaceStore } from "../stores/workspaceStore";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/PageState";
import BugLoader from "../components/common/BugLoader";

const panelClass = "rounded-3xl border border-[#DCDAD4] bg-white/85 shadow-[0_8px_30px_rgb(0,0,0,0.04)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)]";

const fadeUp = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" as const } }
};

export default function ProjectDetailPage() {
  const { projectId = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const workspace = useWorkspaceStore((state) => state.currentWorkspace);
  
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [error, setError] = useState("");
  const [confirmArchive, setConfirmArchive] = useState(false);
  
  const canManage = workspace && ["owner", "manager"].includes(workspace.role);

  const query = useQuery({
    queryKey: ["project", workspace?._id, projectId],
    queryFn: () => getProject(workspace!._id, projectId),
    enabled: Boolean(workspace?._id && projectId),
  });
  
  const project = query.data?.data;

  useEffect(() => {
    if (!project) return;
    setName(project.name);
    setDescription(project.description);
    setProjectUrl(project.projectUrl);
  }, [project]);

  const saveMutation = useMutation({
    mutationFn: () =>
      updateProject(workspace!._id, projectId, {
        name: name.trim(),
        description: description.trim(),
        projectUrl: projectUrl.trim(),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["project", workspace?._id, projectId] }),
        queryClient.invalidateQueries({ queryKey: ["projects", workspace?._id] }),
        queryClient.invalidateQueries({ queryKey: ["all-bugs", workspace?._id] }),
      ]);
      setEditing(false);
      setError("");
    },
    onError: (mutationError) =>
      setError(getApiErrorMessage(mutationError, "Unable to save project changes.")),
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveProject(workspace!._id, projectId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["projects", workspace?._id] }),
        queryClient.invalidateQueries({ queryKey: ["all-bugs", workspace?._id] }),
      ]);
      queryClient.removeQueries({ queryKey: ["project", workspace?._id, projectId] });
      queryClient.removeQueries({ queryKey: ["bugs", workspace?._id, projectId] });
      navigate("/projects", { replace: true });
    },
    onError: (mutationError) =>
      setError(getApiErrorMessage(mutationError, "Unable to archive project.")),
  });

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Project name is required.");
      return;
    }
    saveMutation.mutate();
  };

  if (query.isLoading) return <LoadingState label="Loading project..." />;
  if (query.isError) {
    return <ErrorState message={getApiErrorMessage(query.error, "Unable to load project.")} onRetry={() => void query.refetch()} />;
  }
  if (!project) return <EmptyState title="Project unavailable" description="This project may have been archived or removed from the workspace." />;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-12">
      {/* Breadcrumb */}
      <motion.div initial="hidden" animate="visible" variants={fadeUp}>
        <Link to="/projects" className="inline-flex items-center gap-2 text-sm font-medium text-[#686762] transition-colors hover:text-[#171717] dark:text-[#A1A1A5] dark:hover:text-[#F1F0EC]">
          <ArrowLeft size={16} /> Back to Projects
        </Link>
      </motion.div>

      {/* Header */}
      <motion.header initial="hidden" animate="visible" variants={fadeUp} className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#686762] dark:text-[#A1A1A5]">Project Details</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#171717] dark:text-[#F1F0EC]">{project.name}</h1>
          <p className="mt-2 text-sm text-[#686762] dark:text-[#A1A1A5] max-w-2xl">{project.description || "No description provided."}</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/projects/${encodeURIComponent(project._id)}/bugs`} className="flex items-center gap-2 rounded-xl bg-[#171717] px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#2E2E32] dark:bg-[#F1F0EC] dark:text-[#0C0D0F] dark:hover:bg-white">
            <Bug size={16} /> Browse bugs
          </Link>
          
          {canManage && (
            <>
              <button 
                type="button" 
                className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all ${
                  editing 
                    ? "border-[#686762] bg-[#ECEAE3] text-[#171717] dark:border-[#A1A1A5] dark:bg-white/10 dark:text-[#F1F0EC]" 
                    : "border-[#DCDAD4] bg-white/60 text-[#171717] hover:bg-[#ECEAE3] dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:hover:bg-white/5"
                }`} 
                onClick={() => setEditing((value) => !value)}
              >
                <Pencil size={15} /> {editing ? "Cancel edit" : "Edit"}
              </button>
              
              <button
                type="button"
                className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-600 transition-all hover:bg-red-500/20 disabled:opacity-50 dark:border-red-500/30 dark:text-red-400"
                disabled={archiveMutation.isPending}
                aria-busy={archiveMutation.isPending}
                onClick={() => setConfirmArchive(true)}
              >
                {archiveMutation.isPending ? <BugLoader variant="button" /> : <Archive size={15} />}
                Archive
              </button>
            </>
          )}
        </div>
      </motion.header>

      {error && (
        <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-400">
          {error}
        </motion.p>
      )}

      <ConfirmDialog
        open={confirmArchive}
        title="Archive this project?"
        description="The project and its bug history will be preserved. Project routes will no longer be available to workspace members."
        confirmLabel="Archive project"
        onCancel={() => setConfirmArchive(false)}
        onConfirm={() => archiveMutation.mutate()}
        isPending={archiveMutation.isPending}
      />

      {/* Edit Form */}
      <AnimatePresence>
        {editing && canManage && (
          <motion.form 
            initial={{ opacity: 0, height: 0, overflow: "hidden" }}
            animate={{ opacity: 1, height: "auto", overflow: "visible" }}
            exit={{ opacity: 0, height: 0, overflow: "hidden" }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className={`grid gap-4 p-5 sm:grid-cols-2 sm:p-6 ${panelClass}`} 
            onSubmit={handleSave}
          >
            <div className="sm:col-span-2">
              <h2 className="text-lg font-semibold text-[#171717] dark:text-[#F1F0EC]">Edit Project</h2>
            </div>
            
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]" htmlFor="edit-project-name">Name</label>
              <input 
                id="edit-project-name" 
                className="w-full rounded-xl border border-[#DCDAD4] bg-white/60 px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10" 
                value={name} 
                onChange={(event) => setName(event.target.value)} 
                required 
                placeholder="Project name"
              />
            </div>
            
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]" htmlFor="edit-project-url">Project URL (optional)</label>
              <input 
                id="edit-project-url" 
                type="url" 
                className="w-full rounded-xl border border-[#DCDAD4] bg-white/60 px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10" 
                value={projectUrl} 
                onChange={(event) => setProjectUrl(event.target.value)} 
                placeholder="https://example.com"
              />
            </div>
            
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]" htmlFor="edit-project-description">Description</label>
              <textarea 
                id="edit-project-description" 
                className="w-full resize-y rounded-xl border border-[#DCDAD4] bg-white/60 px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10 min-h-[100px]" 
                value={description} 
                onChange={(event) => setDescription(event.target.value)} 
                rows={3} 
                placeholder="Project description"
              />
            </div>
            
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" disabled={saveMutation.isPending} aria-busy={saveMutation.isPending} className="flex items-center gap-2 rounded-xl bg-[#171717] px-6 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#2E2E32] disabled:opacity-60 dark:bg-[#F1F0EC] dark:text-[#0C0D0F] dark:hover:bg-white">
                {saveMutation.isPending && <BugLoader variant="button" />}
                {saveMutation.isPending ? "Saving..." : "Save changes"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Info Section */}
      <motion.section initial="hidden" animate="visible" variants={fadeUp} className={`p-5 sm:p-6 ${panelClass}`}>
        <h2 className="text-lg font-semibold text-[#171717] dark:text-[#F1F0EC]">Project Information</h2>
        
        <dl className="mt-5 grid gap-6 sm:grid-cols-2">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECEAE3] dark:bg-white/5">
              <Folder size={18} className="text-[#686762] dark:text-[#A1A1A5]" />
            </div>
            <div>
              <dt className="text-xs font-medium text-[#686762] dark:text-[#A1A1A5]">Status</dt>
              <dd className="mt-1">
                <span className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-bold uppercase tracking-wider ${
                  project.status === "active" 
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" 
                    : "bg-[#ECEAE3] text-[#686762] dark:bg-white/10 dark:text-[#A1A1A5]"
                }`}>
                  {project.status}
                </span>
              </dd>
            </div>
          </div>
          
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECEAE3] dark:bg-white/5">
              <Calendar size={18} className="text-[#686762] dark:text-[#A1A1A5]" />
            </div>
            <div>
              <dt className="text-xs font-medium text-[#686762] dark:text-[#A1A1A5]">Created</dt>
              <dd className="mt-1 text-sm font-medium text-[#171717] dark:text-[#F1F0EC]">
                <time dateTime={project.createdAt}>{new Date(project.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</time>
              </dd>
            </div>
          </div>
          
          <div className="flex items-start gap-3 sm:col-span-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECEAE3] dark:bg-white/5">
              <LinkIcon size={18} className="text-[#686762] dark:text-[#A1A1A5]" />
            </div>
            <div className="min-w-0 flex-1">
              <dt className="text-xs font-medium text-[#686762] dark:text-[#A1A1A5]">Project URL</dt>
              <dd className="mt-1 text-sm font-medium text-[#171717] dark:text-[#F1F0EC]">
                {project.projectUrl ? (
                  <a href={project.projectUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 break-all text-[#171717] hover:underline dark:text-[#F1F0EC]">
                    {project.projectUrl} <ExternalLink size={14} className="shrink-0" />
                  </a>
                ) : (
                  <span className="text-[#A1A1A5] dark:text-[#68686D]">No URL provided</span>
                )}
              </dd>
            </div>
          </div>
          
          <div className="flex items-start gap-3 sm:col-span-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECEAE3] dark:bg-white/5">
              <Bug size={18} className="text-[#686762] dark:text-[#A1A1A5]" />
            </div>
            <div>
              <dt className="text-xs font-medium text-[#686762] dark:text-[#A1A1A5]">Workspace</dt>
              <dd className="mt-1 text-sm font-medium text-[#171717] dark:text-[#F1F0EC]">{workspace?.name}</dd>
            </div>
          </div>
        </dl>
      </motion.section>
    </div>
  );
}