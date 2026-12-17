import { useEffect, useState } from "react";
import { Bug } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

const bugLegs = [
  { path: "M16 16 9 12", origin: "16px 16px", delay: 0 },
  { path: "M15 21 7 21", origin: "15px 21px", delay: 0.08 },
  { path: "M16 26 9 30", origin: "16px 26px", delay: 0.16 },
  { path: "M24 16 31 12", origin: "24px 16px", delay: 0.16 },
  { path: "M25 21 33 21", origin: "25px 21px", delay: 0.08 },
  { path: "M24 26 31 30", origin: "24px 26px", delay: 0 },
];

type BugLoaderProps = {
  variant?: "fullscreen" | "inline" | "button";
  label?: string;
  brand?: boolean;
  delayMs?: number;
  className?: string;
};

function CrawlingBug({ size }: { size: number }) {
  const reduceMotion = useReducedMotion();
  const noMotion = Boolean(reduceMotion);
  const walk = noMotion ? undefined : { rotate: [0, 12, 0, -12, 0] };

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      animate={noMotion ? undefined : { y: [0, -1, 0] }}
      transition={
        noMotion
          ? undefined
          : { duration: 0.9, repeat: Infinity, ease: "easeInOut" }
      }
    >
      <g
        stroke="var(--text-primary)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {bugLegs.map(({ path, origin, delay }) => (
          <motion.path
            key={path}
            d={path}
            style={{ transformOrigin: origin }}
            animate={walk}
            transition={
              noMotion
                ? undefined
                : {
                    duration: 0.62,
                    delay,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }
            }
          />
        ))}
        <motion.g
          animate={noMotion ? undefined : { rotate: [0, 2, 0, -2, 0] }}
          style={{ transformOrigin: "20px 21px" }}
          transition={
            noMotion
              ? undefined
              : { duration: 1.1, repeat: Infinity, ease: "easeInOut" }
          }
        >
          <ellipse cx="20" cy="22" rx="6.5" ry="9" fill="var(--surface)" />
          <path d="M20 14v16" opacity="0.35" />
          <circle cx="20" cy="10" r="3.5" fill="var(--surface)" />
          <path d="m18 7-2-2m6 2 2-2" />
          <circle cx="20" cy="5" r="1" fill="var(--success)" stroke="none" />
        </motion.g>
      </g>
      <motion.g
        fill="var(--text-secondary)"
        animate={noMotion ? undefined : { opacity: [0.55, 0.12, 0.55] }}
        transition={
          noMotion
            ? undefined
            : { duration: 1.2, repeat: Infinity, ease: "easeInOut" }
        }
      >
        <circle cx="4" cy="21" r="1" />
        <circle cx="2" cy="21" r="0.6" />
      </motion.g>
    </motion.svg>
  );
}

export default function BugLoader({
  variant = "inline",
  label = "Loading BugTrace...",
  brand,
  delayMs = 120,
  className = "",
}: BugLoaderProps) {
  const isFullscreen = variant === "fullscreen";
  const [visible, setVisible] = useState(!isFullscreen || delayMs <= 0);

  useEffect(() => {
    if (!isFullscreen || delayMs <= 0) {
      setVisible(true);
      return;
    }

    setVisible(false);
    const timer = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs, isFullscreen]);

  if (variant === "button") {
    return (
      <span
        className={`inline-flex h-[18px] w-[18px] shrink-0 ${className}`}
        aria-hidden="true"
      >
        <CrawlingBug size={18} />
      </span>
    );
  }

  if (isFullscreen && !visible) {
    return <main className="min-h-screen bg-page" aria-busy="true" />;
  }

  if (isFullscreen) {
    const showBrand = brand ?? true;
    return (
      <main
        role="status"
        aria-live="polite"
        aria-atomic="true"
        aria-label={label}
        aria-busy="true"
        className={`flex min-h-screen flex-col items-center justify-center gap-3 bg-page px-6 text-secondary ${className}`}
      >
        <CrawlingBug size={54} />
        {showBrand && (
          <span className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-primary">
            <Bug size={15} aria-hidden="true" />
            BugTrace
          </span>
        )}
        {label && <span className="text-sm">{label}</span>}
      </main>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      aria-label={label}
      aria-busy="true"
      className={`flex min-h-48 w-full items-center justify-center gap-3 text-sm text-secondary ${className}`}
    >
      <CrawlingBug size={34} />
      <span>{label}</span>
    </div>
  );
}
