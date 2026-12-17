import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckCircle2,
  ChevronDown,
  CircleDot,
  RotateCcw,
  Wrench,
} from "lucide-react";

import type { BugStatus } from "../../types/bug";
import BugLoader from "../common/BugLoader";

export interface StatusAction {
  status: BugStatus;
  label: string;
}

interface StatusDropdownProps {
  currentStatus: BugStatus;
  actions: StatusAction[];
  pending: boolean;
  pendingStatus?: BugStatus;
  reopenReason: string;
  fixNote: string;
  onReopenReasonChange: (value: string) => void;
  onFixNoteChange: (value: string) => void;
  onAction: (status: BugStatus, note?: string) => void;
}

const labelize = (value: string) =>
  value === "fixed"
    ? "Fixed / Awaiting QA"
    : value === "closed"
      ? "Closed / Verified"
      : value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

const statusIcon = (status: BugStatus) => {
  if (status === "fixed") return Wrench;
  if (status === "closed") return CheckCircle2;
  if (status === "reopened") return RotateCcw;
  if (status === "in_progress") return Wrench;
  return CircleDot;
};

export default function StatusDropdown({
  currentStatus,
  actions,
  pending,
  pendingStatus,
  reopenReason,
  fixNote,
  onReopenReasonChange,
  onFixNoteChange,
  onAction,
}: StatusDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const CurrentIcon = statusIcon(currentStatus);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-busy={pending}
        disabled={pending || actions.length === 0}
        onClick={() => setOpen((value) => !value)}
        className="flex h-[42px] w-full items-center justify-between rounded-xl border border-[#DCDAD4] bg-white/70 px-3.5 text-sm font-semibold text-[#171717] outline-none transition-all hover:border-[#B9B7AF] hover:bg-[#F7F6F2] focus:border-[#686762] focus:ring-2 focus:ring-[#686762]/15 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-[#1E2025]/70 dark:text-[#F1F0EC] dark:hover:border-white/20 dark:hover:bg-white/[0.08] dark:focus:border-[#A1A1A5] dark:focus:ring-white/10"
      >
        <span className="flex min-w-0 items-center gap-2">
          <CurrentIcon size={15} className="shrink-0 text-[#686762] dark:text-[#A1A1A5]" />
          <span className="truncate">{labelize(currentStatus)}</span>
        </span>
        {pending ? (
          <BugLoader variant="button" />
        ) : (
          <ChevronDown
            size={15}
            className={`shrink-0 text-[#686762] transition-transform duration-200 dark:text-[#A1A1A5] ${open ? "rotate-180" : ""}`}
          />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Available bug statuses"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -3, scale: 0.99 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
            className="absolute z-30 mt-2 w-full min-w-[240px] rounded-2xl border border-[#DCDAD4] bg-white p-2 shadow-[0_16px_40px_rgba(0,0,0,0.12)] dark:border-white/10 dark:bg-[#17191D] dark:shadow-[0_16px_40px_rgba(0,0,0,0.45)]"
          >
            {actions.map((action) => {
              const ActionIcon = statusIcon(action.status);
              const requiresReopenReason = action.status === "reopened";
              const actionDisabled =
                pending ||
                (requiresReopenReason && !reopenReason.trim()) ||
                pendingStatus === action.status;

              return (
                <div key={action.status} className="space-y-2">
                  {requiresReopenReason && (
                    <div className="px-2 pt-1">
                      <label htmlFor="reopen-reason" className="mb-1 block text-xs font-medium text-[#686762] dark:text-[#A1A1A5]">
                        Reopen reason
                      </label>
                      <textarea
                        id="reopen-reason"
                        className="min-h-20 w-full resize-y rounded-xl border border-[#DCDAD4] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#686762] focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025] dark:text-[#F1F0EC]"
                        value={reopenReason}
                        onChange={(event) => onReopenReasonChange(event.target.value)}
                        maxLength={2000}
                        disabled={pending}
                        placeholder="Describe what remains unresolved."
                      />
                    </div>
                  )}
                  {action.status === "fixed" && (
                    <div className="px-2 pt-1">
                      <label htmlFor="fix-note" className="mb-1 block text-xs font-medium text-[#686762] dark:text-[#A1A1A5]">
                        Fix description (optional)
                      </label>
                      <textarea
                        id="fix-note"
                        className="min-h-20 w-full resize-y rounded-xl border border-[#DCDAD4] bg-white px-3 py-2 text-sm text-[#171717] outline-none focus:border-[#686762] focus:ring-2 focus:ring-[#686762]/15 dark:border-white/10 dark:bg-[#1E2025] dark:text-[#F1F0EC]"
                        value={fixNote}
                        onChange={(event) => onFixNoteChange(event.target.value)}
                        maxLength={2000}
                        disabled={pending}
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={actionDisabled}
                    aria-busy={pendingStatus === action.status}
                    onClick={() => {
                      onAction(
                        action.status,
                        action.status === "reopened"
                          ? reopenReason.trim()
                          : action.status === "fixed" && fixNote.trim()
                            ? fixNote.trim()
                            : undefined,
                      );
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#2C2C2E] outline-none transition-colors hover:bg-[#ECEAE3] focus:bg-[#ECEAE3] disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#D4D4D8] dark:hover:bg-white/[0.08] dark:focus:bg-white/[0.08]"
                  >
                    {pendingStatus === action.status ? (
                      <BugLoader variant="button" />
                    ) : (
                      <ActionIcon size={15} className="text-[#686762] dark:text-[#A1A1A5]" />
                    )}
                    {action.label}
                  </button>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
