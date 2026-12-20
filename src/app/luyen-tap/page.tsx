"use client";

import { Maximize2, Minimize2, PenLine } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChapterBar } from "@/components/learn/chapter-bar";
import { ExercisePlayer } from "@/components/learn/exercise-player";
import { LearnerHeader } from "@/components/learn/learner-header";
import { SubjectTabs, usePracticeSubject } from "@/components/learn/subject-tabs";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { api, errorText, type Item, subjectById } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useClock } from "@/lib/use-clock";
import { useFocusMode } from "@/lib/use-focus-mode";
import { useLearner } from "@/lib/use-learner";

// Luyện tập: one question at a time, picked from the learner's skill map (or one skill when
// opened from "Tiến độ" with ?skill=), in the chosen subject (Toán, Vật lí, Hóa học, Ngữ văn). Graded by SymPy / Pint,
// or against an answer list for Ngữ văn, so it never uses AI turns.
export default function PracticePage() {
  const { profile } = useLearner();
  const [skill, setSkill] = useState<string | null>(null);
  const [item, setItem] = useState<Item | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [count, setCount] = useState({ done: 0, right: 0 });
  const { focus, enter, leave } = useFocusMode();
  const clock = useClock();
  const { subject, setSubject, ready } = usePracticeSubject(profile);

  useEffect(() => {
    setSkill(new URLSearchParams(window.location.search).get("skill"));
  }, []);

  const next = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItem(await api.nextItem(skill, subject));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [skill, subject]);

  useEffect(() => {
    if (profile && ready) void next();
  }, [profile, ready, next]);

  if (!profile) return <div className="min-h-dvh" />;

  return (
    <div className="flex min-h-dvh flex-col">
      {focus ? (
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-white px-5">
          <span className="font-extrabold">Đang tập trung</span>
          {item && <span className="hidden truncate text-sm text-sub sm:inline">· {item.skill_name}</span>}
          <div className="flex-1" />
          <span className="text-sm font-semibold text-sub tabular-nums">
            {count.done > 0 && <>Đúng {count.right}/{count.done} · </>}⏱ {clock}
          </span>
          <Button variant="secondary" size="sm" onClick={leave}>
            <Minimize2 className="mr-1.5 h-4 w-4" /> Thoát
          </Button>
        </header>
      ) : (
        <LearnerHeader profile={profile} />
      )}
      <main className={cn("mx-auto w-full flex-1 px-5", focus ? "max-w-[1000px] py-6" : "max-w-[820px] py-8")}>
        <div className={cn("mb-5 flex flex-wrap items-center gap-3", focus && "hidden")}>
          <h1 className="text-[26px] font-extrabold">Luyện tập {subjectById(subject, profile).name}</h1>
          <SubjectTabs
            learner={profile}
            value={subject}
            onChange={(s) => {
              setSubject(s);
              setSkill(null);
              setItem(null);
              setCount({ done: 0, right: 0 });
            }}
          />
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
                window.history.replaceState(null, "", `/luyen-tap?subject=${subject}`);
                setSkill(null);
              }}
            >
              Luyện tất cả
            </Button>
          )}
          <div className="flex-1" />
          {subject === "literature" && (
            <Link
              href="/luyen-viet"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-violet-50 px-4 text-sm font-semibold text-violet hover:bg-violet/15"
            >
              <PenLine className="h-4 w-4" /> Luyện viết
            </Link>
          )}
          {count.done > 0 && (
            <span className="text-sm text-sub">
              Phiên này: đúng {count.right}/{count.done} câu
            </span>
          )}
          <Button variant="secondary" size="sm" onClick={enter} title="Ẩn menu, toàn màn hình">
            <Maximize2 className="mr-1.5 h-4 w-4" /> Tập trung
          </Button>
        </div>
        <p className={cn("mb-6 text-sm text-sub", focus && "hidden")}>
          Luyện tập không dùng lượt hỏi AI. Học cùng chọn câu theo chỗ bạn còn yếu, bài đang học và bài cần ôn lại.
        </p>

        {!skill && !focus && (
          <ChapterBar
            subject={subject}
            onPractise={(code) => {
              window.history.replaceState(null, "", `/luyen-tap?skill=${code}`);
              setItem(null);
              setSkill(code);
            }}
          />
        )}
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
