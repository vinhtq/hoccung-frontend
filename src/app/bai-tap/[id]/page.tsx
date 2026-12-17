"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ExercisePlayer } from "@/components/learn/exercise-player";
import { HomeworkStatus } from "@/components/learn/homework-status";
import { LearnerHeader } from "@/components/learn/learner-header";
import { Notice } from "@/components/ui/card";
import { api, errorText, type HomeworkDetail, type ItemState } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useLearner } from "@/lib/use-learner";

const EMPTY: ItemState = { tries: 0, solved: false, done: false, reveal: false };

// Bài tập · chi tiết: the question list on the left (state per question), the player on the right.
export default function HomeworkPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useLearner();
  const [hw, setHw] = useState<HomeworkDetail | null>(null);
  const [current, setCurrent] = useState(0);
  const [error, setError] = useState<string | null>(null);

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

  function goNext() {
    if (!hw) return;
    const n = hw.items.length;
    for (let k = 1; k <= n; k++) {
      const j = (current + k) % n;
      if (!hw.items[j].state?.done) return setCurrent(j);
    }
    setCurrent((c) => Math.min(n - 1, c + 1));
  }

  const item = hw?.items[current];
  const allDone = hw ? hw.items.every((i) => i.state?.done) : false;

  return (
    <div className="flex min-h-dvh flex-col">
      <LearnerHeader profile={profile} />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-6">
        <Link href="/bai-tap" className="inline-flex items-center gap-1 text-sm font-semibold text-violet">
          <ArrowLeft className="h-4 w-4" /> Bài tập
        </Link>
        {error && (
          <Notice tone="bad" className="mt-4">
            {error}
          </Notice>
        )}
        {hw && (
          <>
            <div className="mt-2 mb-5 flex flex-wrap items-center gap-3">
              <h1 className="text-[24px] font-extrabold">{hw.title}</h1>
              <HomeworkStatus status={hw.status} />
              <span className="text-sm text-sub">
                {hw.done}/{hw.total} câu · đúng {hw.solved} · hạn {new Date(hw.due_at).toLocaleDateString("vi-VN")}
              </span>
            </div>
            {allDone && (
              <Notice tone="ok" className="mb-5">
                Bạn đã làm xong bài này: đúng {hw.solved}/{hw.total} câu. Câu nào chưa hiểu, bấm «Hỏi gia sư» nhé.
              </Notice>
            )}
            <div className="flex flex-col gap-5 md:flex-row">
              <aside className="md:w-[220px] md:shrink-0">
                <div className="grid grid-cols-6 gap-2 md:grid-cols-4">
                  {hw.items.map((it, i) => {
                    const s = it.state ?? EMPTY;
                    return (
                      <button
                        key={it.id}
                        onClick={() => setCurrent(i)}
                        title={it.skill_name}
                        className={cn(
                          "h-11 rounded-xl border-2 text-sm font-bold",
                          s.solved
                            ? "border-ok-bg bg-ok-bg text-ok"
                            : s.done
                              ? "border-bad-bg bg-bad-bg text-bad"
                              : s.tries > 0
                                ? "border-warn-bg bg-warn-bg text-warn"
                                : "border-line bg-white text-sub",
                          i === current && "border-violet",
                        )}
                      >
                        {i + 1}
                      </button>
                    );
                  })}
                </div>
                <ul className="mt-4 hidden space-y-1 text-xs text-sub md:block">
                  <li>
                    <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-ok" />
                    Đúng
                  </li>
                  <li>
                    <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-warn" />
                    Đang thử lại
                  </li>
                  <li>
                    <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-bad" />
                    Hết lượt thử
                  </li>
                </ul>
              </aside>
              <div className="min-w-0 flex-1">
                {item && (
                  <ExercisePlayer
                    key={item.id}
                    item={item}
                    homeworkId={hw.id}
                    nextLabel={allDone ? "Xem câu tiếp" : "Câu tiếp theo"}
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
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
