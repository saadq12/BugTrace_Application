import { useMemo, useState, type FormEvent } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { ArrowLeft, ChevronLeft, ChevronRight, Plus, Search, ChevronDown, Loader2 } from "lucide-react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { motion } from "motion/react";

import BugCreateForm from "../components/bugs/BugCreateForm";
import BugBadge from "../components/bugs/BugBadge";
import { ErrorState, LoadingState, EmptyState } from "../components/ui/PageState";
import { getApiErrorMessage } from "../lib/apiErrors";
import { getBugs } from "../services/bugService";
import { getProject } from "../services/projectService";
import { useWorkspaceStore } from "../stores/workspaceStore";
import { BUG_STATUSES, type BugListFilters } from "../types/bug";

const labelize = (value: string) => value.replaceAll("_", " ");

const fadeUp = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" as const } }
};

export default function ProjectBugsPage() {
  const { projectId = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const workspace = useWorkspaceStore((state) => state.currentWorkspace);
  const createMode = location.pathname.endsWith("/new");
  
  const initialStatus = BUG_STATUSES.find(
    (status) => status === searchParams.get("status"),
  ) ?? "";

  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState<BugListFilters>(() => ({
    search: "",
    status: initialStatus,
    severity: "",
    priority: "",
    page: 1,
    limit: 10,
  }));

  const projectQuery = useQuery({
    queryKey: ["project", workspace?._id, projectId],
    queryFn: () => getProject(workspace!._id, projectId),
    enabled: Boolean(workspace?._id && projectId),
  });
  
  const bugQuery = useQuery({
    queryKey: ["bugs", workspace?._id, projectId, filters],
    queryFn: () => getBugs(workspace!._id, projectId, filters),
    enabled: Boolean(workspace?._id && projectId),
    placeholderData: keepPreviousData, // Keeps old data visible while fetching new data
  });

  const project = projectQuery.data?.data;
  const bugs = useMemo(() => bugQuery.data?.data ?? [], [bugQuery.data]);

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters((current) => ({ ...current, search: searchInput.trim(), page: 1 }));
  };

  const updateFilter = (key: "status", value: BugListFilters["status"]) => {
    setFilters((current) => ({ ...current, [key]: value, page: 1 }));
  };

  // Show full loading ONLY on initial load
  if (projectQuery.isLoading || (bugQuery.isLoading && !bugQuery.data)) {
    return <LoadingState label="Loading project bugs..." />;
  }

  if (projectQuery.isError) {
    return <ErrorState message={getApiErrorMessage(projectQuery.error, "Unable to load project.")} onRetry={() => void projectQuery.refetch()} />;
  }
  if (bugQuery.isError) {
    return <ErrorState message={getApiErrorMessage(bugQuery.error, "Unable to load bugs.")} onRetry={() => void bugQuery.refetch()} />;
  }
  if (!project || !bugQuery.data) {
    return <EmptyState title="Project unavailable" description="This project may have been archived or removed." />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-12">
      {/* Breadcrumb */}
      <motion.div initial="hidden" animate="visible" variants={fadeUp}>
        <Link to={`/projects/${encodeURIComponent(projectId)}`} className="inline-flex items-center gap-2 text-sm font-medium text-[#686762] transition-colors hover:text-[#171717] dark:text-[#A1A1A5] dark:hover:text-[#F1F0EC]">
          <ArrowLeft size={16} /> {project.name}
        </Link>
      </motion.div>

      {/* Header */}
      <motion.div initial="hidden" animate="visible" variants={fadeUp} className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#686762] dark:text-[#A1A1A5]">{project.name}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#171717] dark:text-[#F1F0EC]">Bugs</h1>
          <p className="mt-1 text-sm text-[#686762] dark:text-[#A1A1A5]">
            <span aria-live="polite">{bugQuery.data.pagination.totalBugs} total in this project</span>
          </p>
        </div>
        <Link to={`/projects/${encodeURIComponent(projectId)}/bugs/new`} className="group flex w-fit items-center gap-2 rounded-xl bg-[#171717] px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#2E2E32] hover:shadow-md dark:bg-[#F1F0EC] dark:text-[#0C0D0F] dark:hover:bg-white">
          <Plus size={17} className="transition-transform group-hover:scale-110" /> Report a bug
        </Link>
      </motion.div>

      {/* Create Form Area */}
      {createMode && workspace && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="rounded-2xl border border-[#DCDAD4] bg-white/60 p-4 dark:border-white/10 dark:bg-[#121316]/60 sm:p-6">
          <BugCreateForm
            workspaceId={workspace._id}
            projectId={projectId}
            onCancel={() => navigate(`/projects/${encodeURIComponent(projectId)}/bugs`)}
          />
        </motion.div>
      )}

      {/* Simplified Filter Bar */}
      <motion.form initial="hidden" animate="visible" variants={fadeUp} onSubmit={applyFilters} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E8E93] dark:text-[#68686D]" />
          <label htmlFor="bug-search" className="sr-only">Search bug titles</label>
          <input 
            id="bug-search" 
            className="w-full rounded-xl border border-[#DCDAD4] bg-white/60 py-2.5 pl-10 pr-4 text-sm outline-none transition-all placeholder:text-[#A1A1A5] focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:placeholder:text-[#68686D] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10" 
            value={searchInput} 
            onChange={(event) => setSearchInput(event.target.value)} 
            placeholder="Search bugs..." 
            maxLength={100} 
          />
        </div>
        
        <div className="relative min-w-[160px]">
          <label htmlFor="bug-status" className="sr-only">Status</label>
          <select 
            id="bug-status" 
            className="w-full appearance-none rounded-xl border border-[#DCDAD4] bg-white/60 py-2.5 pl-3 pr-9 text-sm font-medium capitalize text-[#171717] outline-none transition-all focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10" 
            value={filters.status ?? ""} 
            onChange={(event) => updateFilter("status", event.target.value as BugListFilters["status"])}
          >
            <option value="">All statuses</option>
            {BUG_STATUSES.map((option) => <option key={option} value={option}>{labelize(option)}</option>)}
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#686762] dark:text-[#A1A1A5]" />
        </div>

        <button 
          type="submit" 
          disabled={bugQuery.isFetching}
          className="flex items-center justify-center gap-2 rounded-xl border border-[#DCDAD4] bg-[#ECEAE3] px-5 py-2.5 text-sm font-semibold text-[#171717] transition-all hover:bg-[#E5E3DC] hover:shadow-sm disabled:opacity-70 dark:border-white/10 dark:bg-white/10 dark:text-[#F1F0EC] dark:hover:bg-white/15 min-w-[100px]"
        >
          {bugQuery.isFetching ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              <span>Loading</span>
            </>
          ) : (
            "Search"
          )}
        </button>
      </motion.form>

      {/* Bug List - Clean Flat Layout */}
      {bugs.length === 0 ? (
        <motion.div initial="hidden" animate="visible" variants={fadeUp}>
          <EmptyState
            title={filters.search || filters.status ? "No bugs match these filters" : "No bugs reported"}
            description="Adjust the filters or report a bug to start tracking issues."
          />
        </motion.div>
      ) : (
        <motion.div 
          initial="hidden" 
          animate="visible" 
          variants={fadeUp} 
          className="overflow-hidden rounded-2xl border border-[#DCDAD4] bg-white/40 shadow-sm dark:border-white/10 dark:bg-[#121316]/40"
        >
          <ul className="divide-y divide-[#DCDAD4] dark:divide-white/10">
            {bugs.map((bug) => (
              <li key={bug._id}>
                <Link 
                  to={`/projects/${encodeURIComponent(projectId)}/bugs/${encodeURIComponent(bug._id)}`} 
                  className="group block p-4 transition-all duration-200 hover:bg-white/80 hover:shadow-[inset_0_0_0_1px_rgba(0,0,0,0.02)] dark:hover:bg-white/5 sm:p-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold tracking-wider text-[#686762] dark:text-[#A1A1A5]">{bug.reference}</p>
                      <h2 className="mt-1 truncate text-base font-semibold text-[#171717] transition-colors group-hover:text-black dark:text-[#F1F0EC] dark:group-hover:text-white">
                        {bug.title}
                      </h2>
                      <p className="mt-1 line-clamp-2 text-sm text-[#686762] dark:text-[#A1A1A5]">{bug.description}</p>
                    </div>
                    
                    <div className="flex shrink-0 flex-wrap gap-1.5 sm:gap-2">
                      <BugBadge kind="status" value={bug.status} />
                      <BugBadge kind="severity" value={bug.severity} />
                      <BugBadge kind="priority" value={bug.priority} />
                    </div>
                  </div>
                  
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#686762] dark:text-[#A1A1A5]">
                    <span>Reported {new Date(bug.createdAt).toLocaleDateString()}</span>
                    <span className="hidden sm:inline">•</span>
                    <span className="truncate">Assignee: <span className="font-medium text-[#171717] dark:text-[#F1F0EC]">{typeof bug.assignee === "object" && bug.assignee ? bug.assignee.name : "Unassigned"}</span></span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          
          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-[#DCDAD4] bg-white/40 px-4 py-3 dark:border-white/10 dark:bg-[#121316]/40 sm:px-5">
            <p className="text-xs font-medium text-[#686762] dark:text-[#A1A1A5]">
              Page {bugQuery.data.pagination.currentPage} of {Math.max(bugQuery.data.pagination.totalPages, 1)}
            </p>
            <div className="flex gap-2">
              <button 
                type="button" 
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCDAD4] bg-white text-[#171717] transition-colors hover:bg-[#ECEAE3] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-[#1E2025] dark:text-[#F1F0EC] dark:hover:bg-white/10" 
                aria-label="Previous page" 
                disabled={!bugQuery.data.pagination.hasPrevPage || bugQuery.isFetching} 
                onClick={() => setFilters((current) => ({ ...current, page: (current.page ?? 1) - 1 }))}
              >
                <ChevronLeft size={18} />
              </button>
              <button 
                type="button" 
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCDAD4] bg-white text-[#171717] transition-colors hover:bg-[#ECEAE3] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-[#1E2025] dark:text-[#F1F0EC] dark:hover:bg-white/10" 
                aria-label="Next page" 
                disabled={!bugQuery.data.pagination.hasNextPage || bugQuery.isFetching} 
                onClick={() => setFilters((current) => ({ ...current, page: (current.page ?? 1) + 1 }))}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}