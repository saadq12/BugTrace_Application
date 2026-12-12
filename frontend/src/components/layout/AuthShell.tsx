import { Bug, CheckCircle2, Users } from "lucide-react";
import type { ReactNode } from "react";

import ThemeToggle from "./ThemeToggle";

const benefits = [
  { icon: Users, title: "Workspaces & roles", text: "Keep projects and people organized." },
  { icon: Bug, title: "Report & resolve", text: "Share clear issues and track each fix." },
  { icon: CheckCircle2, title: "Stay in sync", text: "Follow updates, comments, and ownership." },
];

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-page p-3 text-primary sm:p-6">
      <div className="grid min-h-[calc(100dvh-1.5rem)] w-full max-w-5xl overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--panel-shadow)] sm:min-h-[min(48rem,calc(100dvh-3rem))] md:grid-cols-[0.9fr_1.1fr]">
        <aside className="hidden flex-col justify-between border-r border-border bg-elevated/50 p-8 md:flex lg:p-10">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-surface">
              <Bug size={21} aria-hidden="true" />
            </span>
            <span className="text-xl font-semibold tracking-tight">BugTrace</span>
          </div>
          <div className="space-y-8">
            <div>
              <p className="eyebrow">One clear place to collaborate</p>
              <h2 className="mt-3 max-w-sm text-3xl font-semibold leading-tight tracking-tight lg:text-4xl">
                Move bugs from report to resolution.
              </h2>
            </div>
            <ul className="space-y-5">
              {benefits.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface">
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-medium">{title}</span>
                    <span className="mt-0.5 block text-sm text-secondary">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-secondary">BugTrace · Team bug tracking</p>
        </aside>

        <section className="relative flex items-center justify-center p-5 sm:p-8 lg:p-12">
          <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
            <ThemeToggle />
          </div>
          <div className="w-full max-w-sm">
            <div className="mb-7 flex items-center gap-2 md:hidden">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-surface">
                <Bug size={18} aria-hidden="true" />
              </span>
              <span className="font-semibold">BugTrace</span>
            </div>
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
