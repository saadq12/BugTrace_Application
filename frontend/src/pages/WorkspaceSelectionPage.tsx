import { useEffect, useMemo } from "react";
import { ArrowRight, Plus, Users, CheckCircle2, LayoutGrid, Crown, ShieldCheck, Bug, Code2, Sparkles } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { motion } from "motion/react";

import { getMyWorkspaces } from "../services/workspaceService";
import { useAuthStore } from "../stores/authStore";
import { useWorkspaceStore } from "../stores/workspaceStore";
import { LoadingState, ErrorState } from "../components/ui/PageState";

const fadeUp = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" as const } }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } }
};

// Map roles to their visual identity
const roleConfig = {
  owner: { icon: Crown, color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-500/10" },
  manager: { icon: ShieldCheck, color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-500/10" },
  qa: { icon: Bug, color: "text-purple-600 dark:text-purple-400", bg: "bg-purple-500/10" },
  developer: { icon: Code2, color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-500/10" },
} as const;

export default function WorkspaceSelectionPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const setCurrentWorkspace = useWorkspaceStore((state) => state.setCurrentWorkspace);
  const setAvailableWorkspaces = useWorkspaceStore((state) => state.setAvailableWorkspaces);
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace);
  
  const query = useQuery({
    queryKey: ["workspaces", user?.id],
    queryFn: getMyWorkspaces,
    enabled: Boolean(user?.id),
  });
  
  const workspaces = useMemo(
    () => query.data?.data.filter((workspace) => workspace.status === "active") ?? [],
    [query.data],
  );

  useEffect(() => {
    if (!query.isSuccess) return;
    setAvailableWorkspaces(workspaces);
    if (workspaces.length === 0) {
      navigate("/onboarding", { replace: true });
    }
  }, [navigate, query.isSuccess, setAvailableWorkspaces, workspaces]);

  const handleSelectWorkspace = (workspaceId: string) => {
    const workspace = workspaces.find((item) => item._id === workspaceId);
    if (!workspace) return;
    setCurrentWorkspace(workspace);
    navigate("/dashboard", { replace: true });
  };

  if (query.isLoading) return <LoadingState label="Loading workspaces..." />;
  if (query.isError) {
    return (
      <ErrorState
        message="Could not load your workspaces. Your session is still active; try again."
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (workspaces.length === 0) return <LoadingState label="Opening workspace setup..." />;

  return (
    <div className="relative mx-auto max-w-4xl space-y-8 pb-12">
      
      {/* Ambient Background Glow */}
      <div className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-gradient-to-b from-[#171717]/[0.03] to-transparent blur-3xl dark:from-white/[0.03]" />

      {/* Header */}
      <motion.header initial="hidden" animate="visible" variants={fadeUp} className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ECEAE3] text-[#171717] dark:bg-white/10 dark:text-[#F1F0EC]">
              <LayoutGrid size={14} />
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#686762] dark:text-[#A1A1A5]">Your team spaces</p>
            <span className="rounded-full bg-[#ECEAE3] px-2.5 py-0.5 text-[10px] font-bold text-[#171717] dark:bg-white/10 dark:text-[#F1F0EC]">
              {workspaces.length}
            </span>
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#171717] dark:text-[#F1F0EC]">Select a workspace</h1>
          <p className="mt-2 text-sm text-[#686762] dark:text-[#A1A1A5]">
            Choose a workspace to continue. You can switch or create workspaces at any time.
          </p>
        </div>
        
        <Link 
          to="/onboarding" 
          className="group flex w-fit items-center gap-2 rounded-xl bg-[#171717] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#2E2E32] hover:shadow-md dark:bg-[#F1F0EC] dark:text-[#0C0D0F] dark:hover:bg-white"
        >
          <Plus size={17} className="transition-transform duration-300 group-hover:rotate-90" /> 
          <span>Create workspace</span>
        </Link>
      </motion.header>

      {/* Workspace Cards Grid */}
      <motion.div 
        variants={staggerContainer} 
        initial="hidden" 
        animate="visible" 
        className="grid gap-6 sm:grid-cols-2"
      >
        {workspaces.map((workspace) => {
          const isCurrent = workspace._id === currentWorkspace?._id;
          const roleInfo = roleConfig[workspace.role as keyof typeof roleConfig] || roleConfig.developer;
          const RoleIcon = roleInfo.icon;
          
          return (
            <motion.button
              key={workspace._id}
              type="button"
              variants={fadeUp}
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleSelectWorkspace(workspace._id)}
              aria-pressed={isCurrent}
              className={`group relative flex flex-col overflow-hidden rounded-3xl p-6 text-left transition-all duration-300 ${
                isCurrent 
                  // Clean, bright, and elevated for the selected state
                  ? "border-2 border-[#171717] bg-white shadow-[0_20px_40px_-12px_rgba(0,0,0,0.1)] dark:border-[#F1F0EC] dark:bg-[#1E2025] dark:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.5)]" 
                  // Sleek, transparent, and hoverable for unselected states
                  : "border border-[#DCDAD4] bg-white/60 shadow-sm backdrop-blur-xl hover:border-[#BDBBB3] hover:bg-white hover:shadow-lg dark:border-white/10 dark:bg-[#121316]/60 dark:hover:border-white/20 dark:hover:bg-[#1E2025]"
              }`}
            >
              {/* Floating Selected Badge */}
              {isCurrent && (
                <div className="absolute right-0 top-0 rounded-bl-2xl bg-[#171717] px-4 py-2 text-white dark:bg-[#F1F0EC] dark:text-[#0C0D0F]">
                  <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                    <CheckCircle2 size={13} /> Active
                  </span>
                </div>
              )}

              {/* Card Header */}
              <div className="relative flex w-full items-start justify-between gap-3">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-300 ${
                  isCurrent 
                    ? "bg-[#171717] text-white shadow-sm dark:bg-[#F1F0EC] dark:text-[#0C0D0F]" 
                    : "bg-[#ECEAE3] text-[#171717] group-hover:scale-110 group-hover:bg-[#E5E3DC] dark:bg-white/5 dark:text-[#F1F0EC] dark:group-hover:bg-white/10"
                }`}>
                  <Users size={20} />
                </div>
                
                {!isCurrent && (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-transparent text-[#686762] opacity-0 transition-all duration-300 group-hover:bg-[#ECEAE3] group-hover:text-[#171717] group-hover:opacity-100 dark:text-[#A1A1A5] dark:group-hover:bg-white/10 dark:group-hover:text-[#F1F0EC]">
                    <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-0.5" />
                  </div>
                )}
              </div>
              
              {/* Card Content */}
              <h2 className="relative mt-5 truncate text-xl font-bold tracking-tight text-[#171717] dark:text-[#F1F0EC]">
                {workspace.name}
              </h2>
              <p className="relative mt-1.5 line-clamp-2 min-h-[40px] text-sm leading-relaxed text-[#686762] dark:text-[#A1A1A5]">
                {workspace.description || "No description provided."}
              </p>
              
              {/* Card Footer */}
              <div className="relative mt-auto flex w-full items-center justify-between gap-2 pt-6">
                <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider ${roleInfo.bg} ${roleInfo.color}`}>
                  <RoleIcon size={13} />
                  {workspace.role}
                </span>
                
                {isCurrent ? (
                  <span className="text-[11px] font-semibold text-[#686762] dark:text-[#A1A1A5]">
                    Currently selected
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-[#686762] opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 dark:text-[#A1A1A5] sm:translate-x-2">
                    Click to open →
                  </span>
                )}
              </div>
            </motion.button>
          );
        })}

        {/* Create Workspace Card - Inline CTA */}
        <motion.div variants={fadeUp}>
          <Link
            to="/onboarding"
            className="group flex h-full min-h-[220px] flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-[#DCDAD4] bg-transparent p-6 text-center transition-all hover:border-[#171717] hover:bg-[#F4F3EF]/50 dark:border-white/10 dark:hover:border-[#F1F0EC] dark:hover:bg-white/[0.02]"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECEAE3] text-[#171717] transition-all duration-300 group-hover:scale-110 group-hover:rotate-90 group-hover:bg-[#171717] group-hover:text-white dark:bg-white/5 dark:text-[#F1F0EC] dark:group-hover:bg-[#F1F0EC] dark:group-hover:text-[#0C0D0F]">
              <Plus size={24} />
            </div>
            <div>
              <p className="text-sm font-bold text-[#171717] dark:text-[#F1F0EC]">Create a new workspace</p>
              <p className="mt-1.5 text-xs text-[#686762] dark:text-[#A1A1A5]">Set up a fresh space for your team</p>
            </div>
          </Link>
        </motion.div>
      </motion.div>

      {/* Footer Hint */}
      <motion.div initial="hidden" animate="visible" variants={fadeUp} className="flex items-center justify-center gap-2 pt-6 text-xs font-medium text-[#686762] dark:text-[#A1A1A5]">
        <Sparkles size={14} className="text-amber-500" />
        <span>Your workspaces are synced across all your devices</span>
      </motion.div>
    </div>
  );
}