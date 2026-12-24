"use client";

import { useEffect, useState } from "react";
import { DressedMascot } from "@/components/fun/habits";
import { LearnerHeader } from "@/components/learn/learner-header";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { ApiError, api, errorText, type Shop, type ShopSlot } from "@/lib/api";
import { chime } from "@/lib/celebrate";
import { cn } from "@/lib/cn";
import { useLearner } from "@/lib/use-learner";

const SLOT_NAMES: Record<ShopSlot, string> = {
  hat: "Mũ và nơ",
  glasses: "Kính",
  pet: "Bạn đồng hành",
  thing: "Đồ chơi",
  bg: "Phông nền",
};

/** Cửa hàng sao: things for the mascot, bought with stars. Spending doesn't take away stickers or a
 *  parent's goal; only the balance goes down. */
export default function ShopPage() {
  const { profile } = useLearner();
  const [shop, setShop] = useState<Shop | null>(null);
  const [slot, setSlot] = useState<ShopSlot>("hat");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) api.shop().then(setShop, (e) => setError(errorText(e)));
  }, [profile]);

  async function act(fn: () => Promise<Shop>, sound = false) {
    setBusy(true);
    setError(null);
    try {
      setShop(await fn());
      if (sound) chime(true);
    } catch (e) {
      setError(e instanceof ApiError && e.code === "not_enough_stars" ? "Chưa đủ sao, luyện thêm một chút nhé!" : errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (!profile) return <div className="min-h-dvh" />;
  return (
    <div className="flex min-h-dvh flex-col">
      <LearnerHeader profile={profile} />
      <main className="mx-auto w-full max-w-[1000px] flex-1 px-5 py-8">
        <h1 className="text-[26px] font-extrabold">Cửa hàng sao 🛍️</h1>
        <p className="mt-1 text-sm text-sub">
          Dùng sao để mua đồ cho Học cùng. Sao đã tiêu vẫn được tính cho sticker và mục tiêu của bố mẹ.
        </p>
        {error && (
          <div className="mt-4">
            <Notice tone="warn">{error}</Notice>
          </div>
        )}
        {!shop ? (
          <p className="py-10 text-center text-sub">Đang mở cửa hàng…</p>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-[260px_1fr]">
            <div className="flex flex-col items-center gap-3 rounded-3xl bg-white p-6 ring-1 ring-line">
              <DressedMascot wear={shop.wear} mood="vui-mung" size={180} />
              <div className="text-2xl font-extrabold text-amber-600">{shop.balance} ⭐</div>
              <div className="text-xs text-sub">đã nhận tất cả {shop.stars} ⭐</div>
            </div>
            <div>
              <div role="tablist" aria-label="Loại đồ" className="flex flex-wrap gap-2">
                {shop.slots.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="tab"
                    aria-selected={slot === s}
                    onClick={() => setSlot(s)}
                    className={cn(
                      "rounded-full px-4 py-2 text-sm font-bold ring-1",
                      slot === s ? "bg-violet text-white ring-violet" : "bg-white text-ink ring-line",
                    )}
                  >
                    {SLOT_NAMES[s]}
                  </button>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {shop.items
                  .filter((i) => i.slot === slot)
                  .map((i) => (
                    <div
                      key={i.id}
                      className={cn("flex flex-col items-center rounded-3xl bg-white p-4 text-center ring-1", i.worn ? "ring-violet" : "ring-line")}
                    >
                      <span className="text-5xl" aria-hidden>
                        {i.emoji}
                      </span>
                      <span className="mt-2 font-bold">{i.name}</span>
                      {i.owned ? (
                        <Button
                          className="mt-3"
                          variant={i.worn ? "secondary" : "primary"}
                          disabled={busy}
                          onClick={() => act(() => api.wear(i.slot, i.worn ? null : i.id))}
                        >
                          {i.worn ? "Cởi ra" : "Đeo vào"}
                        </Button>
                      ) : (
                        <Button
                          className="mt-3"
                          disabled={busy || shop.balance < i.price}
                          onClick={() => act(() => api.buy(i.id), true)}
                        >
                          {i.price} ⭐
                        </Button>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
