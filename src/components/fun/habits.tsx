"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameEnd } from "@/components/fun/games";
import { ExercisePlayer } from "@/components/learn/exercise-player";
import { Mascot, type Mood } from "@/components/mascot";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { api, errorText, type Goal, type RoundRun, type RunResult, type Wear } from "@/lib/api";
import { celebrate } from "@/lib/celebrate";
import { cn } from "@/lib/cn";

const BG: Record<string, string> = {
  nen_troi: "from-sky-100 to-sky-300",
  nen_bien: "from-cyan-100 to-blue-300",
  nen_rung: "from-lime-100 to-emerald-300",
  nen_vu_tru: "from-indigo-900 to-violet-700",
};

/** The mascot with what the learner bought in the shop: a background, a hat, glasses, a pet and a
 *  thing to hold (emoji placed around the animated character). */
export function DressedMascot({ wear, mood = "idle", size = 120 }: { wear?: Wear; mood?: Mood; size?: number }) {
  const bg = wear?.bg ? BG[wear.bg.id] : null;
  const em = (f: number) => ({ fontSize: size * f, lineHeight: 1 });
  return (
    <div
      className={cn("relative shrink-0", bg && `rounded-full bg-gradient-to-b ${bg}`)}
      style={{ width: size, height: size }}
    >
      <Mascot mood={mood} size={size} />
      {wear?.hat && (
        <span aria-hidden className="absolute left-1/2 -translate-x-1/2" style={{ top: -size * 0.12, ...em(0.3) }}>
          {wear.hat.emoji}
        </span>
      )}
      {wear?.glasses && (
        <span aria-hidden className="absolute left-1/2 -translate-x-1/2" style={{ top: size * 0.3, ...em(0.22) }}>
          {wear.glasses.emoji}
        </span>
      )}
      {wear?.thing && (
        <span aria-hidden className="absolute" style={{ right: -size * 0.12, top: size * 0.05, ...em(0.26) }}>
          {wear.thing.emoji}
        </span>
      )}
      {wear?.pet && (
        <span aria-hidden className="absolute" style={{ right: -size * 0.15, bottom: 0, ...em(0.3) }}>
          {wear.pet.emoji}
        </span>
      )}
    </div>
  );
}

function useClock(minutes: number | undefined, running: boolean, onEnd: () => void) {
  const [left, setLeft] = useState((minutes ?? 0) * 60);
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    if (!minutes || !running) return;
    const started = Date.now();
    const t = window.setInterval(() => {
      const l = Math.max(0, minutes * 60 - Math.floor((Date.now() - started) / 1000));
      setLeft(l);
      if (l === 0) {
        window.clearInterval(t);
        end.current();
      }
    }, 500);
    return () => window.clearInterval(t);
  }, [minutes, running]);
  return left;
}

function endOf(r: RunResult, fun: boolean): GameEnd {
  switch (r.kind) {
    case "review":
      return r.reward
        ? {
            title: fun ? "Ôn xong rồi! 🧠✨" : "Đã ôn xong hôm nay",
            detail: `Đúng ${r.hits}/${r.total} câu. +${r.reward.added} ⭐ — ôn đều đặn giúp nhớ lâu hơn.`,
            reward: r.reward,
            win: true,
          }
        : {
            title: "Đã ôn xong",
            detail: `Đúng ${r.hits}/${r.total} câu.${r.hits * 2 < r.total ? " Ngày mai mình ôn lại nhé!" : ""}`,
            win: r.hits * 2 >= r.total,
          };
    case "mistakes":
      return r.fixed.length
        ? {
            title: fun ? "Xoá được lỗi sai rồi! 📒✨" : "Đã sửa được lỗi sai",
            detail: `Đã xoá khỏi sổ tay: ${r.fixed.join(", ")}.`,
            win: true,
          }
        : {
            title: "Đã làm lại",
            detail: `Đúng ${r.hits}/${r.total} câu. Đúng 2 lần liên tiếp là xoá được lỗi khỏi sổ tay.`,
            win: r.hits === r.total,
          };
    case "mock":
      return {
        title: `Điểm: ${r.score.toLocaleString("vi-VN")} / 10`,
        detail: `Đúng ${r.right}/${r.total} câu (tính câu đúng ngay lần đầu, trong giờ). Cao nhất: ${r.best.toLocaleString("vi-VN")}.${r.reward ? ` +${r.reward.added} ⭐` : ""}`,
        reward: r.reward,
        win: true,
      };
    default:
      return { title: "Xong", detail: "", win: true };
  }
}

/** A round of practice items one after the other (Ôn 5 phút, Sổ tay lỗi sai, Đề thi thử), finished
 *  on the server. A mock test has a clock and lets the learner skip a question. */
export function RoundPlayer({
  start,
  title,
  fun,
  onEnd,
}: {
  start: () => Promise<RoundRun>;
  title: string;
  fun: boolean;
  onEnd: (e: GameEnd) => void;
}) {
  const [run, setRun] = useState<RoundRun | null>(null);
  const [at, setAt] = useState(0);
  const [right, setRight] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const finished = useRef(false);
  const begun = useRef(false);

  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    start().then(setRun, (e) => setError(errorText(e)));
  }, [start]);

  const finish = useCallback(async () => {
    if (!run || finished.current) return;
    finished.current = true;
    try {
      const r = await api.finishRun(run.run);
      celebrate(r.reward);
      onEnd(endOf(r, fun));
    } catch (e) {
      setError(errorText(e));
    }
  }, [run, onEnd, fun]);

  const left = useClock(run?.minutes, Boolean(run), () => void finish());

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!run) return <p className="py-10 text-center text-sub">Đang chuẩn bị câu hỏi…</p>;
  const item = run.items[at];
  const last = at + 1 >= run.items.length;
  const next = () => (last ? void finish() : setAt(at + 1));
  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-white p-4 ring-1 ring-line">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 font-extrabold">{title}</h2>
          {run.minutes ? (
            <span className={cn("text-xl font-extrabold tabular-nums", left < 300 ? "text-bad" : "text-violet")}>
              ⏱ {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </span>
          ) : (
            <span className="text-sm font-bold text-sub">✅ {right}</span>
          )}
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-violet-50">
          <div className="h-full rounded-full bg-violet transition-all" style={{ width: `${(at / run.items.length) * 100}%` }} />
        </div>
        {run.note && <p className="mt-2 text-xs text-sub">{run.note}</p>}
      </div>
      {item && (
        <ExercisePlayer
          key={item.id}
          item={item}
          position={{ index: at, total: run.items.length }}
          nextLabel={last ? "Xem kết quả →" : "Câu tiếp theo →"}
          onAnswered={(r) => r.correct && setRight((n) => n + 1)}
          onNext={next}
        />
      )}
      <div className="flex justify-end gap-2">
        {run.minutes && !last && (
          <Button variant="secondary" onClick={() => setAt(at + 1)}>
            Bỏ qua câu này
          </Button>
        )}
        <Button variant="secondary" onClick={() => void finish()}>
          {run.minutes ? "Nộp bài" : "Kết thúc"}
        </Button>
      </div>
    </div>
  );
}

/** The parent's goal ("Đủ 150 ⭐ → đi công viên") as a progress bar. */
export function GoalBar({ goal, fun }: { goal: Goal; fun: boolean }) {
  const pct = Math.round((100 * goal.have) / goal.target);
  return (
    <div className="rounded-3xl bg-gradient-to-r from-amber-50 to-rose-50 p-4 ring-1 ring-amber-200">
      <div className="flex items-center gap-3">
        <span className="text-3xl" aria-hidden>
          {goal.done_at ? "🎉" : "🎯"}
        </span>
        <div className="flex-1">
          <div className="text-xs font-bold uppercase tracking-wide text-amber-700">Mục tiêu của bố mẹ</div>
          <div className="font-extrabold">{goal.title}</div>
        </div>
        <div className="text-right text-sm font-extrabold text-amber-700">
          {goal.have}/{goal.target} ⭐
        </div>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${pct}%` }} />
      </div>
      {goal.done_at && (
        <p className="mt-2 text-sm font-bold">
          {fun ? "Bạn làm được rồi! Bố mẹ đã nhận được thông báo 🎁" : "Đã đạt mục tiêu, bố mẹ đã được báo."}
        </p>
      )}
    </div>
  );
}

/** The cards at the top of the games page: today's review, the mistake notebook, the shop, the exam plan. */
export function HabitCards({
  review,
  mistakes,
  wear,
  balance,
  examPlan,
  fun,
  onReview,
}: {
  review: { due: number; can_start: boolean; done_today: boolean; questions: number; stars: number };
  mistakes: { open: number; ready: number };
  wear: Wear;
  balance: number;
  examPlan: boolean;
  fun: boolean;
  onReview: () => void;
}) {
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="flex flex-col rounded-3xl bg-violet-50 p-4 ring-1 ring-violet-100">
        <div className="text-3xl" aria-hidden>
          🧠
        </div>
        <h3 className="mt-1 font-extrabold">Ôn 5 phút</h3>
        <p className="flex-1 text-sm text-sub">
          {review.done_today
            ? "Hôm nay đã ôn xong, giỏi lắm! Ngày mai ôn tiếp nhé."
            : review.due
              ? `${review.due} chủ đề đến lúc ôn lại để nhớ lâu hơn.`
              : review.can_start
                ? "Hôm nay chưa có gì đến hạn, ôn thêm những bài lâu chưa gặp nhé."
                : "Luyện vài bài trước, rồi Học cùng nhắc bạn ôn đúng lúc."}
        </p>
        {review.can_start && (
          <Button className="mt-3" onClick={onReview}>
            {review.done_today ? "Ôn thêm" : `Ôn ngay (+${review.stars} ⭐)`}
          </Button>
        )}
      </div>
      <Link href="/so-tay" className="flex flex-col rounded-3xl bg-white p-4 ring-1 ring-line hover:ring-violet">
        <div className="text-3xl" aria-hidden>
          📒
        </div>
        <h3 className="mt-1 font-extrabold">Sổ tay lỗi sai</h3>
        <p className="flex-1 text-sm text-sub">
          {mistakes.open
            ? `${mistakes.open} chủ đề cần sửa${mistakes.ready ? `, ${mistakes.ready} chủ đề làm lại được ngay` : ""}.`
            : "Chưa có lỗi nào. Câu sai sẽ vào đây để làm lại sau."}
        </p>
        <span className="mt-3 text-sm font-bold text-violet">Mở sổ tay →</span>
      </Link>
      <Link href="/cua-hang" className="flex items-center gap-3 rounded-3xl bg-white p-4 ring-1 ring-line hover:ring-violet">
        <DressedMascot wear={wear} size={72} />
        <div>
          <h3 className="font-extrabold">{fun ? "Cửa hàng sao 🛍️" : "Cửa hàng sao"}</h3>
          <p className="text-sm text-sub">Có {balance} ⭐ để mua đồ cho Học cùng.</p>
        </div>
      </Link>
      {examPlan && (
        <Link href="/on-thi" className="flex flex-col rounded-3xl bg-white p-4 ring-1 ring-line hover:ring-violet">
          <div className="text-3xl" aria-hidden>
            🗓️
          </div>
          <h3 className="mt-1 font-extrabold">Lộ trình ôn thi</h3>
          <p className="flex-1 text-sm text-sub">Kế hoạch từng tuần đến ngày thi và đề thi thử có bấm giờ.</p>
          <span className="mt-3 text-sm font-bold text-violet">Xem lộ trình →</span>
        </Link>
      )}
    </div>
  );
}
