"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Reward, Sticker } from "@/lib/api";
import { chime, onReward } from "@/lib/celebrate";
import { cn } from "@/lib/cn";

const COLORS = ["#7c5cff", "#ff8a3d", "#22c55e", "#facc15", "#ec4899", "#38bdf8"];

type Piece = { id: number; left: number; delay: number; drift: number; color: string; size: number; round: boolean };

function pieces(n: number, seed: number): Piece[] {
  return Array.from({ length: n }, (_, i) => ({
    id: seed * 1000 + i,
    left: Math.random() * 100,
    delay: Math.random() * 250,
    drift: (Math.random() - 0.5) * 160,
    color: COLORS[i % COLORS.length],
    size: 7 + Math.random() * 7,
    round: Math.random() < 0.35,
  }));
}

/** Confetti, "+1 ⭐" and new stickers for right answers (see lib/celebrate.ts). Mounted once, in the
 *  learner header; keeps the star counter beside the learner's name. */
export function RewardLayer({ initialStars, fun }: { initialStars: number; fun: boolean }) {
  const [stars, setStars] = useState(initialStars);
  const [show, setShow] = useState(fun);
  const [burst, setBurst] = useState<{ n: number; pieces: Piece[] } | null>(null);
  const [toast, setToast] = useState<Reward | null>(null);
  const [sticker, setSticker] = useState<Sticker | null>(null);
  const reduced =
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => setStars(initialStars), [initialStars]);
  useEffect(() => setShow(fun), [fun]);

  useEffect(
    () =>
      onReward((r) => {
        setStars(r.stars);
        setShow(r.fun);
        if (!r.fun) return;
        chime(Boolean(r.sticker));
        setToast(r);
        if (!reduced) setBurst((b) => ({ n: (b?.n ?? 0) + 1, pieces: pieces(r.sticker ? 70 : 36, (b?.n ?? 0) + 1) }));
        if (r.sticker) window.setTimeout(() => setSticker(r.sticker), 600);
      }),
    [reduced],
  );

  useEffect(() => {
    if (!burst) return;
    const t = window.setTimeout(() => setBurst(null), 2200);
    return () => window.clearTimeout(t);
  }, [burst]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  return (
    <>
      {show && (
        <Link
          href="/album"
          title="Bộ sưu tập sticker"
          className="flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1.5 text-sm font-extrabold text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100"
        >
          <span aria-hidden>⭐</span>
          <span aria-label={`${stars} sao`}>{stars}</span>
        </Link>
      )}

      {burst && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
          {burst.pieces.map((p) => (
            <span
              key={p.id}
              className="hc-confetti absolute top-[-16px]"
              style={
                {
                  left: `${p.left}%`,
                  width: p.size,
                  height: p.round ? p.size : p.size * 0.45,
                  background: p.color,
                  borderRadius: p.round ? "9999px" : "2px",
                  animationDelay: `${p.delay}ms`,
                  "--drift": `${p.drift}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="hc-pop fixed left-1/2 top-20 z-[61] -translate-x-1/2 rounded-full bg-white px-5 py-2.5 text-lg font-extrabold text-amber-600 shadow-lg ring-1 ring-amber-200"
        >
          +{toast.added} ⭐{" "}
          <span className="text-sm font-semibold text-sub">
            {toast.sticker ? "Bạn nhận được sticker mới!" : `Thêm ${toast.next_sticker_in} sao nữa là có sticker`}
          </span>
        </div>
      )}

      {sticker && (
        <div
          className="fixed inset-0 z-[62] flex items-center justify-center bg-black/30 p-6"
          onClick={() => setSticker(null)}
        >
          <div
            role="dialog"
            aria-label="Sticker mới"
            className="hc-pop w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-bold uppercase tracking-wide text-violet">Sticker mới!</div>
            <div className="hc-wiggle my-3 text-[88px] leading-none">{sticker.emoji}</div>
            <div className="text-xl font-extrabold">{sticker.name}</div>
            <p className="mt-1 text-sm text-sub">Đã cất vào bộ sưu tập của bạn.</p>
            <div className="mt-5 flex justify-center gap-2">
              <Link
                href="/album"
                onClick={() => setSticker(null)}
                className="rounded-full bg-violet-50 px-4 py-2 text-sm font-bold text-violet hover:bg-violet-100"
              >
                Xem bộ sưu tập
              </Link>
              <button
                type="button"
                onClick={() => setSticker(null)}
                className={cn("rounded-full bg-violet px-5 py-2 text-sm font-bold text-white hover:opacity-90")}
              >
                Học tiếp
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
