"use client";

import { Check } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/card";
import type { Book, HomeworkDifficulty, HomeworkIn, Subject } from "@/lib/api";
import { cn } from "@/lib/cn";

export const MAX_TOPICS = 6;

const DIFFICULTY: { id: HomeworkDifficulty; label: string }[] = [
  { id: "auto", label: "Theo tiến độ" },
  { id: "easy", label: "Dễ" },
  { id: "medium", label: "Vừa" },
  { id: "hard", label: "Khó" },
  { id: "mixed", label: "Từ dễ đến khó" },
];

type Topic = { code: string; name: string };
type Group = { key: string; title: string; badge?: string; topics: Topic[] };

/** Chapters of the textbook (lessons inside), or, without book data, skills by grade. */
function groupsOf(book: Book | null, skills: { code: string; name: string; grade: number }[]): Group[] {
  if (book && book.chapters.length > 0) {
    return book.chapters.map((c) => {
      const seen = new Set<string>();
      const topics: Topic[] = [];
      for (const l of c.lessons)
        for (const s of l.skills)
          if (!seen.has(s.code)) {
            seen.add(s.code);
            topics.push({ code: s.code, name: s.name });
          }
      return {
        key: c.code,
        title: `Chương ${c.n}. ${c.name}`,
        badge: c.status === "current" ? "Đang học" : c.status === "upcoming" ? "Chưa học" : undefined,
        topics,
      };
    });
  }
  const grades = [...new Set(skills.map((s) => s.grade))].sort((a, b) => b - a);
  return grades.map((g) => ({
    key: `grade-${g}`,
    title: `Lớp ${g}`,
    topics: skills.filter((s) => s.grade === g).map((s) => ({ code: s.code, name: s.name })),
  }));
}

// Phiếu bài tập: either Học cùng picks the questions (weak spots, this week's lesson, review), or
// the learner/parent picks up to six topics (a whole chapter, one or two lessons), how many
// questions and how hard. Questions never repeat ones the learner has already had.
export function WorksheetBuilder({
  subject,
  book,
  skills,
  preset,
  withDue,
  busy,
  submitLabel,
  onCreate,
}: {
  subject: Subject;
  book: Book | null;
  /** Fallback topic list when the subject has no textbook data (already filtered to the learner). */
  skills: { code: string; name: string; grade: number }[];
  /** A topic to start with (the parent clicked a skill in the report). */
  preset?: string;
  withDue?: boolean;
  busy: boolean;
  submitLabel: string;
  onCreate: (body: HomeworkIn) => void;
}) {
  const [mode, setMode] = useState<"auto" | "topics">(preset ? "topics" : "auto");
  const [picked, setPicked] = useState<string[]>(preset ? [preset] : []);
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState<HomeworkDifficulty>("auto");
  const [due, setDue] = useState(7);
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const groups = useMemo(() => groupsOf(book, skills), [book, skills]);
  const names = useMemo(() => new Map(groups.flatMap((g) => g.topics.map((t) => [t.code, t.name]))), [groups]);

  useEffect(() => {
    if (!preset) return;
    setMode("topics");
    setPicked((p) => (p.includes(preset) ? p : [preset, ...p].slice(0, MAX_TOPICS)));
  }, [preset]);

  useEffect(() => {
    // The chapter the class is on starts open.
    setOpen((o) => o ?? groups.find((g) => g.badge === "Đang học")?.key ?? groups[0]?.key ?? null);
  }, [groups]);

  // A new subject: start again from the preset topic.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only on a subject change
  useEffect(() => setPicked(preset ? [preset] : []), [subject]);

  function toggle(codes: string[]) {
    setNote(null);
    setPicked((p) => {
      const all = codes.every((c) => p.includes(c));
      if (all) return p.filter((c) => !codes.includes(c));
      const next = [...p, ...codes.filter((c) => !p.includes(c))];
      if (next.length > MAX_TOPICS) setNote(`Một phiếu có tối đa ${MAX_TOPICS} chủ đề — đã lấy ${MAX_TOPICS} chủ đề đầu.`);
      return next.slice(0, MAX_TOPICS);
    });
  }

  const current = groups.find((g) => g.badge === "Đang học");
  const doneGroups = groups.filter((g) => !g.badge && book);
  const previous = current ? doneGroups.filter((g) => groups.indexOf(g) < groups.indexOf(current)).at(-1) : doneGroups.at(-1);
  const ready = mode === "auto" || picked.length > 0;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    onCreate({
      subject,
      count,
      difficulty,
      skills: mode === "topics" ? picked : [],
      ...(withDue ? { due_in_days: due } : {}),
    });
  }

  const chip = (active: boolean) =>
    cn(
      "rounded-full px-3.5 py-1.5 text-sm font-semibold transition",
      active ? "bg-violet text-white" : "border border-line bg-white text-sub hover:text-ink",
    );

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <Label>Chọn câu hỏi</Label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={chip(mode === "auto")} onClick={() => setMode("auto")}>
            Học cùng tự chọn theo tiến độ
          </button>
          <button type="button" className={chip(mode === "topics")} onClick={() => setMode("topics")}>
            Tự chọn chủ đề
          </button>
        </div>
        {mode === "auto" && (
          <p className="mt-2 text-sm text-sub">
            Trộn chỗ còn yếu, bài trên lớp tuần này và một ít ôn lại — không lấy bài chưa học.
          </p>
        )}
      </div>

      {mode === "topics" && (
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {current && (
              <button type="button" className={chip(false)} onClick={() => toggle(current.topics.map((t) => t.code))}>
                + Chương đang học
              </button>
            )}
            {previous && (
              <button type="button" className={chip(false)} onClick={() => toggle(previous.topics.map((t) => t.code))}>
                + Ôn chương trước
              </button>
            )}
            <span className="ml-auto text-sm text-sub">
              Đã chọn {picked.length}/{MAX_TOPICS} chủ đề
            </span>
          </div>
          {picked.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {picked.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => toggle([c])}
                  className="rounded-full bg-violet-50 px-3 py-1 text-sm font-semibold text-violet hover:bg-violet-100"
                  title="Bỏ chủ đề này"
                >
                  {names.get(c) ?? c} ×
                </button>
              ))}
            </div>
          )}
          {note && <p className="mb-2 text-sm text-amber-800">{note}</p>}
          <div className="max-h-[360px] divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {groups.map((g) => {
              const all = g.topics.length > 0 && g.topics.every((t) => picked.includes(t.code));
              return (
                <div key={g.key}>
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => setOpen((o) => (o === g.key ? null : g.key))}
                      className="min-w-0 flex-1 truncate text-left text-sm font-bold"
                    >
                      {g.title}
                      {g.badge && (
                        <span
                          className={cn(
                            "ml-2 rounded-full px-2 py-0.5 text-xs font-semibold",
                            g.badge === "Đang học" ? "bg-violet-50 text-violet" : "bg-line text-sub",
                          )}
                        >
                          {g.badge}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggle(g.topics.map((t) => t.code))}
                      className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-violet hover:bg-violet-50"
                    >
                      {all ? "Bỏ cả chương" : "Chọn cả chương"}
                    </button>
                  </div>
                  {open === g.key && (
                    <div className="flex flex-wrap gap-2 px-3 pb-3">
                      {g.topics.map((t) => {
                        const on = picked.includes(t.code);
                        return (
                          <button
                            type="button"
                            key={t.code}
                            onClick={() => toggle([t.code])}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-left text-sm",
                              on ? "border-violet bg-violet-50 font-semibold text-violet" : "border-line bg-white",
                            )}
                          >
                            {on && <Check className="size-3.5" />}
                            {t.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-[1fr_2fr] lg:grid-cols-[auto_1fr_auto_auto]">
        <div>
          <Label htmlFor="ws-count">Số câu</Label>
          <select
            id="ws-count"
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="h-11 w-full rounded-xl border border-line bg-white px-3 text-[15px]"
          >
            {[5, 10, 15, 20, 30].map((n) => (
              <option key={n} value={n}>
                {n} câu
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label>Độ khó</Label>
          <div className="flex flex-wrap gap-2">
            {DIFFICULTY.map((d) => (
              <button type="button" key={d.id} className={chip(difficulty === d.id)} onClick={() => setDifficulty(d.id)}>
                {d.label}
              </button>
            ))}
          </div>
        </div>
        {withDue && (
          <div>
            <Label htmlFor="ws-due">Hạn</Label>
            <select
              id="ws-due"
              value={due}
              onChange={(e) => setDue(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-line bg-white px-3 text-[15px]"
            >
              {[1, 3, 7, 14].map((n) => (
                <option key={n} value={n}>
                  {n} ngày
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="flex items-end">
          <Button type="submit" disabled={busy || !ready}>
            {busy ? "Đang tạo…" : submitLabel}
          </Button>
        </div>
      </div>
      {mode === "topics" && picked.length > 1 && (
        <p className="text-sm text-sub">
          {count} câu chia đều cho {picked.length} chủ đề, xếp theo từng chủ đề.
        </p>
      )}
    </form>
  );
}
