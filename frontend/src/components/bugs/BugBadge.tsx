import type { BugPriority, BugSeverity, BugStatus } from "../../types/bug";

type BugBadgeProps =
  | { kind: "status"; value: BugStatus }
  | { kind: "severity"; value: BugSeverity }
  | { kind: "priority"; value: BugPriority };

function getTone({ kind, value }: BugBadgeProps) {
  if (kind === "status") {
    if (value === "fixed" || value === "closed") return "badge-success";
    if (value === "rejected") return "badge-danger";
    if (value === "assigned" || value === "reopened") return "badge-warning";
    if (value === "new" || value === "under_review" || value === "in_progress") return "badge-info";
    return "badge-neutral";
  }
  if (kind === "severity") {
    if (value === "critical" || value === "high") return "badge-danger";
    if (value === "medium") return "badge-warning";
    return "badge-info";
  }
  if (value === "urgent") return "badge-danger";
  if (value === "high") return "badge-warning";
  if (value === "low") return "badge-info";
  return "badge-neutral";
}

const labelize = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function BugBadge(props: BugBadgeProps) {
  const label = labelize(props.value);

  return (
    <span className={getTone(props)} aria-label={`${props.kind}: ${label}`}>
      {label}
    </span>
  );
}
