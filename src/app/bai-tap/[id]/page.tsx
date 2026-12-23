"use client";

import { Maximize2, Minimize2, X } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ExercisePlayer } from "@/components/learn/exercise-player";
import { Notice } from "@/components/ui/card";
import { api, errorText, type HomeworkDetail, type ItemState } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useClock } from "@/lib/use-clock";
import { useFullscreen } from "@/lib/use-focus-mode";
import { useLearner } from "@/lib/use-learner";

const EMPTY: ItemState = { tries: 0, solved: false, done: false, reveal: false };

function dueText(iso: string) {
  const due = new Date(iso);
  const days = Math.round((due.getTime() - Date.now()) / 86_400_000);
  const time = due.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  if (days < 0) return `Quá hạn ${-days} ngày`;
  if (days === 0) return `Hạn hôm nay ${time}`;
  if (days === 1) return `Hạn mai ${time}`;
  return `Hạn ${due.toLocaleDateString("vi-VN")}`;
}

// Bài tập · làm bài (Penpot "Làm bài · Biểu thức toán"): a focused page with no app menu — ✕ back to
// the list, the set's title and due time, one segment per question, "Câu x / n" and a timer.
export default function HomeworkPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useLearner();
  const [hw, setHw] = useState<HomeworkDetail | null>(null);
  const [current, setCurrent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const clock = useClock();
  const fullscreen = useFullscreen();

  useEffect(() => {
    if (!profile) return;
    api.homeworkDetail(id).then(
      (d) => {
        setHw(d);
        const first = d.items.findIndex((i) => !i.state?.done);
        setCurrent(first < 0 ? 0 : first);
      },
      (e) => setError(errorText(e)),
    );
  }, [profile, id]);

  if (!profile) return <div className="min-h-dvh" />;

  // A new question starts at the top (the page stayed where the last one ended).
  useEffect(() => {
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [current]);

  function goNext() {
    if (!hw) return;
    const n = hw.items.length;
    for (let k = 1; k <= n; k++) {
      const j = (current + k) % n;
      if (!hw.items[j].state?.done) return setCurrent(j);
    }
    setCurrent((c) => (c + 1) % n);
  }

  const item = hw?.items[current];
  const allDone = hw ? hw.items.every((i) => i.state?.done) : false;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-[72px] shrink-0 items-center gap-4 border-b border-line bg-white px-5 sm:px-8">
        <Link href="/bai-tap" aria-label="Về danh sách bài tập" className="grid h-10 w-10 place-items-center rounded-full hover:bg-bg">
          <X className="h-6 w-6" />
        </Link>
        <div className="min-w-0 flex-1 md:flex-none md:basis-[320px]">
          <div className="truncate font-extrabold">{hw?.title ?? "Bài tập"}</div>
          {hw && (
            <div className="truncate text-xs text-sub">
              {dueText(hw.due_at)} · Giao bởi {hw.created_by === "parent" ? "phụ huynh" : "Học cùng"}
            </div>
          )}
        </div>
        {hw && (
          <div className="hidden flex-1 items-center justify-center gap-4 md:flex">
            <div className="flex gap-1.5">
              {hw.items.map((it, i) => {
                const s = it.state ?? EMPTY;
                return (
                  <button
                    key={it.id}
                    onClick={() => setCurrent(i)}
                    aria-label={`Câu ${i + 1}`}
                    className={cn(
                      "h-2 w-11 rounded-full",
                      s.solved
                        ? "bg-ok"
                        : s.done
                          ? "bg-bad"
                          : i === current
                            ? "bg-violet"
                            : s.tries > 0
                              ? "bg-[#f59e0b]"
                              : "bg-line",
                    )}
                  />
                );
              })}
            </div>
            <span className="text-sm font-bold">
              Câu {current + 1} / {hw.items.length}
            </span>
          </div>
        )}
        <span className="text-sm font-bold text-sub tabular-nums">⏱ {clock}</span>
        {fullscreen.available && (
          <button
            onClick={fullscreen.toggle}
            aria-label={fullscreen.on ? "Thoát toàn màn hình" : "Toàn màn hình"}
            title={fullscreen.on ? "Thoát toàn màn hình" : "Toàn màn hình"}
            className="grid h-10 w-10 place-items-center rounded-full hover:bg-bg"
          >
            {fullscreen.on ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </button>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1000px] flex-1 px-5 py-8">
        {error && <Notice tone="bad">{error}</Notice>}
        {hw && allDone && (
          <Notice tone="ok" className="mb-5">
            Bạn đã làm xong bài này: đúng {hw.solved}/{hw.total} câu. Câu nào chưa hiểu, bấm «Hỏi Học cùng» nhé.
          </Notice>
        )}
        {hw && item && (
          <ExercisePlayer
            key={item.id}
            item={item}
            homeworkId={hw.id}
            position={{ index: current, total: hw.items.length }}
            nextLabel={current + 1 < hw.items.length || !allDone ? "Câu tiếp theo →" : "Xem lại câu 1"}
            onNext={goNext}
            onAnswered={(r) =>
              setHw((h) => {
                if (!h) return h;
                const items = h.items.map((it) =>
                  it.id === item.id
                    ? {
                        ...it,
                        solution: r.solution ?? it.solution,
                        state: {
                          ...(it.state ?? EMPTY),
                          tries: r.tries,
                          done: r.done,
                          solved: (it.state?.solved ?? false) || r.correct,
                          last_feedback: r.feedback,
                        },
                      }
                    : it,
                );
                const done = items.filter((i) => i.state?.done).length;
                const solved = items.filter((i) => i.state?.solved).length;
                return { ...h, items, done, solved, status: done === h.total ? "done" : h.status };
              })
            }
          />
        )}
      </main>
    </div>
  );
}
