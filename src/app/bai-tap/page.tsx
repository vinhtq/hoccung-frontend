"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HomeworkStatus } from "@/components/learn/homework-status";
import { LearnerHeader } from "@/components/learn/learner-header";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { api, errorText, type HomeworkSummary } from "@/lib/api";
import { useLearner } from "@/lib/use-learner";

// Bài tập: sets from a parent or made by the learner (60% weak skills, 30% current, 10% review).
export default function HomeworkList() {
  const { profile } = useLearner();
  const router = useRouter();
  const [list, setList] = useState<HomeworkSummary[] | null>(null);
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) api.homework().then(setList, (e) => setError(errorText(e)));
  }, [profile]);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const hw = await api.createHomework({ count });
      router.push(`/bai-tap/${hw.id}`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  if (!profile) return <div className="min-h-dvh" />;
  const open = list?.filter((h) => h.status !== "done") ?? [];
  const done = list?.filter((h) => h.status === "done") ?? [];

  return (
    <div className="flex min-h-dvh flex-col">
      <LearnerHeader profile={profile} />
      <main className="mx-auto w-full max-w-[1000px] flex-1 px-5 py-8">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1">
            <h1 className="text-[26px] font-extrabold">Bài tập</h1>
            <p className="mt-1 text-sm text-sub">Bài phụ huynh giao và bài bạn tự tạo. Làm xong mới xem được đáp án.</p>
          </div>
          <Card className="flex items-center gap-3 p-3">
            <span className="pl-2 text-sm font-semibold">Tạo bài mới</span>
            <select
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="h-9 rounded-full border border-line bg-white px-3 text-sm"
              aria-label="Số câu"
            >
              {[5, 10, 15, 20].map((n) => (
                <option key={n} value={n}>
                  {n} câu
                </option>
              ))}
            </select>
            <Button size="sm" onClick={create} disabled={busy}>
              {busy ? "Đang tạo…" : "Tạo"}
            </Button>
          </Card>
        </div>
        {error && (
          <Notice tone="bad" className="mt-4">
            {error}
          </Notice>
        )}

        <Section title="Cần làm" items={open} empty="Không có bài nào đang chờ. Tạo một bài mới để luyện nhé!" />
        {done.length > 0 && <Section title="Đã xong" items={done} />}
        {list === null && !error && <div className="mt-6 h-32 animate-pulse rounded-[20px] bg-white" />}
      </main>
    </div>
  );
}

function Section({ title, items, empty }: { title: string; items: HomeworkSummary[]; empty?: string }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-xs font-bold tracking-wide text-sub uppercase">{title}</h2>
      {items.length === 0 && empty && <p className="text-sm text-sub">{empty}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((h) => (
          <Link key={h.id} href={`/bai-tap/${h.id}`}>
            <Card className="p-5 transition hover:border-violet">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{h.title}</div>
                  <div className="mt-0.5 text-xs text-sub">
                    {h.created_by === "parent" ? "Phụ huynh giao" : "Tự tạo"} · hạn{" "}
                    {new Date(h.due_at).toLocaleDateString("vi-VN")}
                  </div>
                </div>
                <HomeworkStatus status={h.status} />
              </div>
              <div className="mt-4 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-bg">
                  <div className="bg-brand h-full" style={{ width: `${(h.done / Math.max(1, h.total)) * 100}%` }} />
                </div>
                <span className="text-xs font-semibold text-sub">
                  {h.done}/{h.total} câu · đúng {h.solved}
                </span>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}
