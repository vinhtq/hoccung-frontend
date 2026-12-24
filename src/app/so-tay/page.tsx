"use client";

import { useCallback, useEffect, useState } from "react";
import { RichText } from "@/components/chat/rich-text";
import { type GameEnd, GameOver } from "@/components/fun/games";
import { RoundPlayer } from "@/components/fun/habits";
import { LearnerHeader } from "@/components/learn/learner-header";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { api, errorText, type MistakeBook, type MistakeEntry, subjectById } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useLearner } from "@/lib/use-learner";

function when(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("vi-VN", { weekday: "long", hour: "2-digit", minute: "2-digit" });
}

/** Sổ tay lỗi sai: every topic with a wrong first try, the questions and the solution; a day later the
 *  learner does new questions of it, right twice in a row clears it (with stars). */
export default function MistakesPage() {
  const { profile } = useLearner();
  const [book, setBook] = useState<MistakeBook | null>(null);
  const [playing, setPlaying] = useState<string | "all" | null>(null);
  const [end, setEnd] = useState<GameEnd | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    api.mistakes().then(setBook, (e) => setError(errorText(e)));
  }, []);
  useEffect(() => {
    if (profile) reload();
  }, [profile, reload]);
  const start = useCallback(() => api.startMistakes(playing === "all" ? undefined : (playing ?? undefined)), [playing]);

  if (!profile) return <div className="min-h-dvh" />;
  const fun = profile.fun_effects ?? profile.school_level === "primary";
  const back = () => {
    setPlaying(null);
    setEnd(null);
    reload();
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <LearnerHeader profile={profile} />
      <main className="mx-auto w-full max-w-[900px] flex-1 px-5 py-8">
        {error && <Notice tone="bad">{error}</Notice>}
        {playing ? (
          <>
            <button type="button" onClick={back} className="mb-4 text-sm font-bold text-violet hover:underline">
              ← Về sổ tay
            </button>
            {end ? (
              <GameOver end={end} fun={fun} onBack={back} onAgain={back} />
            ) : (
              <RoundPlayer start={start} title="📒 Làm lại lỗi sai" fun={fun} onEnd={setEnd} />
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex-1">
                <h1 className="text-[26px] font-extrabold">Sổ tay lỗi sai 📒</h1>
                <p className="mt-1 text-sm text-sub">
                  Câu nào sai ở lần đầu sẽ vào đây. Sau một ngày, làm lại câu mới cùng dạng: đúng {book?.need ?? 2} lần
                  liên tiếp là xoá được lỗi, +{book?.stars ?? 2} ⭐.
                </p>
              </div>
              {book && book.ready > 0 && (
                <Button onClick={() => setPlaying("all")}>Làm lại {book.ready} chủ đề đã đến lúc</Button>
              )}
            </div>
            {book && book.fixed_week > 0 && (
              <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 font-bold text-emerald-800 ring-1 ring-emerald-200">
                🎉 Tuần này bạn đã sửa được {book.fixed_week} lỗi sai!
              </p>
            )}
            {!book ? (
              <p className="py-10 text-center text-sub">Đang mở sổ tay…</p>
            ) : book.open.length === 0 ? (
              <p className="mt-8 rounded-3xl bg-white p-8 text-center text-sub ring-1 ring-line">
                Sổ tay đang trống. Không sao nếu làm sai: sai là cách để học, câu sai sẽ được ghi lại ở đây.
              </p>
            ) : (
              <div className="mt-6 space-y-3">
                {book.open.map((m) => (
                  <Entry key={m.id} m={m} onRedo={() => setPlaying(m.id)} />
                ))}
              </div>
            )}
            {book && book.fixed.length > 0 && (
              <section className="mt-10">
                <h2 className="text-lg font-extrabold">Đã sửa xong ✅</h2>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {book.fixed.map((m) => (
                    <li key={m.id} className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-800">
                      {m.name}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Entry({ m, onRedo }: { m: MistakeEntry; onRedo: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-3xl bg-white p-4 ring-1 ring-line">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[200px] flex-1">
          <div className="text-xs font-bold text-sub">{subjectById(m.subject)?.name ?? m.subject}</div>
          <div className="font-extrabold">{m.name}</div>
          <div className="mt-1 flex items-center gap-2 text-sm text-sub">
            <span aria-label={`Đúng liên tiếp ${m.streak}/${m.need}`}>
              {Array.from({ length: m.need }, (_, i) => (
                <span
                  key={i}
                  className={cn("mr-1 inline-block h-3 w-3 rounded-full", i < m.streak ? "bg-emerald-500" : "bg-slate-200")}
                />
              ))}
            </span>
            Sai {m.times} lần
          </div>
        </div>
        {m.ready ? (
          <Button onClick={onRedo}>Làm lại</Button>
        ) : (
          <span className="text-sm text-sub">Làm lại được từ {when(m.ready_at)}</span>
        )}
        <button type="button" onClick={() => setOpen(!open)} className="text-sm font-bold text-violet hover:underline">
          {open ? "Ẩn câu sai" : "Xem câu sai"}
        </button>
      </div>
      {open && (
        <div className="mt-3 space-y-3">
          {m.examples.map((e, i) => (
            <div key={i} className="rounded-2xl bg-slate-50 p-3 text-sm">
              <RichText text={e.prompt} />
              {e.answer && (
                <p className="mt-2">
                  Bạn đã trả lời: <b className="text-bad">{e.answer}</b>
                </p>
              )}
              {e.solution.display && (
                <p className="mt-1">
                  Đáp án: <b className="text-emerald-700">{e.solution.display}</b>
                </p>
              )}
              {e.solution.explain && <p className="mt-1 text-sub">{e.solution.explain}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
