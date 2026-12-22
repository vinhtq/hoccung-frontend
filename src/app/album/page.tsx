"use client";

import { useEffect, useState } from "react";
import { LearnerHeader } from "@/components/learn/learner-header";
import { Notice } from "@/components/ui/card";
import { type Album, api, errorText } from "@/lib/api";
import { setSoundOn, soundOn } from "@/lib/celebrate";
import { cn } from "@/lib/cn";
import { useLearner } from "@/lib/use-learner";

// Bộ sưu tập sticker: the stars earned for right answers and the stickers they bought.
export default function AlbumPage() {
  const { profile } = useLearner();
  const [album, setAlbum] = useState<Album | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sound, setSound] = useState(true);

  useEffect(() => setSound(soundOn()), []);
  useEffect(() => {
    if (!profile) return;
    api.rewards().then(setAlbum, (e) => setError(errorText(e)));
  }, [profile]);

  if (!profile) return <div className="min-h-dvh" />;
  const owned = album?.stickers.filter((s) => s.count > 0).length ?? 0;
  const done = album ? album.stars_per_sticker - album.next_sticker_in : 0;

  return (
    <div className="flex min-h-dvh flex-col">
      <LearnerHeader profile={profile} />
      <main className="mx-auto w-full max-w-[1000px] flex-1 px-5 py-8">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1">
            <h1 className="text-[26px] font-extrabold">Bộ sưu tập sticker</h1>
            <p className="mt-1 text-sm text-sub">
              Mỗi câu trả lời đúng được 1 ⭐. Đủ {album?.stars_per_sticker ?? 10} ⭐ là có một sticker mới!
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSoundOn(!sound);
              setSound(!sound);
            }}
            className="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-line hover:bg-violet-50"
          >
            {sound ? "🔔 Âm thanh: bật" : "🔕 Âm thanh: tắt"}
          </button>
        </div>

        {error && <Notice tone="bad">{error}</Notice>}

        {album && (
          <>
            <div className="mt-6 flex flex-wrap items-center gap-6 rounded-3xl bg-amber-50 p-5 ring-1 ring-amber-200">
              <div className="text-4xl font-extrabold text-amber-600">⭐ {album.stars}</div>
              <div className="min-w-[220px] flex-1">
                <div className="text-sm font-semibold">
                  Thêm {album.next_sticker_in} ⭐ nữa là có sticker mới
                </div>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-white ring-1 ring-amber-200">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{ width: `${(done / album.stars_per_sticker) * 100}%` }}
                  />
                </div>
              </div>
              <div className="text-sm font-semibold text-sub">
                Đã có {owned}/{album.stickers.length} sticker
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-4 sm:grid-cols-5 lg:grid-cols-6">
              {album.stickers.map((s) => (
                <div
                  key={s.id}
                  className={cn(
                    "relative flex flex-col items-center rounded-2xl bg-white p-4 text-center ring-1 ring-line",
                    !s.count && "bg-slate-50",
                  )}
                >
                  <div className={cn("text-5xl leading-none", !s.count && "opacity-25 grayscale")} aria-hidden>
                    {s.count ? s.emoji : "❔"}
                  </div>
                  <div className={cn("mt-2 text-xs font-bold", !s.count && "text-sub")}>
                    {s.count ? s.name : "Chưa mở"}
                  </div>
                  {s.count > 1 && (
                    <span className="absolute right-2 top-2 rounded-full bg-violet px-1.5 text-[11px] font-bold text-white">
                      ×{s.count}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
