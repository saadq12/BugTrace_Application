import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BriefcaseBusiness, AlertCircle, CheckCircle2 } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { motion, AnimatePresence } from "motion/react";

import { createWorkspace } from "../services/workspaceService";
import { getApiErrorMessage } from "../lib/apiErrors";
import { useAuthStore } from "../stores/authStore";
import { useWorkspaceStore } from "../stores/workspaceStore";
import BugLoader from "../components/common/BugLoader";

const panelClass = "rounded-3xl border border-[#DCDAD4] bg-white/85 shadow-[0_8px_30px_rgb(0,0,0,0.04)] backdrop-blur-xl dark:border-white/[0.09] dark:bg-[#121316]/85 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)]";
const inputClass = "w-full rounded-xl border border-[#DCDAD4] bg-white/60 px-3.5 py-2.5 text-sm outline-none transition-all placeholder:text-[#A1A1A5] focus:border-[#686762] focus:bg-white focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025]/60 dark:text-[#F1F0EC] dark:placeholder:text-[#68686D] dark:focus:border-[#A1A1A5] dark:focus:bg-[#1E2025] dark:focus:ring-white/10";

const fadeUp = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" as const } }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } }
};

export default function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const setCurrentWorkspace = useWorkspaceStore((state) => state.setCurrentWorkspace);
  
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  const createMutation = useMutation({
    mutationFn: createWorkspace,
    onSuccess: async (workspace) => {
      await queryClient.invalidateQueries({ queryKey: ["workspaces", user?.id] });
      setCurrentWorkspace(workspace);
      navigate("/dashboard", { replace: true });
    },
    onError: (mutationError) => {
      setError(getApiErrorMessage(mutationError, "Failed to create workspace."));
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Enter a workspace name.");
      return;
    }
    createMutation.mutate({ name: name.trim(), description: description.trim() });
  };

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-xl flex-col justify-center pb-12">
      
      {/* Breadcrumb */}
      <motion.div initial="hidden" animate="visible" variants={fadeUp}>
        <Link to="/workspaces" className="inline-flex items-center gap-2 text-sm font-medium text-[#686762] transition-colors hover:text-[#171717] dark:text-[#A1A1A5] dark:hover:text-[#F1F0EC]">
          <ArrowLeft size={16} /> Back to workspaces
        </Link>
      </motion.div>

      {/* Main Card */}
      <motion.div 
        initial="hidden" 
        animate="visible" 
        variants={fadeUp} 
        className={`mt-6 p-6 sm:p-8 ${panelClass}`}
      >
        {/* Header */}
        <div className="mb-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#171717] text-white shadow-sm dark:bg-[#F1F0EC] dark:text-[#0C0D0F]">
            <BriefcaseBusiness size={22} />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#171717] dark:text-[#F1F0EC]">
            Create a workspace
          </h1>
          <p className="mt-2 text-sm text-[#686762] dark:text-[#A1A1A5]">
            Set up a shared space for your team’s projects and bug reports.
          </p>
        </div>

        {/* Form */}
        <motion.form 
          variants={staggerContainer} 
          initial="hidden" 
          animate="visible" 
          className="space-y-5" 
          onSubmit={handleSubmit}
        >
          <motion.div variants={fadeUp}>
            <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]" htmlFor="workspace-name">
              Workspace name
            </label>
            <input
              id="workspace-name"
              className={inputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              autoComplete="organization"
              placeholder="e.g. Acme Corp"
              required
            />
          </motion.div>

          <motion.div variants={fadeUp}>
            <label className="mb-1.5 block text-sm font-medium text-[#2C2C2E] dark:text-[#D4D4D8]" htmlFor="workspace-description">
              Description <span className="font-normal text-[#686762] dark:text-[#A1A1A5]">(optional)</span>
            </label>
            <textarea
              id="workspace-description"
              className={`${inputClass} min-h-[100px] resize-y`}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What is this workspace for?"
              rows={3}
            />
          </motion.div>

          {/* Error Alert */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.div 
                key="error"
                initial={{ opacity: 0, y: -10 }} 
                animate={{ opacity: 1, y: 0 }} 
                exit={{ opacity: 0, y: -10 }} 
                className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-400"
              >
                <AlertCircle size={18} className="shrink-0" /> {error}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Submit Button */}
          <motion.div variants={fadeUp} className="pt-2">
            <motion.button 
              type="submit" 
              disabled={createMutation.isPending}
              aria-busy={createMutation.isPending}
              whileHover={!createMutation.isPending ? { scale: 1.01 } : undefined}
              whileTap={!createMutation.isPending ? { scale: 0.98 } : undefined}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#171717] px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-[#2E2E32] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#F1F0EC] dark:text-[#0C0D0F] dark:hover:bg-white"
            >
              {createMutation.isPending ? (
                <>
                  <BugLoader variant="button" />
                  Creating workspace...
                </>
              ) : (
                <>
                  <CheckCircle2 size={18} />
                  Create workspace
                </>
              )}
            </motion.button>
          </motion.div>
        </motion.form>
      </motion.div>
    </div>
  );
}