"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RichText } from "@/components/chat/rich-text";
import { ExercisePlayer } from "@/components/learn/exercise-player";
import { Mascot } from "@/components/mascot";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import {
  api,
  type BossRun,
  type CardPair,
  errorText,
  type MiniGame,
  type Reward,
  type RunResult,
  type SpeedRun,
  type Stage,
  type Subject,
} from "@/lib/api";
import { celebrate, chime } from "@/lib/celebrate";
import { cn } from "@/lib/cn";

/** What a finished game reports to the hub: a line to show and the reward, if any. */
export type GameEnd = { title: string; detail: string; reward?: Reward | null; win?: boolean };

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function useCountdown(seconds: number, running: boolean, onEnd: () => void) {
  const [left, setLeft] = useState(seconds);
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const t = window.setInterval(() => {
      const l = Math.max(0, seconds - Math.floor((Date.now() - started) / 1000));
      setLeft(l);
      if (l === 0) {
        window.clearInterval(t);
        end.current();
      }
    }, 250);
    return () => window.clearInterval(t);
  }, [seconds, running]);
  return left;
}

function Timer({ left, total }: { left: number; total: number }) {
  return (
    <div className="flex items-center gap-3">
      <div className={cn("text-2xl font-extrabold tabular-nums", left <= 10 ? "text-bad" : "text-violet")}>
        ⏱ {left}s
      </div>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-violet-50">
        <div className="h-full rounded-full bg-violet transition-all" style={{ width: `${(left / total) * 100}%` }} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Giải nhanh 60 giây

/** Easy questions of the topics already started, as many as possible in a minute. The server
 *  counts the ones right on the first try. */
export function SpeedRound({ subject, onEnd }: { subject: Subject; onEnd: (e: GameEnd) => void }) {
  const [run, setRun] = useState<SpeedRun | null>(null);
  const [at, setAt] = useState(0);
  const [right, setRight] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const finished = useRef(false);

  useEffect(() => {
    api.startSpeed(subject).then(setRun, (e) => setError(errorText(e)));
  }, [subject]);

  const finish = useCallback(async () => {
    if (!run || finished.current) return;
    finished.current = true;
    try {
      const r = (await api.finishRun(run.run)) as Extract<RunResult, { kind: "speed" }>;
      celebrate(r.reward);
      onEnd({
        title: r.new_best && r.score > 0 ? `Kỷ lục mới: ${r.score} câu! 🏆` : `Bạn làm đúng ${r.score} câu`,
        detail: `Kỷ lục của bạn: ${r.best} câu trong 60 giây.`,
        reward: r.reward,
        win: r.new_best,
      });
    } catch (e) {
      setError(errorText(e));
    }
  }, [run, onEnd]);

  const left = useCountdown(run?.seconds ?? 60, !!run, finish);
  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!run) return <p className="py-10 text-center text-sub">Đang chuẩn bị câu hỏi…</p>;
  const item = run.items[at];
  return (
    <div className="space-y-4">
      <Timer left={left} total={run.seconds} />
      <div className="flex justify-between text-sm font-bold text-sub">
        <span>
          Câu {at + 1}/{run.items.length}
        </span>
        <span className="text-ok">✓ {right}</span>
        <span>Kỷ lục: {run.best}</span>
      </div>
      {item ? (
        <ExercisePlayer
          key={item.id}
          item={item}
          onAnswered={(r) => {
            if (r.correct && r.tries === 1) setRight((n) => n + 1);
            // One try per question: on to the next one at once.
            window.setTimeout(() => (at + 1 < run.items.length ? setAt(at + 1) : void finish()), r.correct ? 350 : 900);
          }}
        />
      ) : (
        <p className="py-6 text-center font-bold">Hết câu rồi! Đang tính điểm…</p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Đấu trùm cuối chặng

/** Five questions of a stage: each right answer is a hit on the boss, a wrong one costs a heart. */
export function BossBattle({
  subject,
  stage,
  fun,
  onEnd,
}: {
  subject: Subject;
  stage: Stage;
  fun: boolean;
  onEnd: (e: GameEnd) => void;
}) {
  const [run, setRun] = useState<BossRun | null>(null);
  const [at, setAt] = useState(0);
  const [hits, setHits] = useState(0);
  const [lives, setLives] = useState(3);
  const [shake, setShake] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const finished = useRef(false);

  useEffect(() => {
    api.startBoss(subject, stage.code).then(
      (r) => {
        setRun(r);
        setLives(r.boss.lives);
      },
      (e) => setError(errorText(e)),
    );
  }, [subject, stage.code]);

  const finish = useCallback(
    async (lost: boolean) => {
      if (!run || finished.current) return;
      finished.current = true;
      try {
        const r = (await api.finishRun(run.run)) as Extract<RunResult, { kind: "boss" }>;
        celebrate(r.reward);
        if (r.won)
          onEnd({
            title: fun ? `Bạn đã hạ ${run.boss.name}! ${run.boss.emoji}💥` : "Hoàn thành thử thách cuối chương",
            detail: `Chặng «${stage.name}» đã chinh phục.${r.reward ? ` +${r.reward.added} ⭐` : ""}`,
            reward: r.reward,
            win: true,
          });
        else
          onEnd({
            title: lost ? (fun ? `${run.boss.name} còn ${r.hp - r.hits} máu` : "Chưa qua thử thách") : "Dừng giữa chừng",
            detail: "Ôn lại các phần còn yếu rồi thử lại nhé, bạn sắp làm được rồi!",
            win: false,
          });
      } catch (e) {
        setError(errorText(e));
      }
    },
    [run, onEnd, fun, stage.name],
  );

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!run) return <p className="py-10 text-center text-sub">{fun ? "Trùm đang xuất hiện…" : "Đang chuẩn bị…"}</p>;
  const hp = run.boss.hp - hits;
  const item = run.items[at];
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-3xl bg-gradient-to-r from-rose-50 to-violet-50 p-4 ring-1 ring-line">
        <div key={shake} className={cn("text-6xl leading-none", shake > 0 && "hc-shake")} aria-hidden>
          {fun ? run.boss.emoji : "🎯"}
        </div>
        <div className="flex-1">
          <div className="font-extrabold">{fun ? run.boss.name : `Thử thách: ${stage.name}`}</div>
          <div className="mt-1 flex gap-1" aria-label={`Còn ${hp} máu`}>
            {Array.from({ length: run.boss.hp }, (_, i) => (
              <span key={i} className={cn("h-3 w-8 rounded-full", i < hp ? "bg-rose-500" : "bg-slate-200")} />
            ))}
          </div>
        </div>
        <div className="text-xl" aria-label={`Còn ${lives} tim`}>
          {"❤️".repeat(lives)}
          <span className="opacity-30">{"🤍".repeat(Math.max(0, run.boss.lives - lives))}</span>
        </div>
      </div>
      {item && (
        <ExercisePlayer
          key={item.id}
          item={item}
          position={{ index: at, total: run.items.length }}
          nextLabel={hits >= run.boss.hp ? "Xem kết quả →" : "Đánh tiếp →"}
          onAnswered={(r) => {
            if (r.correct) {
              setShake((n) => n + 1);
              chime();
              const h = hits + 1;
              setHits(h);
              if (h >= run.boss.hp) window.setTimeout(() => void finish(false), 900);
            } else {
              const l = lives - 1;
              setLives(l);
              if (l <= 0) window.setTimeout(() => void finish(true), 900);
            }
          }}
          onNext={() => {
            if (hits >= run.boss.hp) void finish(false);
            else if (at + 1 < run.items.length) setAt(at + 1);
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Đua tính nhẩm (on the device)

type Sum = { text: string; answer: number };

function makeSum(grade: number): Sum {
  const r = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
  const kind = r(0, 3);
  if (grade <= 1) {
    const a = r(1, 10);
    const b = r(1, 10);
    return kind % 2 ? { text: `${a + b} − ${b}`, answer: a } : { text: `${a} + ${b}`, answer: a + b };
  }
  if (grade === 2) {
    const a = r(10, 60);
    const b = r(2, 39);
    if (kind === 3) {
      const x = r(2, 5);
      const y = r(1, 10);
      return { text: `${x} × ${y}`, answer: x * y };
    }
    return kind % 2 ? { text: `${a + b} − ${b}`, answer: a } : { text: `${a} + ${b}`, answer: a + b };
  }
  if (grade <= 5) {
    const x = r(2, 9);
    const y = r(2, 10);
    if (kind === 0) return { text: `${x} × ${y}`, answer: x * y };
    if (kind === 1) return { text: `${x * y} : ${x}`, answer: y };
    const a = r(100, 900);
    const b = r(10, 99);
    return kind === 2 ? { text: `${a} + ${b}`, answer: a + b } : { text: `${a} − ${b}`, answer: a - b };
  }
  const a = r(-20, 20);
  const b = r(-20, 20);
  if (kind === 0) return { text: `${a} + (${b})`, answer: a + b };
  if (kind === 1) return { text: `${a} − (${b})`, answer: a - b };
  const n = r(2, 15);
  if (kind === 2) return { text: `${n}²`, answer: n * n };
  const x = r(2, 12);
  const y = r(-9, 9);
  return { text: `${x} × ${y < 0 ? `(${y})` : y}`, answer: x * y };
}

const sum = makeSum;

export function MathRace({ grade, onEnd }: { grade: number; onEnd: (e: GameEnd) => void }) {
  const [q, setQ] = useState<Sum>(() => sum(grade));
  const [value, setValue] = useState("");
  const [score, setScore] = useState(0);
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const scoreRef = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const finish = useCallback(async () => {
    try {
      const r = await api.played("math_race", scoreRef.current);
      celebrate(r.reward);
      onEnd({
        title: r.new_best ? `Kỷ lục mới: ${scoreRef.current} phép tính! 🏆` : `Bạn tính đúng ${scoreRef.current} phép`,
        detail: `Kỷ lục: ${r.best} phép trong 60 giây.`,
        reward: r.reward,
        win: r.new_best,
      });
    } catch (e) {
      onEnd({ title: `Bạn tính đúng ${scoreRef.current} phép`, detail: errorText(e) });
    }
  }, [onEnd]);
  const left = useCountdown(60, true, finish);
  useEffect(() => input.current?.focus(), [q]);

  function check() {
    if (!value.trim()) return;
    const ok = Number(value.replace("−", "-")) === q.answer;
    setFlash(ok ? "ok" : "bad");
    window.setTimeout(() => setFlash(null), 300);
    if (ok) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
    }
    setValue("");
    setQ(sum(grade));
  }
  const keys = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "-", "0", "⌫"];
  return (
    <div className="mx-auto max-w-md space-y-5">
      <Timer left={left} total={60} />
      <div className="text-center text-sm font-bold text-ok">✓ {score}</div>
      <div
        className={cn(
          "rounded-3xl py-8 text-center text-5xl font-extrabold tabular-nums ring-2 transition-colors",
          flash === "ok" ? "bg-ok-bg ring-ok" : flash === "bad" ? "bg-bad-bg ring-bad" : "bg-white ring-line",
        )}
      >
        {q.text} = ?
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
        className="flex gap-2"
      >
        <input
          ref={input}
          inputMode="numeric"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/[^0-9-]/g, ""))}
          className="h-14 flex-1 rounded-2xl border border-line px-4 text-center text-2xl font-bold"
          aria-label="Kết quả"
        />
        <Button type="submit" size="lg">
          OK
        </Button>
      </form>
      <div className="grid grid-cols-3 gap-2">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setValue((v) => (k === "⌫" ? v.slice(0, -1) : k === "-" ? (v.startsWith("-") ? v.slice(1) : `-${v}`) : v + k))}
            className="h-14 rounded-2xl bg-white text-2xl font-bold ring-1 ring-line hover:bg-violet-50"
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- pairs: word match, flip cards

/** Pairs for a game: English words when the learner studies English, else formulas (lớp 6+), else
 *  sums made on the device. */
export function usePairs(kind: "words" | "formulas" | "sums", subject: Subject, grade: number, n: number) {
  const [pairs, setPairs] = useState<CardPair[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (kind === "sums") {
      const seen = new Set<number>();
      const out: CardPair[] = [];
      while (out.length < n) {
        const s = sum(grade);
        if (seen.has(s.answer)) continue;
        seen.add(s.answer);
        out.push({ front: s.text, back: String(s.answer) });
      }
      setPairs(out);
      return;
    }
    api.cards(kind, subject, n).then(
      (r) => setPairs(r.pairs),
      (e) => setError(errorText(e)),
    );
  }, [kind, subject, grade, n]);
  return { pairs, error };
}

function CardText({ text }: { text: string }) {
  return text.includes("$") ? <RichText text={text} /> : <span>{text}</span>;
}

export function WordMatch({
  kind,
  subject,
  grade,
  game,
  onEnd,
}: {
  kind: "words" | "formulas" | "sums";
  subject: Subject;
  grade: number;
  game: MiniGame;
  onEnd: (e: GameEnd) => void;
}) {
  const { pairs, error } = usePairs(kind, subject, grade, 6);
  const right = useMemo(() => (pairs ? shuffle(pairs.map((p, i) => ({ i, text: p.back }))) : []), [pairs]);
  const [left, setLeft] = useState<number | null>(null);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<number | null>(null);
  const [misses, setMisses] = useState(0);
  const started = useRef(Date.now());

  useEffect(() => {
    if (!pairs || matched.size < pairs.length) return;
    const seconds = Math.round((Date.now() - started.current) / 1000);
    const score = Math.max(1, pairs.length * 10 - misses * 3 - Math.floor(seconds / 5));
    api.played(game, score).then(
      (r) => {
        celebrate(r.reward);
        onEnd({
          title: misses === 0 ? "Hoàn hảo, không sai cặp nào! 🎉" : `Xong! Bạn ghép sai ${misses} lần`,
          detail: `${seconds} giây · ${score} điểm${r.new_best ? " · kỷ lục mới 🏆" : ` · kỷ lục ${r.best}`}`,
          reward: r.reward,
          win: r.new_best,
        });
      },
      () => onEnd({ title: "Xong!", detail: `${seconds} giây` }),
    );
  }, [matched, pairs, misses, game, onEnd]);

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!pairs) return <p className="py-10 text-center text-sub">Đang chuẩn bị…</p>;
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="space-y-2">
        {pairs.map((p, i) => (
          <button
            key={i}
            type="button"
            disabled={matched.has(i)}
            onClick={() => setLeft(i)}
            className={cn(
              "w-full rounded-2xl px-4 py-3 text-left font-bold ring-1 transition",
              matched.has(i) ? "bg-ok-bg text-ok ring-ok/40" : left === i ? "bg-violet-50 ring-2 ring-violet" : "bg-white ring-line hover:bg-violet-50",
            )}
          >
            <CardText text={p.front} />
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {right.map((r) => (
          <button
            key={r.i}
            type="button"
            disabled={matched.has(r.i) || left === null}
            onClick={() => {
              if (left === null) return;
              if (left === r.i) {
                setMatched((m) => new Set(m).add(r.i));
                chime();
              } else {
                setWrong(r.i);
                setMisses((n) => n + 1);
                window.setTimeout(() => setWrong(null), 450);
              }
              setLeft(null);
            }}
            className={cn(
              "w-full rounded-2xl px-4 py-3 text-left font-semibold ring-1 transition",
              matched.has(r.i) ? "bg-ok-bg text-ok ring-ok/40" : wrong === r.i ? "hc-shake bg-bad-bg ring-bad" : "bg-white ring-line hover:bg-amber-50",
            )}
          >
            <CardText text={r.text} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Memory: the cards face down; turn two, keep them when they belong together. */
export function FlipCards({
  kind,
  subject,
  grade,
  onEnd,
}: {
  kind: "words" | "formulas" | "sums";
  subject: Subject;
  grade: number;
  onEnd: (e: GameEnd) => void;
}) {
  const { pairs, error } = usePairs(kind, subject, grade, 6);
  const deck = useMemo(
    () => (pairs ? shuffle(pairs.flatMap((p, i) => [{ pair: i, text: p.front }, { pair: i, text: p.back }])) : []),
    [pairs],
  );
  const [open, setOpen] = useState<number[]>([]);
  const [kept, setKept] = useState<Set<number>>(new Set());
  const [turns, setTurns] = useState(0);

  useEffect(() => {
    if (!pairs || kept.size < pairs.length) return;
    const score = Math.max(1, 100 - (turns - pairs.length) * 5);
    api.played("flip_cards", score).then(
      (r) => {
        celebrate(r.reward);
        onEnd({
          title: `Lật hết sau ${turns} lượt! 🃏`,
          detail: `${score} điểm${r.new_best ? " · kỷ lục mới 🏆" : ` · kỷ lục ${r.best}`}`,
          reward: r.reward,
          win: r.new_best,
        });
      },
      () => onEnd({ title: `Lật hết sau ${turns} lượt!`, detail: "" }),
    );
  }, [kept, pairs, turns, onEnd]);

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!pairs) return <p className="py-10 text-center text-sub">Đang xáo bài…</p>;
  return (
    <div>
      <p className="mb-3 text-center text-sm font-bold text-sub">Lượt: {turns}</p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {deck.map((c, i) => {
          const up = open.includes(i) || kept.has(c.pair);
          return (
            <button
              key={i}
              type="button"
              disabled={up || open.length === 2}
              onClick={() => {
                const next = [...open, i];
                setOpen(next);
                if (next.length === 2) {
                  setTurns((t) => t + 1);
                  const [a, b] = next;
                  if (deck[a].pair === deck[b].pair) {
                    chime();
                    setKept((k) => new Set(k).add(deck[a].pair));
                    setOpen([]);
                  } else window.setTimeout(() => setOpen([]), 900);
                }
              }}
              className={cn(
                "flex min-h-[92px] items-center justify-center rounded-2xl p-2 text-center text-sm font-bold ring-1 transition",
                kept.has(c.pair)
                  ? "bg-ok-bg text-ok ring-ok/40"
                  : up
                    ? "hc-pop bg-white ring-2 ring-violet"
                    : "bg-gradient-to-br from-violet to-fuchsia-400 text-3xl text-white ring-transparent",
              )}
            >
              {up ? <CardText text={c.text} /> : "?"}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Formula flashcards (lớp 6+): the name, tap to see the formula, then "Nhớ rồi" or "Chưa nhớ". */
export function FormulaCards({ subject, grade, onEnd }: { subject: Subject; grade: number; onEnd: (e: GameEnd) => void }) {
  const { pairs, error } = usePairs("formulas", subject, grade, 10);
  const [at, setAt] = useState(0);
  const [shown, setShown] = useState(false);
  const [known, setKnown] = useState(0);
  const [again, setAgain] = useState<CardPair[]>([]);

  async function next(knew: boolean) {
    if (!pairs) return;
    const k = known + (knew ? 1 : 0);
    setKnown(k);
    const later = knew ? again : [...again, pairs[at]];
    setAgain(later);
    setShown(false);
    if (at + 1 < pairs.length) {
      setAt(at + 1);
      return;
    }
    try {
      const r = await api.played("formula_cards", k);
      celebrate(r.reward);
      onEnd({
        title: `Bạn nhớ ${k}/${pairs.length} công thức`,
        detail: later.length ? `Ôn lại: ${later.map((p) => p.front.replace(/\$/g, "")).join("; ")}` : "Nhớ hết rồi, giỏi quá!",
        reward: r.reward,
        win: later.length === 0,
      });
    } catch (e) {
      onEnd({ title: `Bạn nhớ ${k}/${pairs.length} công thức`, detail: errorText(e) });
    }
  }

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!pairs) return <p className="py-10 text-center text-sub">Đang chuẩn bị…</p>;
  const card = pairs[at];
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <p className="text-center text-sm font-bold text-sub">
        Thẻ {at + 1}/{pairs.length} · lớp {card.grade}
      </p>
      <button
        type="button"
        onClick={() => setShown(true)}
        className="flex min-h-[200px] w-full flex-col items-center justify-center gap-4 rounded-3xl bg-white p-6 text-center ring-1 ring-line"
      >
        <div className="text-xl font-extrabold">
          <CardText text={card.front} />
        </div>
        {shown ? (
          <div className="hc-pop text-2xl">
            <RichText text={card.back} />
          </div>
        ) : (
          <span className="text-sm text-sub">Nhớ thử công thức rồi chạm để xem</span>
        )}
      </button>
      {shown && (
        <div className="flex justify-center gap-3">
          <Button variant="secondary" onClick={() => void next(false)}>
            Chưa nhớ
          </Button>
          <Button onClick={() => void next(true)}>Nhớ rồi ✓</Button>
        </div>
      )}
    </div>
  );
}

/** The end of any game: the result, the character cheering, and "Chơi lại". */
export function GameOver({ end, fun, onAgain, onBack }: { end: GameEnd; fun: boolean; onAgain: () => void; onBack: () => void }) {
  return (
    <div className="hc-pop mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl bg-white p-8 text-center ring-1 ring-line">
      {fun && <Mascot mood={end.win === false ? "dong-vien" : "vui-mung"} size={120} />}
      <h2 className="text-2xl font-extrabold">{end.title}</h2>
      <p className="text-sub">{end.detail}</p>
      <div className="mt-2 flex gap-2">
        <Button variant="secondary" onClick={onBack}>
          Về trang trò chơi
        </Button>
        <Button onClick={onAgain}>Chơi lại</Button>
      </div>
    </div>
  );
}
