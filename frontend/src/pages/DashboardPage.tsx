import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Bug, CheckCircle2, CircleDot, ShieldAlert, Clock, LayoutDashboard, Activity } from "lucide-react";
import { Link } from "react-router";
import { motion } from "motion/react";

import BugBadge from "../components/bugs/BugBadge";
import { getDashboard } from "../services/dashboardService";
import { getApiErrorMessage } from "../lib/apiErrors";
import { useWorkspaceStore } from "../stores/workspaceStore";
import { ErrorState, LoadingState, EmptyState } from "../components/ui/PageState";
import { BUG_SEVERITIES, BUG_STATUSES, type BugSeverity, type BugStatus } from "../types/bug";

const labelize = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function DashboardPage() {
  const workspace = useWorkspaceStore((state) => state.currentWorkspace);
  const query = useQuery({
    queryKey: ["dashboard", workspace?._id],
    queryFn: () => getDashboard(workspace!._id),
    enabled: Boolean(workspace?._id),
  });

  if (query.isLoading) return <LoadingState label="Loading dashboard..." />;
  if (query.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(query.error, "Dashboard data is unavailable.")}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (!query.data) return <EmptyState title="No dashboard data" description="Try refreshing the workspace data." />;

  const dashboard = query.data.data;
  const resolutionRate = dashboard.totalBugs === 0 ? 0 : Math.round((dashboard.resolvedBugs / dashboard.totalBugs) * 100);

  // Staggered animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } }
  };

  return (
    <motion.div 
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6 max-w-7xl mx-auto"
    >
      {/* Header */}
      <motion.header variants={itemVariants} className="flex flex-wrap items-end justify-between gap-4 mb-2">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#171717] text-white dark:bg-[#F1F0EC] dark:text-[#0C0D0F]">
              <LayoutDashboard size={14} />
            </span>
            <p className="text-xs font-semibold tracking-wider uppercase text-[#686762] dark:text-[#A1A1A5]">Workspace Overview</p>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[#171717] dark:text-[#F1F0EC]">{workspace?.name}</h1>
        </div>
        <Link to="/projects" className="group inline-flex items-center gap-2 rounded-xl border border-[#DCDAD4] bg-white/85 px-4 py-2.5 text-sm font-medium text-[#171717] shadow-sm transition-all hover:bg-[#F4F3EF] dark:border-white/[0.09] dark:bg-[#121316]/85 dark:text-[#F1F0EC] dark:hover:bg-white/10">
          Browse projects 
          <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
        </Link>
      </motion.header>

      {/* Top Row: 3 Cards */}
      <div className="grid gap-4 lg:grid-cols-3">
        
        {/* Card 1: Gauge Chart */}
        <motion.article variants={itemVariants} className="rounded-3xl border border-[#DCDAD4] bg-white/85 p-6 shadow-[0_10px_40px_rgba(0,0,0,0.03)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_10px_40px_rgba(0,0,0,0.2)]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-semibold text-[#2C2C2E] dark:text-[#D4D4D8]">Resolution Rate</h3>
            <span className="text-xs font-medium text-[#686762] dark:text-[#A1A1A5] bg-[#ECEAE3] dark:bg-white/5 px-2 py-1 rounded-md">
              {resolutionRate}% Complete
            </span>
          </div>
          <div className="relative flex justify-center items-center h-32">
            <svg viewBox="0 0 100 50" className="w-full max-w-[200px]">
              {/* Background track */}
              <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" className="text-[#ECEAE3] dark:text-white/10" />
              {/* Animated progress track */}
              <motion.path 
                d="M 10 50 A 40 40 0 0 1 90 50" 
                fill="none" 
                stroke="currentColor" 
                strokeWidth="8" 
                strokeLinecap="round" 
                className="text-[#171717] dark:text-[#F1F0EC]"
                initial={{ strokeDasharray: "0 150" }}
                animate={{ strokeDasharray: `${(resolutionRate / 100) * 125.6} 150` }}
                transition={{ duration: 1.5, ease: "easeOut", delay: 0.5 }}
              />
            </svg>
            <div className="absolute flex flex-col items-center mt-8">
              <span className="text-3xl font-bold text-[#171717] dark:text-[#F1F0EC]">{dashboard.resolvedBugs}</span>
              <span className="text-[10px] uppercase tracking-widest text-[#686762] dark:text-[#A1A1A5]">Resolved</span>
            </div>
          </div>
        </motion.article>

        {/* Card 2: Workflow Steps */}
        <motion.article variants={itemVariants} className="rounded-3xl border border-[#DCDAD4] bg-white/85 p-6 shadow-[0_10px_40px_rgba(0,0,0,0.03)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_10px_40px_rgba(0,0,0,0.2)] lg:col-span-1">
          <h3 className="text-sm font-semibold text-[#2C2C2E] dark:text-[#D4D4D8] mb-6">Bug Workflow Status</h3>
          <div className="flex items-center justify-between relative mt-2">
            {/* Connecting line */}
            <div className="absolute top-4 left-4 right-4 h-0.5 bg-[#ECEAE3] dark:bg-white/10 -z-10" />
            
            {/* Steps - Mapping to fixed statuses */}
            {[
              { label: "Open", icon: CircleDot, match: "new" },
              { label: "In Progress", icon: Clock, match: "in_progress" },
              { label: "Awaiting QA", icon: ShieldAlert, match: "fixed" },
              { label: "Resolved", icon: CheckCircle2, match: "closed" },
            ].map((step) => {
              const count = dashboard.bugsByStatus.find(s => s._id === step.match)?.count || 0;
              const isActive = count > 0;
              return (
                <div key={step.label} className="flex flex-col items-center gap-2 relative z-10 w-16">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors ${isActive ? 'border-[#171717] bg-white text-[#171717] dark:border-[#F1F0EC] dark:bg-[#121316] dark:text-[#F1F0EC]' : 'border-[#DCDAD4] bg-[#F4F3EF] text-[#A1A1A5] dark:border-white/10 dark:bg-[#1E2025] dark:text-[#68686D]'}`}>
                    <step.icon size={14} />
                  </div>
                  <span className="text-[10px] font-medium text-center leading-tight text-[#686762] dark:text-[#A1A1A5]">{step.label}</span>
                  <span className={`text-xs font-bold ${isActive ? 'text-[#171717] dark:text-[#F1F0EC]' : 'text-[#A1A1A5] dark:text-[#68686D]'}`}>{count}</span>
                </div>
              );
            })}
          </div>
        </motion.article>

        {/* Card 3: Big Metric */}
        <motion.article variants={itemVariants} className="rounded-3xl border border-[#DCDAD4] bg-white/85 p-6 shadow-[0_10px_40px_rgba(0,0,0,0.03)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_10px_40px_rgba(0,0,0,0.2)]">
          <h3 className="text-sm font-semibold text-[#2C2C2E] dark:text-[#D4D4D8] mb-6">Active Issues</h3>
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECEAE3] dark:bg-white/5">
              <Bug size={28} className="text-[#171717] dark:text-[#F1F0EC]" />
            </div>
            <div>
              <p className="text-3xl font-bold text-[#171717] dark:text-[#F1F0EC]">{dashboard.openBugs}</p>
              <p className="text-sm text-[#686762] dark:text-[#A1A1A5]">Open bugs requiring attention</p>
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-[#DCDAD4] dark:border-white/10 flex justify-between items-center">
            <span className="text-xs text-[#686762] dark:text-[#A1A1A5]">Total in workspace</span>
            <p className="text-sm font-semibold text-[#171717] dark:text-[#F1F0EC]">{dashboard.totalBugs}</p>
          </div>
        </motion.article>
      </div>

      {/* Bottom Row: 3 Cards */}
      <div className="grid gap-4 lg:grid-cols-3">
        
        {/* Card 4: Severity (Progress Bars) */}
        <motion.article variants={itemVariants} className="rounded-3xl border border-[#DCDAD4] bg-white/85 p-6 shadow-[0_10px_40px_rgba(0,0,0,0.03)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_10px_40px_rgba(0,0,0,0.2)]">
          <h3 className="text-sm font-semibold text-[#2C2C2E] dark:text-[#D4D4D8] mb-6">Bugs by Severity</h3>
          {dashboard.bugsBySeverity.length === 0 ? (
            <p className="text-sm text-[#686762] dark:text-[#A1A1A5]">No data available.</p>
          ) : (
            <div className="space-y-4">
              {dashboard.bugsBySeverity.map((row) => {
                const total = dashboard.bugsBySeverity.reduce((acc, curr) => acc + curr.count, 0);
                const percent = total === 0 ? 0 : (row.count / total) * 100;
                return (
                  <div key={row._id}>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="font-medium text-[#2C2C2E] dark:text-[#D4D4D8]">
                        <BreakdownBadge filter="severity" value={row._id} />
                      </span>
                      <span className="font-semibold text-[#171717] dark:text-[#F1F0EC]">{row.count}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#ECEAE3] dark:bg-white/10">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${percent}%` }}
                        transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
                        className="h-full rounded-full bg-[#171717] dark:bg-[#F1F0EC]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.article>

        {/* Card 5: Status (Bar Chart Style) */}
        <motion.article variants={itemVariants} className="rounded-3xl border border-[#DCDAD4] bg-white/85 p-6 shadow-[0_10px_40px_rgba(0,0,0,0.03)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_10px_40px_rgba(0,0,0,0.2)]">
          <h3 className="text-sm font-semibold text-[#2C2C2E] dark:text-[#D4D4D8] mb-6">Bugs by Status</h3>
          {dashboard.bugsByStatus.length === 0 ? (
            <p className="text-sm text-[#686762] dark:text-[#A1A1A5]">No data available.</p>
          ) : (
            <div className="flex items-end justify-between h-36 gap-2 mt-4">
              {dashboard.bugsByStatus.map((row, i) => {
                const maxCount = Math.max(...dashboard.bugsByStatus.map(s => s.count));
                const heightPercent = maxCount === 0 ? 0 : (row.count / maxCount) * 100;
                return (
                  <Link
                    key={row._id}
                    to={`/projects?status=${encodeURIComponent(row._id)}`}
                    aria-label={`${labelize(row._id)} ${row.count}`}
                    className="flex flex-col items-center flex-1 gap-2 group"
                  >
                    <span className="text-[10px] font-bold text-[#171717] dark:text-[#F1F0EC] opacity-0 group-hover:opacity-100 transition-opacity">
                      {row.count}
                    </span>
                    <motion.div 
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.max(heightPercent, 5)}%` }} // min 5% for visibility
                      transition={{ duration: 0.8, ease: "easeOut", delay: 0.1 * i }}
                      className="w-full max-w-[40px] rounded-t-lg bg-[#171717] dark:bg-[#F1F0EC] hover:bg-[#2E2E32] dark:hover:bg-white transition-colors cursor-pointer relative"
                    >
                      <div className="absolute -top-1 left-0 right-0 h-1 bg-white/20 rounded-t-lg" />
                    </motion.div>
                    <span className="text-[9px] font-medium text-center text-[#686762] dark:text-[#A1A1A5] truncate w-full" title={labelize(row._id)}>
                      {labelize(row._id).split(" ")[0]}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </motion.article>

        {/* Card 6: Developer Workload (List) */}
        <motion.article variants={itemVariants} className="rounded-3xl border border-[#DCDAD4] bg-white/85 p-6 shadow-[0_10px_40px_rgba(0,0,0,0.03)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_10px_40px_rgba(0,0,0,0.2)]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#2C2C2E] dark:text-[#D4D4D8]">Developer Workload</h3>
            <Activity size={16} className="text-[#686762] dark:text-[#A1A1A5]" />
          </div>
          {dashboard.bugsByAssignee.length === 0 ? (
            <p className="text-sm text-[#686762] dark:text-[#A1A1A5]">No assigned bugs in this workspace.</p>
          ) : (
            <ul className="divide-y divide-[#DCDAD4] dark:divide-white/10">
              {dashboard.bugsByAssignee.slice(0, 4).map((developer) => (
                <li key={developer.developerId} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#ECEAE3] dark:bg-white/5 text-[10px] font-bold text-[#171717] dark:text-[#F1F0EC]">
                      {developer.developerName.charAt(0)}
                    </div>
                    <span className="truncate text-sm font-medium text-[#171717] dark:text-[#F1F0EC]">{developer.developerName}</span>
                  </div>
                  <span className="inline-flex items-center rounded-md bg-[#ECEAE3] px-2 py-1 text-xs font-semibold text-[#171717] dark:bg-white/10 dark:text-[#F1F0EC]">
                    {developer.totalAssigned} bugs
                  </span>
                </li>
              ))}
            </ul>
          )}
          {dashboard.bugsByAssignee.length > 4 && (
            <div className="mt-3 text-center">
              <Link to="/projects" className="text-xs font-medium text-[#686762] hover:text-[#171717] dark:text-[#A1A1A5] dark:hover:text-[#F1F0EC]">
                View all developers →
              </Link>
            </div>
          )}
        </motion.article>

      </div>
    </motion.div>
  );
}

function BreakdownBadge({ filter, value }: { filter: "status" | "severity"; value: string }) {
  if (filter === "status" && BUG_STATUSES.includes(value as BugStatus)) {
    return <BugBadge kind="status" value={value as BugStatus} />;
  }
  if (filter === "severity" && BUG_SEVERITIES.includes(value as BugSeverity)) {
    return <BugBadge kind="severity" value={value as BugSeverity} />;
  }
  return <span className="badge-neutral">{labelize(value)}</span>;
}