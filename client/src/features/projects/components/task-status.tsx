import {
  CheckCircle2,
  Circle,
  CircleDot,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { TaskStatus } from "@workforce/shared";

// Status icons are static labels — spinners are reserved for actual live
// activity (the streaming run view has its own).
export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; icon: LucideIcon; className: string }
> = {
  pending: {
    label: "Pending",
    icon: Circle,
    className: "text-muted-foreground",
  },
  in_progress: {
    label: "In progress",
    icon: CircleDot,
    className: "text-blue-600 dark:text-blue-400",
  },
  completed: {
    label: "Completed",
    icon: CheckCircle2,
    className: "text-emerald-600 dark:text-emerald-400",
  },
  failed: {
    label: "Failed",
    icon: XCircle,
    className: "text-destructive",
  },
};

export function TaskStatusIcon({ status }: { status: TaskStatus }) {
  const meta = TASK_STATUS_META[status];
  return <meta.icon className={`size-4 shrink-0 ${meta.className}`} />;
}
