import { useMemo, useState, type FormEvent } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Link } from "react-router";
import { motion } from "motion/react";

import BugBadge from "../components/bugs/BugBadge";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/PageState";
import { getApiErrorMessage } from "../lib/apiErrors";
import { getWorkspaceBugs } from "../services/bugService";
import { useWorkspaceStore } from "../stores/workspaceStore";
import BugLoader from "../components/common/BugLoader";
import {
  BUG_PRIORITIES,
  BUG_SEVERITIES,
  BUG_STATUSES,
  type BugListFilters,
} from "../types/bug";

const labelize = (value: string) => value.replaceAll("_", " ");
const panelClass =
  "rounded-3xl border border-[#DCDAD4] bg-white/85 shadow-[0_8px_30px_rgb(0,0,0,0.04)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)]";
const inputClass =
  "w-full rounded-xl border border-[#DCDAD4] bg-white/60 px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10";

const projectIdOf = (project: string | { _id: string; name: string }) =>
  typeof project === "string" ? project : project._id;

export default function AllBugsPage() {
  const workspace = useWorkspaceStore((state) => state.currentWorkspace);
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState<BugListFilters>({
    search: "",
    status: "",
    severity: "",
    priority: "",
    page: 1,
    limit: 10,
  });

  const query = useQuery({
    queryKey: ["all-bugs", workspace?._id, filters],
    queryFn: () => getWorkspaceBugs(workspace!._id, filters),
    enabled: Boolean(workspace?._id),
    placeholderData: keepPreviousData,
  });
  const bugs = useMemo(() => query.data?.data ?? [], [query.data]);

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters((current) => ({ ...current, search: searchInput.trim(), page: 1 }));
  };

  const updateStatus = (value: string) => {
    const status = BUG_STATUSES.find((candidate) => candidate === value) ?? "";
    setFilters((current) => ({ ...current, status, page: 1 }));
  };
  const updateSeverity = (value: string) => {
    const severity = BUG_SEVERITIES.find((candidate) => candidate === value) ?? "";
    setFilters((current) => ({ ...current, severity, page: 1 }));
  };
  const updatePriority = (value: string) => {
    const priority = BUG_PRIORITIES.find((candidate) => candidate === value) ?? "";
    setFilters((current) => ({ ...current, priority, page: 1 }));
  };

  if (query.isLoading) return <LoadingState label="Loading workspace bugs..." />;
  if (query.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(query.error, "Unable to load workspace bugs.")}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (!query.data) {
    return <EmptyState title="Bugs unavailable" description="Workspace bugs could not be loaded." />;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <motion.header
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-2"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-[#686762] dark:text-[#A1A1A5]">
          {workspace?.name}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-[#171717] dark:text-[#F1F0EC]">
          All Bugs
        </h1>
        <p className="text-sm text-[#686762] dark:text-[#A1A1A5]">
          Bugs from active projects in this workspace.
        </p>
      </motion.header>

      <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E8E93] dark:text-[#68686D]"
          />
          <label htmlFor="all-bugs-search" className="sr-only">Search bug titles</label>
          <input
            id="all-bugs-search"
            className={`${inputClass} pl-10`}
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search bugs..."
            maxLength={100}
          />
        </div>
        <label className="sr-only" htmlFor="all-bugs-status">Status</label>
        <select
          id="all-bugs-status"
          className={`${inputClass} capitalize`}
          value={filters.status ?? ""}
          onChange={(event) => updateStatus(event.target.value)}
        >
          <option value="">All statuses</option>
          {BUG_STATUSES.map((status) => (
            <option key={status} value={status}>{labelize(status)}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="all-bugs-severity">Severity</label>
        <select
          id="all-bugs-severity"
          className={`${inputClass} capitalize`}
          value={filters.severity ?? ""}
          onChange={(event) => updateSeverity(event.target.value)}
        >
          <option value="">All severities</option>
          {BUG_SEVERITIES.map((severity) => (
            <option key={severity} value={severity}>{severity}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="all-bugs-priority">Priority</label>
        <select
          id="all-bugs-priority"
          className={`${inputClass} capitalize`}
          value={filters.priority ?? ""}
          onChange={(event) => updatePriority(event.target.value)}
        >
          <option value="">All priorities</option>
          {BUG_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>{priority}</option>
          ))}
        </select>
        <button
          type="submit"
          disabled={query.isFetching}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#171717] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2E2E32] disabled:opacity-60 dark:bg-[#F1F0EC] dark:text-[#0C0D0F]"
        >
          {query.isFetching && <BugLoader variant="button" />}
          {query.isFetching ? "Searching..." : "Search"}
        </button>
      </form>

      {bugs.length === 0 ? (
        <EmptyState
          title={filters.search || filters.status || filters.severity || filters.priority
            ? "No bugs match these filters"
            : "No bugs reported"}
          description="Adjust the filters or report a bug from a project."
        />
      ) : (
        <section className={`overflow-hidden ${panelClass}`}>
          <ul className="divide-y divide-[#DCDAD4] dark:divide-white/10">
            {bugs.map((bug) => {
              const projectId = projectIdOf(bug.project);
              const projectName = typeof bug.project === "string" ? "Project" : bug.project.name;
              return (
                <li key={bug._id}>
                  <Link
                    to={`/projects/${encodeURIComponent(projectId)}/bugs/${encodeURIComponent(bug._id)}`}
                    className="block p-4 transition-colors hover:bg-[#F4F3EF]/70 dark:hover:bg-white/5 sm:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold tracking-wider text-[#686762] dark:text-[#A1A1A5]">
                          {bug.reference} · {projectName}
                        </p>
                        <h2 className="mt-1 truncate text-base font-semibold text-[#171717] dark:text-[#F1F0EC]">
                          {bug.title}
                        </h2>
                        <p className="mt-1 line-clamp-2 text-sm text-[#686762] dark:text-[#A1A1A5]">
                          {bug.description}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <BugBadge kind="status" value={bug.status} />
                        <BugBadge kind="severity" value={bug.severity} />
                        <BugBadge kind="priority" value={bug.priority} />
                      </div>
                    </div>
                    <p className="mt-3 text-xs text-[#686762] dark:text-[#A1A1A5]">
                      Reported {new Date(bug.createdAt).toLocaleDateString()}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center justify-between border-t border-[#DCDAD4] px-4 py-3 dark:border-white/10 sm:px-5">
            <p className="text-xs font-medium text-[#686762] dark:text-[#A1A1A5]">
              Page {query.data.pagination.currentPage} of {Math.max(query.data.pagination.totalPages, 1)}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Previous page"
                disabled={!query.data.pagination.hasPrevPage || query.isFetching}
                onClick={() => setFilters((current) => ({ ...current, page: (current.page ?? 1) - 1 }))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCDAD4] disabled:opacity-40 dark:border-white/10"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                aria-label="Next page"
                disabled={!query.data.pagination.hasNextPage || query.isFetching}
                onClick={() => setFilters((current) => ({ ...current, page: (current.page ?? 1) + 1 }))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCDAD4] disabled:opacity-40 dark:border-white/10"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
