"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LearnerHeader } from "@/components/learn/learner-header";
import { LevelBar, NextSteps, SkillMap } from "@/components/learn/skill-map";
import { SubjectTabs, usePracticeSubject } from "@/components/learn/subject-tabs";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { api, errorText, type Progress, subjectById } from "@/lib/api";
import { useLearner } from "@/lib/use-learner";

function dueLabel(iso: string) {
  const days = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
  if (days <= 0) return "Hôm nay";
  if (days === 1) return "Mai";
  return new Date(iso).toLocaleDateString("vi-VN", { weekday: "short", day: "2-digit", month: "2-digit" });
}

// Tiến độ · Bản đồ kỹ năng (Penpot): numbers at the top, the skill map, and on the right what is due
// for review (spaced repetition) and what to practise next.
export default function ProgressPage() {
  const { profile } = useLearner();
  const router = useRouter();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { subject, setSubject, ready } = usePracticeSubject(profile);

  useEffect(() => {
    if (!profile || !ready) return;
    setProgress(null);
    setError(null);
    api.progress(subject).then(setProgress, (e) => setError(errorText(e)));
  }, [profile, subject, ready]);

  if (!profile) return <div className="min-h-dvh" />;
  const practise = (skill: string) =>
    router.push(`/luyen-tap?subject=${subject}&skill=${encodeURIComponent(skill)}`);
  const name = subjectById(subject, profile).name;

  const attempts = progress?.skills.reduce((n, s) => n + s.attempts, 0) ?? 0;
  const correct = progress?.skills.reduce((n, s) => n + s.correct, 0) ?? 0;
  const due = (progress?.skills ?? [])
    .filter((s) => s.due_at)
    .sort((a, b) => new Date(a.due_at!).getTime() - new Date(b.due_at!).getTime())
    .slice(0, 6);

  return (
    <div className="flex min-h-dvh flex-col">
      <LearnerHeader profile={profile} />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-8">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1">
            <h1 className="text-[26px] font-extrabold">Tiến độ của mình</h1>
            <p className="mt-1 text-sm text-sub">
              {name} · lớp {progress?.grade ?? profile.grade ?? "…"}
            </p>
          </div>
          <SubjectTabs value={subject} onChange={setSubject} learner={profile} />
        </div>
        {error && (
          <Notice tone="bad" className="mt-4">
            {error}
          </Notice>
        )}
        {!progress && !error && <div className="mt-6 h-48 animate-pulse rounded-[20px] bg-white" />}
        {progress && (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-4">
              <Stat icon="✓" label="Đúng ngay lần đầu" value={attempts ? `${Math.round((correct / attempts) * 100)}%` : "–"} />
              <Stat icon="✎" label="Câu đã làm" value={String(attempts)} />
              <Stat icon="★" label="Kỹ năng đã vững" value={`${progress.levels.strong} / ${progress.skills.length}`} />
              <Stat icon="↺" label="Đến hạn ôn hôm nay" value={String(due.filter((d) => dueLabel(d.due_at!) === "Hôm nay").length)} />
            </div>

            <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_360px]">
              <Card className="p-6">
                <h2 className="mb-4 font-extrabold">Bản đồ kỹ năng · {name}</h2>
                <LevelBar levels={progress.levels} />
                <div className="mt-6">
                  <SkillMap progress={progress} onPick={practise} />
                </div>
              </Card>

              <div className="space-y-5">
                <Card className="p-5">
                  <h2 className="font-extrabold">Đến hạn ôn lại</h2>
                  <p className="text-xs text-sub">Lặp lại ngắt quãng · vài phút mỗi mục</p>
                  {due.length === 0 && <p className="mt-3 text-sm text-sub">Chưa có kỹ năng nào cần ôn.</p>}
                  <ul className="mt-3 space-y-2">
                    {due.map((s) => (
                      <li key={s.code} className="flex items-center gap-3 rounded-xl bg-bg px-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold">{s.name}</div>
                          <div className="text-xs text-sub">
                            {name} · {dueLabel(s.due_at!)}
                          </div>
                        </div>
                        <Button size="sm" variant="secondary" onClick={() => practise(s.code)}>
                          Ôn ngay
                        </Button>
                      </li>
                    ))}
                  </ul>
                </Card>
                <Card className="p-5">
                  <h2 className="mb-3 font-extrabold">Nên luyện tiếp</h2>
                  <NextSteps steps={progress.next_steps} onPick={practise} stacked />
                </Card>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-lg text-violet">{icon}</span>
      <div>
        <div className="text-xl font-extrabold">{value}</div>
        <div className="text-xs text-sub">{label}</div>
      </div>
    </Card>
  );
}
