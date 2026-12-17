import type { HomeworkSummary } from "@/lib/api";
import { cn } from "@/lib/cn";

const STYLE: Record<HomeworkSummary["status"], { text: string; cls: string }> = {
  open: { text: "Đang làm", cls: "bg-violet-50 text-violet" },
  overdue: { text: "Quá hạn", cls: "bg-warn-bg text-warn" },
  done: { text: "Đã xong", cls: "bg-ok-bg text-ok" },
};

export function HomeworkStatus({ status }: { status: HomeworkSummary["status"] }) {
  const s = STYLE[status];
  return <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-bold", s.cls)}>{s.text}</span>;
}
