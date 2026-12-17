"use client";

import { useCallback, useEffect, useState } from "react";
import { ExercisePlayer } from "@/components/learn/exercise-player";
import { LearnerHeader } from "@/components/learn/learner-header";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { api, errorText, type Item } from "@/lib/api";
import { useLearner } from "@/lib/use-learner";

// Luyện tập: one question at a time, picked from the learner's skill map (or one skill when
// opened from "Tiến độ" with ?skill=). Graded by SymPy, so it never uses AI turns.
export default function PracticePage() {
  const { profile } = useLearner();
  const [skill, setSkill] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [item, setItem] = useState<Item | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [count, setCount] = useState({ done: 0, right: 0 });

  useEffect(() => {
    setSkill(new URLSearchParams(window.location.search).get("skill"));
    setReady(true);
  }, []);

  const next = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItem(await api.nextItem(skill));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [skill]);

  useEffect(() => {
    if (profile && ready) void next();
  }, [profile, ready, next]);

  if (!profile) return <div className="min-h-dvh" />;

  return (
    <div className="flex min-h-dvh flex-col">
      <LearnerHeader profile={profile} />
      <main className="mx-auto w-full max-w-[820px] flex-1 px-5 py-8">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <h1 className="text-[26px] font-extrabold">Luyện tập Toán</h1>
          {skill && item && (
            <span className="rounded-full bg-violet-50 px-3 py-1 text-sm font-semibold text-violet">
              Chỉ luyện: {item.skill_name}
            </span>
          )}
          {skill && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                window.history.replaceState(null, "", "/luyen-tap");
                setSkill(null);
              }}
            >
              Luyện tất cả
            </Button>
          )}
          <div className="flex-1" />
          {count.done > 0 && (
            <span className="text-sm text-sub">
              Phiên này: đúng {count.right}/{count.done} câu
            </span>
          )}
        </div>
        <p className="mb-6 text-sm text-sub">
          Luyện tập không dùng lượt hỏi AI. Học cùng chọn câu theo chỗ bạn còn yếu, bài đang học và bài cần ôn lại.
        </p>

        {error && (
          <Notice tone={error.includes("tạm dừng") ? "warn" : "bad"} className="mb-4">
            {error}
            <Button variant="secondary" size="sm" className="ml-3" onClick={next}>
              Thử lại
            </Button>
          </Notice>
        )}
        {loading && !item && <div className="h-64 animate-pulse rounded-[20px] bg-white" />}
        {item && (
          <div className={loading ? "pointer-events-none opacity-60" : undefined}>
            <ExercisePlayer
              key={item.id}
              item={item}
              onAnswered={(r) => {
                if (r.tries === 1) setCount((c) => ({ done: c.done + 1, right: c.right + (r.correct ? 1 : 0) }));
              }}
              onNext={next}
            />
          </div>
        )}
      </main>
    </div>
  );
}
