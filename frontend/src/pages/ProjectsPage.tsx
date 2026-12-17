import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, FolderKanban, Plus, Search, X } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { motion, AnimatePresence } from "motion/react";

import { createProject, getProjects } from "../services/projectService";
import { getApiErrorMessage } from "../lib/apiErrors";
import { useWorkspaceStore } from "../stores/workspaceStore";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/PageState";
import BugLoader from "../components/common/BugLoader";

const panelClass = "rounded-3xl border border-[#DCDAD4] bg-white/85 shadow-[0_8px_30px_rgb(0,0,0,0.04)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)]";

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } }
};

const fadeUp = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" as const } }
};

export default function ProjectsPage() {
  const queryClient = useQueryClient();
  const workspace = useWorkspaceStore((state) => state.currentWorkspace);
  const [searchParams] = useSearchParams();
  
  const [search, setSearch] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [formError, setFormError] = useState("");
  
  const canManage = workspace && ["owner", "manager"].includes(workspace.role);

  const query = useQuery({
    queryKey: ["projects", workspace?._id],
    queryFn: () => getProjects(workspace!._id),
    enabled: Boolean(workspace?._id),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createProject(workspace!._id, {
        name: name.trim(),
        description: description.trim(),
        projectUrl: projectUrl.trim(),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["projects", workspace?._id] });
      setName("");
      setDescription("");
      setProjectUrl("");
      setFormError("");
      setShowCreateForm(false);
    },
    onError: (error) =>
      setFormError(getApiErrorMessage(error, "Unable to create project.")),
  });

  const projects = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (query.data?.data ?? []).filter((project) =>
      `${project.name} ${project.description}`.toLowerCase().includes(needle),
    );
  }, [query.data, search]);

  const filter = searchParams.get("status")
    ? `status=${encodeURIComponent(searchParams.get("status")!)}`
    : searchParams.get("severity")
      ? `severity=${encodeURIComponent(searchParams.get("severity")!)}`
      : "";

  const submitCreateProject = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    if (!name.trim()) {
      setFormError("Project name is required.");
      return;
    }
    createMutation.mutate();
  };

  if (query.isLoading) return <LoadingState label="Loading projects..." />;
  if (query.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(query.error, "Unable to load projects.")}
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      
      {/* Header */}
      <motion.header initial="hidden" animate="visible" variants={fadeUp} className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#686762] dark:text-[#A1A1A5]">{workspace?.name}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#171717] dark:text-[#F1F0EC]">Projects</h1>
          <p className="mt-1 text-sm text-[#686762] dark:text-[#A1A1A5]">
            Browse the active projects in this workspace.
          </p>
        </div>
        
        {canManage && (
          <button 
            type="button" 
            onClick={() => setShowCreateForm((shown) => !shown)}
            className={`flex w-fit items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
              showCreateForm
                ? "border border-[#DCDAD4] bg-white/60 text-[#171717] hover:bg-[#ECEAE3] dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:hover:bg-white/5"
                : "bg-[#171717] text-white hover:bg-[#2E2E32] dark:bg-[#F1F0EC] dark:text-[#0C0D0F] dark:hover:bg-white"
            }`}
          >
            {showCreateForm ? <X size={17} /> : <Plus size={17} />}
            {showCreateForm ? "Cancel" : "New project"}
          </button>
        )}
      </motion.header>

      {/* Create Form Area */}
      <AnimatePresence>
        {showCreateForm && canManage && (
          <motion.section 
            initial={{ opacity: 0, height: 0, overflow: "hidden" }}
            animate={{ opacity: 1, height: "auto", overflow: "visible" }}
            exit={{ opacity: 0, height: 0, overflow: "hidden" }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className={`p-5 sm:p-6 ${panelClass}`}
          >
            <h2 className="text-lg font-semibold text-[#171717] dark:text-[#F1F0EC]">Create a project</h2>
            
            <form onSubmit={submitCreateProject} className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]" htmlFor="project-name">Project name</label>
                <input 
                  id="project-name" 
                  className="w-full rounded-xl border border-[#DCDAD4] bg-white/60 px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10" 
                  value={name} 
                  onChange={(event) => setName(event.target.value)} 
                  required 
                  maxLength={120} 
                  placeholder="e.g. Website Redesign"
                />
              </div>
              
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]" htmlFor="project-url">
                  Project URL <span className="font-normal text-[#686762] dark:text-[#A1A1A5]">(optional)</span>
                </label>
                <input 
                  id="project-url" 
                  type="url" 
                  className="w-full rounded-xl border border-[#DCDAD4] bg-white/60 px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10" 
                  value={projectUrl} 
                  onChange={(event) => setProjectUrl(event.target.value)} 
                  placeholder="https://example.com" 
                />
              </div>
              
              <div className="md:col-span-2">
                <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]" htmlFor="project-description">Description</label>
                <textarea 
                  id="project-description" 
                  className="w-full resize-y rounded-xl border border-[#DCDAD4] bg-white/60 px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10 min-h-[80px]" 
                  value={description} 
                  onChange={(event) => setDescription(event.target.value)} 
                  rows={2} 
                  placeholder="Briefly describe the project..."
                />
              </div>
              
              {formError && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} role="alert" className="md:col-span-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm text-red-600 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-400">
                  {formError}
                </motion.p>
              )}
              
              <div className="md:col-span-2 flex justify-end">
                <button type="submit" disabled={createMutation.isPending} aria-busy={createMutation.isPending} className="flex items-center gap-2 rounded-xl bg-[#171717] px-6 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#2E2E32] disabled:opacity-60 dark:bg-[#F1F0EC] dark:text-[#0C0D0F] dark:hover:bg-white">
                  {createMutation.isPending && <BugLoader variant="button" />}
                  {createMutation.isPending ? "Creating..." : "Create project"}
                </button>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Search Bar */}
      <motion.div initial="hidden" animate="visible" variants={fadeUp} className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E8E93] dark:text-[#68686D]" size={17} />
        <label className="sr-only" htmlFor="project-search">Search projects</label>
        <input 
          id="project-search" 
          className="w-full rounded-xl border border-[#DCDAD4] bg-white/60 py-2.5 pl-10 pr-4 text-sm outline-none transition-all placeholder:text-[#A1A1A5] focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:placeholder:text-[#68686D] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10" 
          value={search} 
          onChange={(event) => setSearch(event.target.value)} 
          placeholder="Search projects..." 
        />
      </motion.div>

      {/* Projects Grid */}
      {projects.length === 0 ? (
        <motion.div initial="hidden" animate="visible" variants={fadeUp}>
          <EmptyState
            title={query.data?.data.length ? "No matching projects" : "No active projects"}
            description={query.data?.data.length ? "Try a different search term." : canManage ? "Create a project to start tracking bugs." : "A workspace owner or manager can create a project."}
          />
        </motion.div>
      ) : (
        <motion.div 
          initial="hidden" 
          animate="visible" 
          variants={staggerContainer} 
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {projects.map((project) => (
            <motion.article 
              key={project._id} 
              variants={fadeUp}
              whileHover={{ y: -4 }}
              className={`group flex min-h-[220px] flex-col p-5 transition-all hover:shadow-lg ${panelClass}`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ECEAE3] transition-colors group-hover:bg-[#E5E3DC] dark:bg-white/5 dark:group-hover:bg-white/10">
                  <FolderKanban size={18} className="text-[#171717] dark:text-[#F1F0EC]" />
                </span>
                <span className="inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Active
                </span>
              </div>
              
              <h2 className="mt-4 truncate text-lg font-semibold text-[#171717] dark:text-[#F1F0EC]">{project.name}</h2>
              <p className="mt-1 line-clamp-2 min-h-[40px] text-sm text-[#686762] dark:text-[#A1A1A5]">
                {project.description || "No description provided."}
              </p>
              
              {project.projectUrl && (
                <a className="mt-2 inline-flex max-w-full items-center gap-1 truncate text-xs font-medium text-[#686762] hover:text-[#171717] hover:underline dark:text-[#A1A1A5] dark:hover:text-[#F1F0EC]" href={project.projectUrl} target="_blank" rel="noreferrer">
                  {project.projectUrl}
                </a>
              )}
              
              <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#DCDAD4] pt-4 dark:border-white/10">
                <Link 
                  to={`/projects/${encodeURIComponent(project._id)}`} 
                  className="text-xs font-semibold text-[#686762] transition-colors hover:text-[#171717] hover:underline dark:text-[#A1A1A5] dark:hover:text-[#F1F0EC]"
                >
                  Details
                </Link>
                <Link 
                  to={`/projects/${encodeURIComponent(project._id)}/bugs${filter ? `?${filter}` : ""}`} 
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#ECEAE3] px-3 py-1.5 text-xs font-semibold text-[#171717] transition-all hover:bg-[#E5E3DC] dark:bg-white/10 dark:text-[#F1F0EC] dark:hover:bg-white/15"
                >
                  View bugs <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </motion.article>
          ))}
        </motion.div>
      )}
    </div>
  );
}