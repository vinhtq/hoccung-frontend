"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { type GameEnd, GameOver } from "@/components/fun/games";
import { RoundPlayer } from "@/components/fun/habits";
import { LearnerHeader } from "@/components/learn/learner-header";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { ApiError, api, type ExamPlan, errorText, LEVEL_STYLE, type Subject, subjectById } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useLearner } from "@/lib/use-learner";

function day(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("vi-VN", { day: "numeric", month: "numeric" });
}

/** Lộ trình ôn thi (lớp 9, lớp 12): the weeks to the exam, worked out again from the learner's
 *  progress, and timed practice tests over the exam's scope. */
export default function ExamPage() {
  const { profile } = useLearner();
  const [subject, setSubject] = useState<Subject>("math");
  const [plan, setPlan] = useState<ExamPlan | null>(null);
  const [none, setNone] = useState(false);
  const [mock, setMock] = useState(false);
  const [end, setEnd] = useState<GameEnd | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    api.examPlan(subject).then(setPlan, (e) => {
      if (e instanceof ApiError && e.status === 404) setNone(true);
      else setError(errorText(e));
    });
  }, [subject]);
  useEffect(() => {
    if (profile) reload();
  }, [profile, reload]);
  const start = useCallback(() => api.startMock(subject), [subject]);

  if (!profile) return <div className="min-h-dvh" />;
  const fun = profile.fun_effects ?? profile.school_level === "primary";
  const back = () => {
    setMock(false);
    setEnd(null);
    reload();
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <LearnerHeader profile={profile} />
      <main className="mx-auto w-full max-w-[1000px] flex-1 px-5 py-8">
        {error && <Notice tone="bad">{error}</Notice>}
        {none ? (
          <p className="rounded-3xl bg-white p-8 text-center text-sub ring-1 ring-line">
            Lộ trình ôn thi dành cho lớp 9 (thi vào lớp 10) và lớp 12 (thi tốt nghiệp THPT).
          </p>
        ) : mock ? (
          <>
            <button type="button" onClick={back} className="mb-4 text-sm font-bold text-violet hover:underline">
              ← Về lộ trình
            </button>
            {end ? (
              <GameOver end={end} fun={fun} onBack={back} onAgain={() => setEnd(null)} />
            ) : (
              <RoundPlayer
                start={start}
                title={`📝 Đề thi thử ${subjectById(subject, profile).name}`}
                fun={fun}
                onEnd={setEnd}
              />
            )}
          </>
        ) : !plan ? (
          <p className="py-10 text-center text-sub">Đang lập lộ trình…</p>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex-1">
                <h1 className="text-[26px] font-extrabold">Lộ trình ôn thi 🗓️</h1>
                <p className="mt-1 text-sub">
                  {plan.exam.name}: còn khoảng <b>{plan.exam.days} ngày</b> (ngày thi dự kiến {day(plan.exam.date)},
                  mỗi năm có thể khác).
                </p>
              </div>
              <div role="tablist" aria-label="Môn thi" className="flex flex-wrap gap-2">
                {plan.subjects.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="tab"
                    aria-selected={subject === s}
                    onClick={() => {
                      setPlan(null);
                      setSubject(s);
                    }}
                    className={cn(
                      "rounded-full px-4 py-2 text-sm font-bold ring-1",
                      subject === s ? "bg-violet text-white ring-violet" : "bg-white ring-line",
                    )}
                  >
                    {subjectById(s, profile).name}
                  </button>
                ))}
              </div>
            </div>

            <section className="mt-6 rounded-3xl bg-white p-5 ring-1 ring-line">
              <h2 className="font-extrabold">
                Phạm vi thi: lớp {plan.scope.grades.join(" và ")} · {plan.scope.total} chủ đề
              </h2>
              <div className="mt-3 flex h-4 overflow-hidden rounded-full bg-slate-100">
                {(["strong", "learning", "weak"] as const).map((k) => (
                  <div
                    key={k}
                    style={{ width: `${(100 * plan.scope[k]) / Math.max(1, plan.scope.total)}%`, background: LEVEL_STYLE[k].color }}
                    title={`${LEVEL_STYLE[k].name}: ${plan.scope[k]}`}
                  />
                ))}
              </div>
              <p className="mt-2 text-sm text-sub">
                Vững {plan.scope.strong} · Đang tiến bộ {plan.scope.learning} · Cần luyện {plan.scope.weak} · Chưa học{" "}
                {plan.scope.new}
              </p>
            </section>

            <section className="mt-6 grid gap-4 md:grid-cols-[1fr_300px]">
              <ol className="space-y-2">
                {plan.weeks.map((w) => (
                  <li
                    key={w.n}
                    className={cn(
                      "rounded-2xl bg-white p-4 ring-1",
                      w.current ? "ring-2 ring-violet" : "ring-line",
                      w.kind === "final" && "bg-rose-50",
                    )}
                  >
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-xs font-bold text-sub">
                        Tuần {w.n} · {day(w.start)}–{day(w.end)}
                      </span>
                      {w.current && <span className="rounded-full bg-violet px-2 text-xs font-bold text-white">Tuần này</span>}
                    </div>
                    <div className="mt-1 font-bold">{w.title}</div>
                    {w.current && w.skills.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {w.skills.map((s) => (
                          <Link
                            key={s.code}
                            href={`/luyen-tap?subject=${subject}&skill=${encodeURIComponent(s.code)}`}
                            className="rounded-full px-3 py-1 text-sm font-bold"
                            style={{ background: LEVEL_STYLE[s.level].bg, color: LEVEL_STYLE[s.level].color }}
                          >
                            Luyện: {s.name} →
                          </Link>
                        ))}
                      </div>
                    )}
                    {w.current && w.kind === "final" && (
                      <Link href="/so-tay" className="mt-2 inline-block text-sm font-bold text-violet hover:underline">
                        Mở sổ tay lỗi sai →
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
              <aside className="space-y-3">
                <div className="rounded-3xl bg-violet-50 p-5 ring-1 ring-violet-100">
                  <h2 className="font-extrabold">📝 Đề thi thử</h2>
                  <p className="mt-1 text-sm text-sub">
                    {plan.mock.questions} câu · {plan.mock.minutes} phút · chấm thang điểm 10. +{plan.mock.stars} ⭐ mỗi ngày.
                  </p>
                  <p className="mt-2 text-xs text-sub">{plan.mock.note}</p>
                  <Button className="mt-3 w-full" onClick={() => setMock(true)}>
                    Làm đề thi thử
                  </Button>
                </div>
                {plan.mocks.length > 0 && (
                  <div className="rounded-3xl bg-white p-5 ring-1 ring-line">
                    <h3 className="font-extrabold">Các lần thi thử</h3>
                    <ul className="mt-2 space-y-1 text-sm">
                      {plan.mocks.map((m, i) => (
                        <li key={i} className="flex justify-between">
                          <span className="text-sub">{day(m.day)}</span>
                          <b>{m.score.toLocaleString("vi-VN")} điểm</b>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </aside>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
