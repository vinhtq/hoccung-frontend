"use client";

import { useEffect, useState } from "react";
import { Mascot } from "@/components/mascot";
import { Button } from "@/components/ui/button";
import { api, type League } from "@/lib/api";
import { cn } from "@/lib/cn";

function timeLeft(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "đã chốt";
  const h = Math.floor(ms / 3_600_000);
  return h >= 24 ? `còn ${Math.floor(h / 24)} ngày ${h % 24} giờ` : `còn ${h} giờ ${Math.floor((ms % 3_600_000) / 60_000)} phút`;
}

/** Giải đấu tuần on the games page: the group of the same grade (nicknames only), the learner's place,
 *  and last week's result once. Lớp 1–5 see the whole board; from lớp 6 the place and the top %, with
 *  the board folded. */
export function LeaguePanel() {
  const [league, setLeague] = useState<League | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    api.league().then(setLeague, () => {});
  }, []);
  if (!league) return null;
  const fun = league.fun;

  if (!league.on)
    return (
      <section className="mt-6 flex flex-wrap items-center gap-4 rounded-3xl bg-white p-5 ring-1 ring-line">
        <span className="text-4xl" aria-hidden>
          🏆
        </span>
        <div className="min-w-[240px] flex-1">
          <h2 className="font-extrabold">Giải đấu tuần</h2>
          <p className="text-sm text-sub">
            Thi điểm luyện tập với các bạn lớp {league.grade} trên cả nước (chỉ hiện biệt danh). Nhờ bố mẹ bật
            trong trang phụ huynh để tham gia nhé!
          </p>
        </div>
      </section>
    );

  const me = league.me!;
  const board = league.board ?? [];
  const showBoard = fun || open;
  return (
    <section className="mt-6 rounded-3xl bg-gradient-to-br from-violet-50 to-amber-50 p-5 ring-1 ring-line">
      <div className="flex flex-wrap items-center gap-4">
        <span className="text-4xl" aria-hidden>
          🏆
        </span>
        <div className="min-w-[220px] flex-1">
          <h2 className="font-extrabold">Giải đấu tuần · Bảng {league.bracket ?? `lớp ${league.grade}`}</h2>
          <p className="text-sm text-sub">
            Bạn là <b>{me.emoji} {me.name}</b> · hạng {me.tier.emoji} {me.tier.name} · {timeLeft(league.closes_at)}
          </p>
        </div>
        <div className="text-right">
          <div className="text-3xl font-extrabold text-violet">#{me.rank}</div>
          <div className="text-xs font-bold text-sub">
            {league.small
              ? `${me.points} điểm · tuần trước ${league.last_week_points ?? 0}`
              : `${me.points} điểm · top ${me.top_percent}% của ${me.size} bạn`}
          </div>
        </div>
      </div>
      {league.small && (
        <p className="mt-3 rounded-2xl bg-white/70 px-3 py-2 text-sm font-bold">
          🙂 Bảng tuần này còn ít bạn: hãy vượt điểm của chính mình tuần trước ({league.last_week_points ?? 0} điểm)
          để được +{league.rules.beat_stars} ⭐ và lên hạng. Các bạn 🤖 là bạn ảo cùng chạy cho vui, không nhận sao.
        </p>
      )}
      <p className="mt-3 text-xs text-sub">
        Điểm: mỗi câu đúng ngay lần đầu (luyện tập, bài tập, đấu trùm, 60 giây), câu khó nhiều điểm hơn, tối đa{" "}
        {league.rules.daily_cap} điểm một ngày. Chốt lúc {league.rules.close_hour} giờ tối Chủ nhật.{" "}
        {league.small
          ? `Từ ${league.rules.min_real} bạn thật trở lên, top 3 được ${Object.values(league.rules.prizes).join(", ")} ⭐.`
          : `Top 3 được ${Object.values(league.rules.prizes).join(", ")} ⭐; nhóm đầu lên hạng.`}{" "}
        Lên hạng cần luyện ít nhất {league.rules.promote_days} ngày trong tuần (đã luyện {me.days} ngày).
      </p>
      {!fun && (
        <button type="button" onClick={() => setOpen(!open)} className="mt-2 text-sm font-bold text-violet hover:underline">
          {open ? "Ẩn bảng xếp hạng" : "Xem bảng xếp hạng"}
        </button>
      )}
      {showBoard && (
        <ol className="mt-3 max-h-[360px] divide-y divide-line overflow-y-auto rounded-2xl bg-white ring-1 ring-line">
          {board.map((r) => (
            <li
              key={`${r.kind}-${r.rank}-${r.name}`}
              className={cn(
                "flex items-center gap-3 px-4 py-2 text-sm",
                r.me && "bg-amber-50 font-extrabold",
                r.kind !== "real" && "italic text-sub",
              )}
            >
              <span className="w-8 text-center font-extrabold text-sub">
                {fun && r.kind === "real" && !league.small && r.rank <= 3 ? ["🥇", "🥈", "🥉"][r.rank - 1] : r.rank}
              </span>
              <span aria-hidden>{r.emoji}</span>
              <span className="flex-1">
                {r.name}
                {r.me && " (bạn)"}
              </span>
              <span aria-label="hạng">{r.tier}</span>
              <span className="w-16 text-right tabular-nums">{r.points}</span>
            </li>
          ))}
        </ol>
      )}
      {league.last && <LastWeek league={league} onClose={() => setLeague({ ...league, last: null })} />}
    </section>
  );
}

function LastWeek({ league, onClose }: { league: League; onClose: () => void }) {
  const r = league.last!;
  const up = r.tier_after.n > r.tier_before.n;
  const down = r.tier_after.n < r.tier_before.n;
  const self = r.mode === "self";
  const beat = self && r.stars > 1;
  const close = () => {
    void api.leagueSeen(r.week);
    onClose();
  };
  return (
    <div className="fixed inset-0 z-[62] flex items-center justify-center bg-black/30 p-6" onClick={close}>
      <div
        role="dialog"
        aria-label="Kết quả giải đấu tuần trước"
        className="hc-pop w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {league.fun && <Mascot mood={(!self && r.rank <= 3) || up || beat ? "vui-mung" : "dong-vien"} size={110} className="mx-auto" />}
        <div className="text-sm font-bold uppercase tracking-wide text-violet">Kết quả tuần trước</div>
        {self ? (
          <>
            <div className="mt-2 text-4xl font-extrabold">{r.points} điểm</div>
            <p className="mt-2 text-sub">
              {beat ? "Bạn đã vượt điểm của chính mình tuần trước! 🎉" : "Tuần này thử vượt điểm tuần trước nhé!"}
            </p>
          </>
        ) : (
          <>
            <div className="mt-2 text-4xl font-extrabold">
              {r.rank <= 3 ? ["🥇", "🥈", "🥉"][r.rank - 1] : `#${r.rank}`}
              <span className="text-base text-sub"> / {r.size} bạn</span>
            </div>
            <p className="mt-2 text-sub">{r.points} điểm</p>
          </>
        )}
        <p className="mt-2 font-bold">
          {up
            ? `Lên hạng ${r.tier_after.emoji} ${r.tier_after.name}!`
            : down
              ? `Tuần này học thêm một chút để lên lại hạng ${r.tier_before.emoji} ${r.tier_before.name} nhé!`
              : `Giữ hạng ${r.tier_after.emoji} ${r.tier_after.name}`}
        </p>
        {r.stars > 0 && <p className="mt-1 font-extrabold text-amber-600">+{r.stars} ⭐</p>}
        <Button className="mt-5" onClick={close}>
          Tuần mới, cố lên!
        </Button>
      </div>
    </div>
  );
}
