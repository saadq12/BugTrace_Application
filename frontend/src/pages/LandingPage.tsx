import { useEffect, useId, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowRight,
  Bell,
  Bug,
  Check,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  FileImage,
  ListFilter,
  Menu,
  MessageSquareText,
  ShieldCheck,
  UsersRound,
  Workflow,
  X,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import AnimatedSection from "../components/common/AnimatedSection";
import {
  revealVariants,
  staggerContainer,
  staggerItem,
} from "../animations/variants";

const navigation = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Why BugTrace", href: "#why-bugtrace" },
  { label: "FAQ", href: "#faq" },
];

const problems = [
  "Bug reports leave out the details needed to reproduce an issue.",
  "Expected behavior and what actually happened are hard to compare.",
  "QA and development discussions are scattered across different places.",
  "Important issues get buried in messages and follow-ups.",
  "Testers are repeatedly asked to explain the same steps.",
  "Teams have no clear view of issue ownership or progress.",
];

const features: {
  icon: LucideIcon;
  title: string;
  description: string;
}[] = [
  {
    icon: ClipboardList,
    title: "Structured bug reports",
    description:
      "Capture a description, expected and actual results, and numbered reproduction steps in one report.",
  },
  {
    icon: FileImage,
    title: "Image and video evidence",
    description:
      "Attach screenshots and supported video files to give teammates more context when investigating.",
  },
  {
    icon: ListFilter,
    title: "Triage and issue tracking",
    description:
      "Set severity, priority, and frequency, then search and filter bugs by their current status.",
  },
  {
    icon: Workflow,
    title: "Assignment and status workflow",
    description:
      "Assign bugs to workspace members and move them through the supported review, work, and verification stages.",
  },
  {
    icon: MessageSquareText,
    title: "Bug discussions",
    description:
      "Keep comments alongside the report so follow-up questions and investigation notes stay with the issue.",
  },
  {
    icon: UsersRound,
    title: "Team workspaces",
    description:
      "Organize projects and bugs in workspaces, invite existing BugTrace users, and manage member roles.",
  },
];

const steps = [
  {
    number: "01",
    title: "Create an account",
    description:
      "Register with your name, email, and password, then sign in to BugTrace.",
    icon: UsersRound,
  },
  {
    number: "02",
    title: "Choose a workspace",
    description:
      "Select a workspace, create one, or accept an invitation from your notifications.",
    icon: ShieldCheck,
  },
  {
    number: "03",
    title: "Open a project",
    description:
      "Choose an active project in your workspace. Workspace owners and managers can create projects.",
    icon: Workflow,
  },
  {
    number: "04",
    title: "Report the issue",
    description:
      "Add what happened, the expected result, reproduction steps, triage details, and any useful attachments.",
    icon: ClipboardList,
  },
  {
    number: "05",
    title: "Discuss and track",
    description:
      "Comment on the report, assign it to a teammate, and update its status as the team investigates.",
    icon: MessageSquareText,
  },
];

const questions = [
  {
    question: "What is BugTrace?",
    answer:
      "BugTrace is a workspace-based bug reporting and tracking app. It helps teams document software issues, share reproduction context, and follow a bug through its status workflow.",
  },
  {
    question: "What problem does BugTrace solve?",
    answer:
      "It gives bug reports a consistent place for descriptions, expected and actual results, reproduction steps, triage details, attachments, and team discussion—so fewer details are lost between QA and development.",
  },
  {
    question: "Who can use BugTrace?",
    answer:
      "QA testers, developers, and teams can collaborate in workspaces. Workspace roles include owner, manager, QA, and developer; managers and owners can manage projects and invite team members.",
  },
  {
    question: "How do I create an account?",
    answer:
      "Choose Create account to open the registration page. Enter your name, email, and password, then sign in using the email and password you registered with.",
  },
  {
    question: "How does BugTrace help QA testers?",
    answer:
      "QA can report an issue with step-by-step reproduction details, expected and actual results, severity, priority, frequency, and supported image or video attachments.",
  },
  {
    question: "How does BugTrace help developers?",
    answer:
      "Developers can review the report context, discuss the issue in its comments, see assigned bugs, and update statuses as work progresses, subject to their workspace role.",
  },
  {
    question: "Can I invite anyone to a workspace?",
    answer:
      "Workspace owners and managers can invite people by email, but invitees need an existing BugTrace account. They can accept or decline the invitation from BugTrace notifications.",
  },
  {
    question: "How do I get started?",
    answer:
      "Register, sign in, select or create a workspace, open a project, and choose Report a bug. Add the available reproduction details and share the issue with your workspace team.",
  },
];

function Brand() {
  return (
    <Link
      to="/"
      aria-label="BugTrace home"
      className="inline-flex items-center gap-2.5 rounded-lg font-semibold tracking-tight text-primary"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-surface">
        <Bug size={19} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span className="text-lg">BugTrace</span>
    </Link>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  centered = false,
}: {
  eyebrow: string;
  title: string;
  description: string;
  centered?: boolean;
}) {
  return (
    <div className={`max-w-2xl ${centered ? "mx-auto text-center" : ""}`}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
        {title}
      </h2>
      <p className="mt-4 text-base leading-7 text-secondary">{description}</p>
    </div>
  );
}

function ProductPreview() {
  const reduceMotion = useReducedMotion();

  return (
    <motion.figure
      aria-label="Illustration of a BugTrace bug report"
      className="relative mx-auto w-full max-w-[560px]"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={revealVariants.scaleIn}
      animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
      transition={
        reduceMotion
          ? undefined
          : {
              y: { duration: 6, repeat: Infinity, ease: "easeInOut" },
              opacity: { duration: 0.42, ease: "easeOut" },
              scale: { duration: 0.42, ease: "easeOut" },
            }
      }
    >
      <div className="absolute -inset-4 rounded-[2rem] bg-elevated/70 sm:-inset-6" />
      <div className="relative overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_24px_70px_rgb(23_23_23/0.12)]">
        <div className="flex items-center justify-between border-b border-border bg-page px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-surface">
              <Bug size={15} aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-primary">BugTrace</p>
              <p className="text-[10px] text-secondary">Workspace / Project</p>
            </div>
          </div>
          <span className="rounded-full border border-border bg-surface px-2.5 py-1 text-[10px] font-medium text-secondary">
            Issue details
          </span>
        </div>

        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-secondary">
                Example report
              </p>
              <h3 className="mt-1.5 text-lg font-semibold tracking-tight text-primary sm:text-xl">
                Checkout form validation fails
              </h3>
              <p className="mt-1 text-xs text-secondary">
                A sample of report details
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-1 text-[10px] font-semibold capitalize text-warning">
              <span className="h-1.5 w-1.5 rounded-full bg-warning" />
              under review
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <PreviewField
              label="Expected result"
              value="Order completes successfully"
            />
            <PreviewField
              label="Actual result"
              value="Validation message is shown"
            />
          </div>

          <div className="mt-3 rounded-xl border border-border bg-page p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-primary">
                Reproduction steps
              </p>
              <span className="text-[10px] text-secondary">3 steps</span>
            </div>
            <ol className="mt-3 space-y-2.5">
              {[
                "Open the checkout page",
                "Enter valid customer details",
                "Submit the order",
              ].map((step, index) => (
                <li
                  key={step}
                  className="flex items-center gap-2.5 text-xs text-secondary"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-[10px] font-semibold text-primary">
                    {index + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-3.5 py-3">
            <div className="flex items-center gap-2 text-xs text-secondary">
              <FileImage size={15} aria-hidden="true" />
              <span>Screenshot attached</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-danger-soft px-2 py-1 text-[10px] font-medium capitalize text-danger">
                high severity
              </span>
              <span className="rounded-md bg-info-soft px-2 py-1 text-[10px] font-medium capitalize text-info">
                medium priority
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
            <div className="flex items-center gap-2 text-xs text-secondary">
              <MessageSquareText size={14} aria-hidden="true" />
              Comments stay with the report
            </div>
            <div className="flex -space-x-1.5" aria-label="Team collaboration">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-surface bg-elevated text-[9px] font-semibold text-primary">
                QA
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-surface bg-info-soft text-[9px] font-semibold text-info">
                DEV
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-5 -left-3 hidden items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5 shadow-lg sm:flex">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-success-soft text-success">
          <Check size={15} aria-hidden="true" />
        </span>
        <span className="text-xs font-medium text-primary">
          Clear steps. Better context.
        </span>
      </div>
    </motion.figure>
  );
}

function PreviewField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border p-3.5">
      <p className="text-[10px] font-medium uppercase tracking-wide text-secondary">
        {label}
      </p>
      <p className="mt-1.5 text-xs font-medium text-primary">{value}</p>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <motion.article
      variants={staggerItem}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="group rounded-2xl border border-border bg-surface p-5 transition-shadow duration-200 hover:shadow-[var(--panel-shadow)] sm:p-6"
    >
      <motion.span
        whileHover={{ rotate: 4, scale: 1.06 }}
        transition={{ duration: 0.18 }}
        className="flex h-11 w-11 items-center justify-center rounded-xl bg-elevated text-primary"
      >
        <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
      </motion.span>
      <h3 className="mt-5 text-base font-semibold text-primary">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-secondary">{description}</p>
    </motion.article>
  );
}

function StepCard({
  number,
  title,
  description,
  icon: Icon,
  last,
}: {
  number: string;
  title: string;
  description: string;
  icon: LucideIcon;
  last?: boolean;
}) {
  return (
    <motion.li
      variants={staggerItem}
      whileHover={{ x: 3 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="relative"
    >
      {!last && (
        <span
          className="absolute left-[22px] top-12 hidden h-[calc(100%-1rem)] w-px bg-border sm:block"
          aria-hidden="true"
        />
      )}
      <div className="flex gap-4">
        <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-primary">
          <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <div className="pb-8">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-secondary">
            STEP {number}
          </p>
          <h3 className="mt-1 text-base font-semibold text-primary">{title}</h3>
          <p className="mt-2 max-w-lg text-sm leading-6 text-secondary">
            {description}
          </p>
        </div>
      </div>
    </motion.li>
  );
}

function ActionLink({
  to,
  href,
  children,
  secondary = false,
}: {
  to?: string;
  href?: string;
  children: ReactNode;
  secondary?: boolean;
}) {
  const className = secondary ? "button-secondary" : "button-primary";

  return (
    <motion.div
      className="inline-flex"
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
    >
      {to ? (
        <Link to={to} className={className}>
          {children}
        </Link>
      ) : (
        <a href={href} className={className}>
          {children}
        </a>
      )}
    </motion.div>
  );
}

function FaqItem({ question, answer }: (typeof questions)[number]) {
  const [open, setOpen] = useState(false);
  const answerId = useId();
  const reduceMotion = useReducedMotion();

  return (
    <div className="border-b border-border py-4 last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={answerId}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-4 rounded-md text-left text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
      >
        {question}
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeOut" }}
          className="shrink-0 text-secondary"
        >
          <ChevronDown size={17} aria-hidden="true" />
        </motion.span>
      </button>
      <motion.div
        id={answerId}
        initial={false}
        animate={{
          height: open ? "auto" : 0,
          opacity: open ? 1 : 0,
          marginTop: open ? 12 : 0,
        }}
        transition={{ duration: reduceMotion ? 0 : 0.22, ease: "easeOut" }}
        aria-hidden={!open}
        inert={!open}
        className="overflow-hidden"
      >
        <p className="max-w-3xl pr-7 text-sm leading-6 text-secondary">
          {answer}
        </p>
      </motion.div>
    </div>
  );
}

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    const observedSections = navigation
      .map(({ href }) => document.querySelector<HTMLElement>(href))
      .filter((section): section is HTMLElement => section !== null);
    if (observedSections.length === 0 || !("IntersectionObserver" in window)) {
      return;
    }

    const visibleSections = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            visibleSections.set(entry.target.id, entry.boundingClientRect.top);
          } else {
            visibleSections.delete(entry.target.id);
          }
        });

        const nextSection = [...visibleSections.entries()].sort(
          (left, right) => left[1] - right[1],
        )[0]?.[0];
        setActiveSection(nextSection ?? null);
      },
      { rootMargin: "-84px 0px -64px 0px", threshold: 0 },
    );

    observedSections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="min-h-screen overflow-x-clip bg-page text-primary">
      <header className="sticky top-0 z-50 border-b border-border/80 bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Brand />
          <nav
            aria-label="Main navigation"
            className="hidden h-full items-center gap-7 md:flex"
          >
            {navigation.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setActiveSection(item.href.slice(1))}
                aria-current={
                  activeSection === item.href.slice(1) ? "location" : undefined
                }
                className={`relative flex h-full items-center text-sm font-medium transition-colors hover:text-primary ${
                  activeSection === item.href.slice(1)
                    ? "text-primary"
                    : "text-secondary"
                }`}
              >
                {item.label}
                {activeSection === item.href.slice(1) && (
                  <motion.span
                    layoutId="active-section-indicator"
                    transition={{
                      type: "spring",
                      stiffness: 420,
                      damping: 34,
                    }}
                    className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary"
                  />
                )}
              </a>
            ))}
          </nav>
          <motion.div
            className="hidden items-center gap-2.5 md:flex"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.99 }}
          >
            <Link
              to="/login"
              className="rounded-xl px-3.5 py-2 text-sm font-medium text-primary transition-colors hover:bg-elevated"
            >
              Log in
            </Link>
            <Link
              to="/register"
              className="button-primary min-h-9 rounded-lg px-3.5"
            >
              Create account
            </Link>
          </motion.div>
          <motion.button
            type="button"
            className="icon-button md:hidden"
            aria-label={
              menuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
            whileTap={{ scale: 0.94 }}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </motion.button>
        </div>
        <AnimatePresence initial={false}>
          {menuOpen && (
            <motion.nav
              id="mobile-navigation"
              aria-label="Mobile navigation"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="border-t border-border bg-surface px-4 py-3 md:hidden"
            >
              <div className="mx-auto flex max-w-7xl flex-col">
                {navigation.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      setActiveSection(item.href.slice(1));
                      closeMenu();
                    }}
                    aria-current={
                      activeSection === item.href.slice(1)
                        ? "location"
                        : undefined
                    }
                    className={`rounded-lg border-l-2 px-3 py-3 text-sm font-medium transition-colors hover:bg-elevated hover:text-primary ${
                      activeSection === item.href.slice(1)
                        ? "border-primary text-primary"
                        : "border-transparent text-secondary"
                    }`}
                  >
                    {item.label}
                  </a>
                ))}
                <div className="mt-2 flex gap-2 border-t border-border pt-3">
                  <Link
                    to="/login"
                    onClick={closeMenu}
                    className="button-secondary flex-1"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    onClick={closeMenu}
                    className="button-primary flex-1"
                  >
                    Create account
                  </Link>
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-border/70">
          {!reduceMotion && (
            <motion.span
              aria-hidden="true"
              animate={{ y: [0, -9, 0] }}
              transition={{
                duration: 7,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="pointer-events-none absolute right-[18%] top-24 hidden h-64 w-64 rounded-full border border-border/50 lg:block"
            />
          )}
          <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16 lg:px-8 lg:py-28">
            <motion.div
              initial="hidden"
              animate="visible"
              variants={staggerContainer}
              className="relative z-10 max-w-xl"
            >
              <motion.p
                variants={staggerItem}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-secondary"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-success" />A
                clearer path from report to resolution
              </motion.p>
              <motion.h1
                variants={staggerItem}
                className="mt-6 text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-primary sm:text-5xl lg:text-[2.75rem] xl:text-[3.25rem]"
              >
                Find bugs.
                <br />
                Reproduce issues.
                <br />
                <span className="text-secondary">Build better software.</span>
              </motion.h1>
              <motion.p
                variants={staggerItem}
                className="mt-6 max-w-lg text-base leading-7 text-secondary sm:text-lg sm:leading-8"
              >
                BugTrace helps QA testers and development teams report,
                understand, reproduce, and track software bugs through a more
                organized workflow.
              </motion.p>
              <motion.div
                variants={staggerItem}
                className="mt-8 flex flex-wrap gap-3"
              >
                <ActionLink to="/register">
                  Get started <ArrowRight size={16} aria-hidden="true" />
                </ActionLink>
                <ActionLink href="#how-it-works" secondary>
                  Explore how it works{" "}
                  <ArrowDown size={16} aria-hidden="true" />
                </ActionLink>
              </motion.div>
              <motion.p
                variants={staggerItem}
                className="mt-5 text-xs text-secondary"
              >
                New to BugTrace? Create an account to begin.
              </motion.p>
            </motion.div>
            <ProductPreview />
          </div>
        </section>

        <AnimatedSection
          aria-labelledby="problem-heading"
          className="py-20 sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="The challenge"
              title="When bug reports lack context, everyone loses time."
              description="A short message may identify a problem, but not explain how to see it, what should have happened, or where the investigation stands."
            />
            <h2 id="problem-heading" className="sr-only">
              Problems BugTrace helps teams address
            </h2>
            <motion.ul
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.12 }}
              variants={staggerContainer}
              className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            >
              {problems.map((problem, index) => (
                <motion.li
                  key={problem}
                  variants={staggerItem}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className="flex gap-3 rounded-xl border border-border bg-surface p-4 transition-shadow hover:shadow-[var(--panel-shadow)]"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-danger-soft text-xs font-semibold text-danger">
                    0{index + 1}
                  </span>
                  <p className="text-sm leading-6 text-secondary">{problem}</p>
                </motion.li>
              ))}
            </motion.ul>
          </div>
        </AnimatedSection>

        <AnimatedSection
          id="why-bugtrace"
          variant="fadeIn"
          className="scroll-mt-24 bg-[#171717] py-20 text-white sm:py-24"
        >
          <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:px-8">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.25 }}
              variants={revealVariants.fadeLeft}
            >
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/55">
                Why BugTrace
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                Keep the issue and its context together.
              </h2>
              <p className="mt-4 max-w-md text-sm leading-7 text-white/65 sm:text-base">
                BugTrace brings reports, reproduction details, team discussion,
                and issue progress into a shared workspace—without replacing
                your team’s engineering tools.
              </p>
            </motion.div>
            <motion.ul
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.15 }}
              variants={staggerContainer}
              className="grid gap-3 sm:grid-cols-2"
            >
              {[
                [
                  "Report with structure",
                  "Capture clear steps and expected vs. actual results.",
                ],
                [
                  "Collaborate in context",
                  "Keep comments and attachments beside the issue.",
                ],
                [
                  "Know what needs attention",
                  "Use assignments, statuses, and notifications to follow work.",
                ],
                [
                  "Organize by team and project",
                  "Separate bug reports into workspaces and projects.",
                ],
              ].map(([title, detail]) => (
                <motion.li
                  key={title}
                  variants={staggerItem}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className="rounded-xl border border-white/15 bg-white/[0.04] p-4 transition-colors hover:bg-white/[0.07]"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white">
                    <Check size={16} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-sm font-semibold">{title}</h3>
                  <p className="mt-1.5 text-xs leading-5 text-white/60">
                    {detail}
                  </p>
                </motion.li>
              ))}
            </motion.ul>
          </div>
        </AnimatedSection>

        <section
          id="how-it-works"
          className="scroll-mt-24 border-b border-border/70 py-20 sm:py-24"
        >
          <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <motion.div
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.35 }}
                variants={revealVariants.fadeLeft}
              >
                <SectionHeading
                  eyebrow="How it works"
                  title="A practical workflow, from first report to follow-up."
                  description="Start with a workspace and project, then give your team a shared place to investigate each issue."
                />
                <ActionLink to="/register">
                  Create your account{" "}
                  <ArrowRight size={16} aria-hidden="true" />
                </ActionLink>
              </motion.div>
            </div>
            <motion.ol
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.12 }}
              variants={staggerContainer}
              className="pt-1"
            >
              {steps.map((step, index) => (
                <StepCard
                  key={step.number}
                  {...step}
                  last={index === steps.length - 1}
                />
              ))}
            </motion.ol>
          </div>
        </section>

        <AnimatedSection id="features" className="scroll-mt-24 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="What you can do"
              title="Built around the details that move a bug forward."
              description="BugTrace features are designed to make bug reports easier to understand, discuss, and track across a team."
              centered
            />
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.1 }}
              variants={staggerContainer}
              className="mt-11 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {features.map((feature) => (
                <FeatureCard key={feature.title} {...feature} />
              ))}
            </motion.div>
          </div>
        </AnimatedSection>

        <AnimatedSection
          variant="fadeRight"
          className="border-y border-border/70 bg-surface py-20 sm:py-24"
        >
          <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-start lg:px-8">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.25 }}
              variants={revealVariants.fadeLeft}
            >
              <SectionHeading
                eyebrow="Who it's for"
                title="A shared place for QA and development."
                description="BugTrace gives each role a clearer handoff: QA can show how to reproduce a problem, and developers can discuss, own, and track the follow-up."
              />
            </motion.div>
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.1 }}
              variants={staggerContainer}
              className="grid gap-3 sm:grid-cols-2"
            >
              {[
                {
                  title: "QA testers",
                  copy: "Document test findings with reproduction steps, results, and evidence.",
                },
                {
                  title: "Software developers",
                  copy: "Review issue context, discuss a report, and follow assigned work.",
                },
                {
                  title: "Development teams",
                  copy: "Coordinate bugs through shared workspaces, projects, and comments.",
                },
                {
                  title: "Team managers",
                  copy: "Manage workspace members and projects with the manager role.",
                },
              ].map((audience) => (
                <motion.article
                  key={audience.title}
                  variants={staggerItem}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className="rounded-xl border border-border bg-page p-4 transition-shadow hover:shadow-[var(--panel-shadow)]"
                >
                  <h3 className="text-sm font-semibold text-primary">
                    {audience.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-secondary">
                    {audience.copy}
                  </p>
                </motion.article>
              ))}
              <motion.p
                variants={staggerItem}
                className="text-xs leading-5 text-secondary sm:col-span-2"
              >
                Software houses can organize work by workspace and project. Team
                members can be invited by email when they already have a
                BugTrace account.
              </motion.p>
            </motion.div>
          </div>
        </AnimatedSection>

        <AnimatedSection
          aria-labelledby="getting-started-heading"
          className="py-20 sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl border border-border bg-surface p-6 sm:p-10 lg:p-12">
              <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
                <motion.div
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.15 }}
                  variants={revealVariants.fadeLeft}
                >
                  <p className="eyebrow">Getting started</p>
                  <h2
                    id="getting-started-heading"
                    className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl"
                  >
                    Your first bug report is just a few steps away.
                  </h2>
                  <p className="mt-4 text-sm leading-7 text-secondary">
                    Create your account, choose where your team works, and start
                    with a project.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <ActionLink to="/register">
                      Create account <ArrowRight size={16} aria-hidden="true" />
                    </ActionLink>
                    <ActionLink to="/login" secondary>
                      Log in
                    </ActionLink>
                  </div>
                </motion.div>
                <motion.ol
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.1 }}
                  variants={staggerContainer}
                  className="space-y-5"
                >
                  {[
                    [
                      "Register",
                      "Enter your name, email address, and password.",
                    ],
                    [
                      "Sign in",
                      "Use your registered email and password to log in.",
                    ],
                    [
                      "Select or create a workspace",
                      "Create a workspace or accept an invitation from Notifications.",
                    ],
                    [
                      "Create a project and report a bug",
                      "Open a project, select Report a bug, and fill in the available details.",
                    ],
                  ].map(([title, detail], index) => (
                    <motion.li
                      key={title}
                      variants={staggerItem}
                      className="flex gap-3"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-elevated text-xs font-semibold text-primary">
                        {index + 1}
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-primary">
                          {title}
                        </h3>
                        <p className="mt-1 text-sm leading-6 text-secondary">
                          {detail}
                        </p>
                      </div>
                    </motion.li>
                  ))}
                </motion.ol>
              </div>
            </div>
          </div>
        </AnimatedSection>

        <AnimatedSection
          id="faq"
          variant="fadeIn"
          className="scroll-mt-24 border-t border-border/70 bg-surface py-20 sm:py-24"
        >
          <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.65fr_1.35fr] lg:px-8">
            <div>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-elevated text-primary">
                <CircleHelp size={20} aria-hidden="true" />
              </span>
              <p className="eyebrow mt-5">FAQ</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary">
                Common questions
              </h2>
              <p className="mt-3 text-sm leading-6 text-secondary">
                A quick introduction to how BugTrace works.
              </p>
            </div>
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.08 }}
              variants={staggerContainer}
              className="divide-y divide-border border-y border-border"
            >
              {questions.map((item) => (
                <motion.div key={item.question} variants={staggerItem}>
                  <FaqItem {...item} />
                </motion.div>
              ))}
            </motion.div>
          </div>
        </AnimatedSection>

        <AnimatedSection className="px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 rounded-3xl bg-[#171717] px-6 py-10 text-white sm:px-10 lg:flex-row lg:items-center lg:px-12 lg:py-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/55">
                Ready when you are
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                Ready to improve your bug reporting workflow?
              </h2>
              <p className="mt-3 text-sm leading-6 text-white/65 sm:text-base">
                Bring your QA and development workflow together with BugTrace.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                <Link
                  to="/register"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#171717] transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Create account <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </motion.div>
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                <Link
                  to="/login"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/25 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Log in
                </Link>
              </motion.div>
            </div>
          </div>
        </AnimatedSection>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <Brand />
              <p className="mt-3 max-w-sm text-sm leading-6 text-secondary">
                Structured bug reports and a clearer way for QA and development
                teams to work through issues together.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-primary">Explore</h2>
              <ul className="mt-3 space-y-2.5">
                {navigation.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="text-sm text-secondary transition-colors hover:text-primary"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-primary">
                Your account
              </h2>
              <ul className="mt-3 space-y-2.5">
                <li>
                  <Link
                    to="/login"
                    className="text-sm text-secondary hover:text-primary"
                  >
                    Log in
                  </Link>
                </li>
                <li>
                  <Link
                    to="/register"
                    className="text-sm text-secondary hover:text-primary"
                  >
                    Create account
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-9 flex flex-col gap-2 border-t border-border pt-5 text-xs text-secondary sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} BugTrace. All rights reserved.</p>
            <p className="inline-flex items-center gap-1.5">
              <Bell size={13} aria-hidden="true" />
              Bug updates and team notifications in one place.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
