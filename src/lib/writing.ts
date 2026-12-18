import type { WritingLevel } from "@/lib/api";

/** Ngữ văn writing feedback: how each checklist level is shown (learner page and parent report). */
export const LEVEL: Record<WritingLevel, { text: string; mark: string; cls: string }> = {
  dat: { text: "Đạt", mark: "✓", cls: "bg-ok-bg text-ok" },
  gan_dat: { text: "Gần đạt", mark: "◐", cls: "bg-warn-bg text-warn" },
  chua_dat: { text: "Chưa đạt", mark: "○", cls: "bg-bad-bg text-bad" },
};

export const FORM_TEXT = { doan_van: "Đoạn văn", bai_van: "Bài văn" } as const;
