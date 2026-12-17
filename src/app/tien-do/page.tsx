"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LearnerHeader } from "@/components/learn/learner-header";
import { LevelBar, NextSteps, SkillMap } from "@/components/learn/skill-map";
import { Card, Notice } from "@/components/ui/card";
import { api, errorText, type Progress } from "@/lib/api";
import { useLearner } from "@/lib/use-learner";

// Tiến độ & bản đồ kỹ năng: level counts, what to do next, and the skill map by grade.
export default function ProgressPage() {
  const { profile } = useLearner();
  const router = useRouter();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) api.progress().then(setProgress, (e) => setError(errorText(e)));
  }, [profile]);

  if (!profile) return <div className="min-h-dvh" />;
  const practise = (skill: string) => router.push(`/luyen-tap?skill=${encodeURIComponent(skill)}`);

  return (
    <div className="flex min-h-dvh flex-col">
      <LearnerHeader profile={profile} />
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-5 py-8">
        <h1 className="text-[26px] font-extrabold">Tiến độ môn Toán</h1>
        {error && (
          <Notice tone="bad" className="mt-4">
            {error}
          </Notice>
        )}
        {!progress && !error && <div className="mt-6 h-48 animate-pulse rounded-[20px] bg-white" />}
        {progress && (
          <>
            <Card className="mt-5 p-6">
              <div className="mb-3 text-sm text-sub">
                {progress.skills.length} kỹ năng từ lớp 1 · bạn đang học lớp {progress.grade}
              </div>
              <LevelBar levels={progress.levels} />
            </Card>
            <h2 className="mt-8 mb-3 text-xs font-bold tracking-wide text-sub uppercase">Nên luyện tiếp</h2>
            <NextSteps steps={progress.next_steps} onPick={practise} />
            <h2 className="mt-8 mb-3 text-xs font-bold tracking-wide text-sub uppercase">Bản đồ kỹ năng</h2>
            <SkillMap progress={progress} onPick={practise} />
          </>
        )}
      </main>
    </div>
  );
}
