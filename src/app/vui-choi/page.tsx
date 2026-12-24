"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BossBattle,
  FlipCards,
  FormulaCards,
  type GameEnd,
  GameOver,
  MathRace,
  SpeedRound,
  WordMatch,
} from "@/components/fun/games";
import { GoalBar, HabitCards, RoundPlayer } from "@/components/fun/habits";
import { LeaguePanel } from "@/components/fun/league";
import { LearnerHeader } from "@/components/learn/learner-header";
import { SubjectTabs, usePracticeSubject } from "@/components/learn/subject-tabs";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import {
  api,
  errorText,
  type FunMap,
  type FunToday,
  type Interest,
  LEVEL_STYLE,
  practiceSubjectsFor,
  type Stage,
  type Subject,
} from "@/lib/api";
import { celebrate } from "@/lib/celebrate";
import { cn } from "@/lib/cn";
import { useLearner } from "@/lib/use-learner";

type Playing =
  | { game: "speed" }
  | { game: "boss"; stage: Stage }
  | { game: "math_race" }
  | { game: "word_match"; kind: "words" | "formulas" | "sums" }
  | { game: "flip_cards"; kind: "words" | "formulas" | "sums" }
  | { game: "formula_cards" }
  | { game: "review" };

const SPEED_SUBJECTS: Subject[] = ["math", "physics", "chemistry", "english"];
const FORMULA_SUBJECTS: Subject[] = ["math", "physics", "chemistry"];

/** Games: today's quests, the streak, the weekly chest, the map of the year with a boss per stage,
 *  "Giải nhanh 60 giây" and mini-games. Primary learners get the playful look; from lớp 6 the same
 *  things are shown calmly (a mastery map, an exam countdown). */
export default function GamesPage() {
  const { profile } = useLearner();
  const { subject, setSubject, ready } = usePracticeSubject(profile);
  const [today, setToday] = useState<FunToday | null>(null);
  const [map, setMap] = useState<FunMap | null>(null);
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [end, setEnd] = useState<GameEnd | null>(null);
  const [round, setRound] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    api.funToday().then(setToday, (e) => setError(errorText(e)));
  }, []);
  useEffect(() => {
    if (profile) reload();
  }, [profile, reload]);
  useEffect(() => {
    if (!profile || !ready) return;
    setMap(null);
    api.funMap(subject).then(setMap, (e) => setError(errorText(e)));
  }, [profile, ready, subject, round]);

  const onEnd = useCallback(
    (e: GameEnd) => {
      setEnd(e);
      reload();
    },
    [reload],
  );

  if (!profile) return <div className="min-h-dvh" />;
  const fun = profile.fun_effects ?? profile.school_level === "primary";
  const grade = map?.grade ?? profile.grade ?? 6;
  const subjects = practiceSubjectsFor(profile);
  const english = subjects.includes("english");
  const pairsKind: "words" | "formulas" | "sums" =
    subject === "english" || (english && grade <= 5) ? "words" : grade >= 6 && FORMULA_SUBJECTS.includes(subject) ? "formulas" : "sums";

  const back = () => {
    setPlaying(null);
    setEnd(null);
    setRound((r) => r + 1);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <LearnerHeader profile={profile} />
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-5 py-6">
        {error && <Notice tone="bad">{error}</Notice>}

        {playing ? (
          <div className="mx-auto max-w-[760px]">
            <button type="button" onClick={back} className="mb-4 text-sm font-bold text-violet hover:underline">
              ← Về trang {fun ? "trò chơi" : "thử thách"}
            </button>
            {end ? (
              <GameOver
                end={end}
                fun={fun}
                onBack={back}
                onAgain={() => {
                  setEnd(null);
                  setPlaying({ ...playing });
                  setRound((r) => r + 1);
                }}
              />
            ) : (
              <div key={round}>
                {playing.game === "speed" && <SpeedRound subject={subject} onEnd={onEnd} />}
                {playing.game === "boss" && <BossBattle subject={subject} stage={playing.stage} fun={fun} onEnd={onEnd} />}
                {playing.game === "math_race" && <MathRace grade={grade} onEnd={onEnd} />}
                {playing.game === "word_match" && (
                  <WordMatch kind={playing.kind} subject={subject} grade={grade} game="word_match" onEnd={onEnd} />
                )}
                {playing.game === "flip_cards" && (
                  <FlipCards kind={playing.kind} subject={subject} grade={grade} onEnd={onEnd} />
                )}
                {playing.game === "formula_cards" && <FormulaCards subject={subject} grade={grade} onEnd={onEnd} />}
                {playing.game === "review" && (
                  <RoundPlayer start={api.startReview} title="🧠 Ôn 5 phút" fun={fun} onEnd={onEnd} />
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <h1 className="text-[26px] font-extrabold">{fun ? "Vui học mỗi ngày 🎈" : "Thử thách và tiến độ"}</h1>
            {today && (
              <HabitCards
                review={today.review}
                mistakes={today.mistakes}
                wear={today.wear}
                balance={today.balance}
                examPlan={today.exam_plan}
                fun={fun}
                onReview={() => setPlaying({ game: "review" })}
              />
            )}
            {today?.goal && (
              <div className="mt-4">
                <GoalBar goal={today.goal} fun={fun} />
              </div>
            )}
            {today && <TodayPanel today={today} fun={fun} onChange={setToday} />}
            <LeaguePanel />

            <section className="mt-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-extrabold">{fun ? "Bản đồ đảo kho báu 🗺️" : "Bản đồ kiến thức"}</h2>
                <SubjectTabs value={subject} onChange={setSubject} learner={profile} />
              </div>
              {map ? (
                fun ? (
                  <IslandMap map={map} onBoss={(stage) => setPlaying({ game: "boss", stage })} />
                ) : (
                  <MasteryMap map={map} onBoss={(stage) => setPlaying({ game: "boss", stage })} />
                )
              ) : (
                <p className="py-8 text-center text-sub">Đang mở bản đồ…</p>
              )}
            </section>

            <section className="mt-8">
              <h2 className="text-xl font-extrabold">{fun ? "Trò chơi 🎮" : "Luyện nhanh"}</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {SPEED_SUBJECTS.includes(subject) && (
                  <GameCard
                    emoji="⚡"
                    title="Giải nhanh 60 giây"
                    text="Đúng ngay lần đầu được tính điểm. Phá kỷ lục của chính mình!"
                    best={today?.best[`speed:${subject}`]}
                    unit="câu"
                    onPlay={() => setPlaying({ game: "speed" })}
                  />
                )}
                <GameCard
                  emoji="🏎️"
                  title="Đua tính nhẩm"
                  text="Tính nhẩm thật nhanh trong 60 giây."
                  best={today?.best.math_race}
                  unit="phép"
                  onPlay={() => setPlaying({ game: "math_race" })}
                />
                <GameCard
                  emoji="🧩"
                  title={pairsKind === "words" ? "Ghép từ tiếng Anh" : pairsKind === "formulas" ? "Ghép công thức" : "Ghép phép tính"}
                  text={pairsKind === "words" ? "Nối từ tiếng Anh với nghĩa tiếng Việt." : pairsKind === "formulas" ? "Nối tên với công thức đúng." : "Nối phép tính với kết quả."}
                  best={today?.best.word_match}
                  unit="điểm"
                  onPlay={() => setPlaying({ game: "word_match", kind: pairsKind })}
                />
                <GameCard
                  emoji="🃏"
                  title="Lật thẻ trí nhớ"
                  text="Lật hai thẻ, tìm cặp đi cùng nhau. Càng ít lượt càng giỏi."
                  best={today?.best.flip_cards}
                  unit="điểm"
                  onPlay={() => setPlaying({ game: "flip_cards", kind: pairsKind })}
                />
                {grade >= 6 && FORMULA_SUBJECTS.includes(subject) && (
                  <GameCard
                    emoji="📇"
                    title="Thẻ công thức"
                    text="Nhớ thử công thức rồi lật thẻ để kiểm tra."
                    best={today?.best.formula_cards}
                    unit="thẻ"
                    onPlay={() => setPlaying({ game: "formula_cards" })}
                  />
                )}
              </div>
            </section>

            <InterestsPanel initial={today?.interests ?? []} fun={fun} />
          </>
        )}
      </main>
    </div>
  );
}

function TodayPanel({ today, fun, onChange }: { today: FunToday; fun: boolean; onChange: (t: FunToday) => void }) {
  const [busy, setBusy] = useState(false);
  async function claim(what: "quests" | "chest") {
    setBusy(true);
    try {
      const r = await api.funClaim(what);
      celebrate(r.reward);
      onChange(r.today);
    } finally {
      setBusy(false);
    }
  }
  const { chest, quests_bonus: bonus } = today;
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-3">
      <div className="rounded-3xl bg-gradient-to-br from-orange-50 to-amber-50 p-5 ring-1 ring-amber-200">
        <div className="text-sm font-bold text-amber-800">Chuỗi ngày học</div>
        <div className="mt-1 flex items-center gap-2 text-4xl font-extrabold text-orange-600">
          <span className={cn(today.streak > 0 && fun && "hc-float")}>🔥</span> {today.streak}
          <span className="text-base font-bold text-amber-800">ngày</span>
        </div>
        <p className="mt-1 text-sm text-amber-900">
          {today.streak > 0 ? "Học mỗi ngày một chút để giữ lửa nhé!" : "Hôm nay học một chút để bắt đầu chuỗi nhé!"}
        </p>
        {today.exam && (
          <div className="mt-3 rounded-2xl bg-white/70 px-3 py-2 text-sm">
            <span className="font-bold">📅 {today.exam.name}</span>: còn khoảng{" "}
            <span className="font-extrabold text-violet">{today.exam.days} ngày</span>
            <span className="text-xs text-sub"> (ngày dự kiến)</span>
          </div>
        )}
      </div>

      <div className="rounded-3xl bg-white p-5 ring-1 ring-line">
        <div className="text-sm font-bold text-sub">Nhiệm vụ hôm nay</div>
        <ul className="mt-2 space-y-2">
          {today.quests.map((q) => (
            <li key={q.id} className="flex items-center gap-3">
              <span className="text-xl" aria-hidden>
                {q.done ? "✅" : q.emoji}
              </span>
              <div className="flex-1">
                <div className={cn("text-sm font-bold", q.done && "text-ok")}>{q.title}</div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-violet-50">
                  <div className="h-full rounded-full bg-violet" style={{ width: `${(q.progress / q.goal) * 100}%` }} />
                </div>
              </div>
              <span className="text-xs font-bold text-sub tabular-nums">
                {q.progress}/{q.goal}
              </span>
            </li>
          ))}
        </ul>
        <Button
          size="sm"
          className="mt-3 w-full"
          disabled={!bonus.ready || bonus.claimed || busy}
          onClick={() => void claim("quests")}
        >
          {bonus.claimed ? "Đã nhận thưởng hôm nay ✓" : `Nhận ${bonus.stars} ⭐ khi xong cả 3`}
        </Button>
      </div>

      <div className="rounded-3xl bg-white p-5 ring-1 ring-line">
        <div className="text-sm font-bold text-sub">{fun ? "Rương báu tuần này" : "Thưởng tuần"}</div>
        <div className="mt-2 flex items-center gap-3">
          <span className={cn("text-5xl", chest.ready && !chest.claimed && fun && "hc-wiggle")} aria-hidden>
            {chest.claimed ? "🎁" : chest.ready ? "🧰" : "🔒"}
          </span>
          <p className="text-sm">
            Học đủ <b>{chest.need} ngày</b> trong tuần để mở rương ({chest.have}/{chest.need}).
          </p>
        </div>
        <div className="mt-3 flex justify-between">
          {chest.days.map((d, i) => (
            <div key={d.day} className="flex flex-col items-center gap-1 text-[11px] font-bold text-sub">
              <span className={cn("h-7 w-7 rounded-full ring-1 ring-line", d.active ? "bg-amber-400 ring-amber-500" : "bg-slate-50")} />
              {["T2", "T3", "T4", "T5", "T6", "T7", "CN"][i]}
            </div>
          ))}
        </div>
        <Button
          size="sm"
          className="mt-3 w-full"
          disabled={!chest.ready || chest.claimed || busy}
          onClick={() => void claim("chest")}
        >
          {chest.claimed ? "Đã mở rương tuần này ✓" : `Mở rương: ${chest.stars} ⭐`}
        </Button>
      </div>
    </div>
  );
}

function IslandMap({ map, onBoss }: { map: FunMap; onBoss: (s: Stage) => void }) {
  if (!map.stages.length) return <p className="py-8 text-center text-sub">Môn này chưa có bản đồ.</p>;
  return (
    <div className="mt-4 grid grid-cols-2 gap-4 rounded-3xl bg-gradient-to-b from-sky-100 to-cyan-50 p-5 ring-1 ring-sky-200 sm:grid-cols-3 lg:grid-cols-4">
      {map.stages.map((s) => (
        <div
          key={s.code}
          className={cn(
            "relative flex flex-col items-center rounded-3xl bg-white/80 p-4 text-center ring-1 ring-white",
            s.status === "current" && "ring-4 ring-amber-300",
            s.status === "upcoming" && "opacity-70",
          )}
        >
          {s.status === "current" && (
            <span className="absolute -top-3 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-white">
              Bạn đang ở đây
            </span>
          )}
          <div className={cn("text-5xl", s.status === "current" && "hc-float")} aria-hidden>
            {s.status === "done" ? "🏁" : s.island}
          </div>
          <div className="mt-2 line-clamp-2 text-sm font-extrabold">
            {s.n}. {s.name}
          </div>
          <div className="mt-1 text-xs font-bold text-sub">
            ⭐ {s.strong}/{s.total} phần vững
          </div>
          <button
            type="button"
            onClick={() => onBoss(s)}
            className={cn(
              "mt-3 rounded-full px-3 py-1.5 text-xs font-extrabold",
              s.boss.won ? "bg-ok-bg text-ok" : "bg-rose-500 text-white hover:brightness-110",
            )}
          >
            {s.boss.won ? `Đã hạ ${s.boss.emoji} · đấu lại` : `Đấu trùm ${s.boss.emoji}`}
          </button>
        </div>
      ))}
    </div>
  );
}

function MasteryMap({ map, onBoss }: { map: FunMap; onBoss: (s: Stage) => void }) {
  if (!map.stages.length) return <p className="py-8 text-center text-sub">Môn này chưa có bản đồ.</p>;
  return (
    <div className="mt-4 space-y-2">
      {map.stages.map((s) => (
        <details key={s.code} className="rounded-2xl bg-white ring-1 ring-line" open={s.status === "current"}>
          <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-4 py-3">
            <span className="w-8 text-center text-sm font-extrabold text-sub">{s.n}</span>
            <span className="min-w-[200px] flex-1 font-bold">
              {s.name}
              {s.status === "current" && (
                <span className="ml-2 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-bold text-violet">Đang học</span>
              )}
            </span>
            <span className="flex w-40 items-center gap-2">
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-violet-50">
                <span className="block h-full rounded-full bg-ok" style={{ width: `${s.percent}%` }} />
              </span>
              <span className="w-10 text-right text-xs font-bold tabular-nums text-sub">{s.percent}%</span>
            </span>
            <Button
              size="sm"
              variant={s.boss.won ? "secondary" : "primary"}
              onClick={(e) => {
                e.preventDefault();
                onBoss(s);
              }}
            >
              {s.boss.won ? "Đã qua ✓ · làm lại" : "Thử thách cuối chương"}
            </Button>
          </summary>
          <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
            {s.skills.map((k) => (
              <span
                key={k.code}
                className="rounded-full px-2.5 py-1 text-xs font-bold"
                style={{ background: LEVEL_STYLE[k.level].bg, color: LEVEL_STYLE[k.level].color }}
              >
                {k.name} · {LEVEL_STYLE[k.level].name}
              </span>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}

function GameCard({
  emoji,
  title,
  text,
  best,
  unit,
  onPlay,
}: {
  emoji: string;
  title: string;
  text: string;
  best?: number;
  unit: string;
  onPlay: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPlay}
      className="flex items-start gap-4 rounded-3xl bg-white p-5 text-left ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <span className="text-4xl" aria-hidden>
        {emoji}
      </span>
      <span className="flex-1">
        <span className="block font-extrabold">{title}</span>
        <span className="mt-1 block text-sm text-sub">{text}</span>
        {best ? <span className="mt-2 block text-xs font-bold text-amber-700">🏆 Kỷ lục: {best} {unit}</span> : null}
      </span>
    </button>
  );
}

function InterestsPanel({ initial, fun }: { initial: Interest[]; fun: boolean }) {
  const [all, setAll] = useState<Interest[]>([]);
  const [mine, setMine] = useState<string[]>(initial.map((i) => i.id));
  const [max, setMax] = useState(5);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    api.interests().then((r) => {
      setAll(r.all);
      setMine(r.mine.map((i) => i.id));
      setMax(r.max);
    }, () => {});
  }, []);
  if (!all.length) return null;
  async function toggle(id: string) {
    const next = mine.includes(id) ? mine.filter((x) => x !== id) : mine.length < max ? [...mine, id] : mine;
    setMine(next);
    setSaved(false);
    const r = await api.setInterests(next);
    setMine(r.mine.map((i) => i.id));
    setSaved(true);
  }
  return (
    <section className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-line">
      <h2 className="text-lg font-extrabold">{fun ? "Bạn thích gì? 💖" : "Sở thích của bạn"}</h2>
      <p className="mt-1 text-sm text-sub">
        Học cùng sẽ lấy những thứ bạn thích làm ví dụ và bài toán (chọn tối đa {max}).
        {saved && <span className="ml-2 font-bold text-ok">Đã lưu ✓</span>}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {all.map((i) => {
          const on = mine.includes(i.id);
          return (
            <button
              key={i.id}
              type="button"
              aria-pressed={on}
              onClick={() => void toggle(i.id)}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm font-bold ring-1",
                on ? "bg-violet text-white ring-violet" : "bg-white text-ink ring-line hover:bg-violet-50",
              )}
            >
              {i.emoji} {i.name}
            </button>
          );
        })}
      </div>
    </section>
  );
}
