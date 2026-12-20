"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HomeworkStatus } from "@/components/learn/homework-status";
import { LearnerHeader } from "@/components/learn/learner-header";
import { WorksheetBuilder } from "@/components/learn/worksheet-builder";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { usePracticeSubject } from "@/components/learn/subject-tabs";
import {
  api,
  type Book,
  errorText,
  type HomeworkDetail,
  type HomeworkIn,
  type HomeworkSummary,
  type Profile,
  practiceSubjectsFor,
  type Subject,
  subjectById,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { useLearner } from "@/lib/use-learner";

type Filter = "all" | "open" | "overdue" | "done";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "open", label: "Cần làm" },
  { id: "overdue", label: "Quá hạn" },
  { id: "done", label: "Đã xong" },
];

function dueText(h: HomeworkSummary) {
  if (h.status === "done") return "Đã xong";
  const days = Math.round((new Date(h.due_at).getTime() - Date.now()) / 86_400_000);
  if (days < 0) return `Quá hạn ${-days} ngày`;
  if (days === 0) return "Hạn hôm nay";
  if (days === 1) return "Hạn mai";
  return `Hạn ${new Date(h.due_at).toLocaleDateString("vi-VN")}`;
}

// Bài tập · Danh sách + chi tiết (Penpot): filter tabs and the list on the left, the selected set on
// the right with each question's state and "Tiếp tục làm". Sets come from a parent or the learner
// (60% weak skills, 30% current, 10% review).
export default function HomeworkList() {
  const { profile } = useLearner();
  const router = useRouter();
  const [list, setList] = useState<HomeworkSummary[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<HomeworkDetail | null>(null);
  const [building, setBuilding] = useState(false);
  const [book, setBook] = useState<Book | null>(null);
  const [skills, setSkills] = useState<{ code: string; name: string; grade: number }[]>([]);
  const { subject, setSubject } = usePracticeSubject(profile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    api.homework().then(
      (l) => {
        setList(l);
        setSelected((s) => s ?? l.find((h) => h.status !== "done")?.id ?? l[0]?.id ?? null);
      },
      (e) => setError(errorText(e)),
    );
  }, [profile]);

  useEffect(() => {
    setDetail(null);
    if (selected) api.homeworkDetail(selected).then(setDetail, (e) => setError(errorText(e)));
  }, [selected]);

  // Topics to pick from: the textbook's chapters, or the subject's skills up to the learner's grade.
  useEffect(() => {
    if (!profile || !building) return;
    setBook(null);
    Promise.all([api.book(subject).catch(() => null), api.skills(subject)]).then(([b, sk]) => {
      setBook(b);
      const grade = b?.grade ?? 12;
      setSkills(sk.skills.filter((x) => x.grade <= grade));
    }, (e) => setError(errorText(e)));
  }, [profile, subject, building]);

  async function create(body: HomeworkIn) {
    setBusy(true);
    setError(null);
    try {
      const hw = await api.createHomework(body);
      router.push(`/bai-tap/${hw.id}`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  if (!profile) return <div className="min-h-dvh" />;
  const count_ = (f: Filter) => (list ?? []).filter((h) => f === "all" || h.status === f).length;
  const shown = (list ?? []).filter((h) => filter === "all" || h.status === filter);
  const waiting = count_("open");
  const overdue = count_("overdue");

  return (
    <div className="flex min-h-dvh flex-col">
      <LearnerHeader profile={profile} />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-8">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1">
            <h1 className="text-[26px] font-extrabold">Bài tập</h1>
            <p className="mt-1 text-sm text-sub">
              {list ? `${waiting} bài đang chờ · ${overdue} bài quá hạn` : "…"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value as Subject)}
              className="h-9 rounded-full border border-line bg-white px-3 text-sm"
              aria-label="Môn"
            >
              {practiceSubjectsFor(profile).map((id) => (
                <option key={id} value={id}>
                  {subjectById(id, profile).name}
                </option>
              ))}
            </select>
            <Button size="sm" onClick={() => setBuilding((v) => !v)} variant={building ? "secondary" : undefined}>
              {building ? "Đóng" : "Tạo phiếu bài tập"}
            </Button>
          </div>
        </div>
        {building && (
          <Card className="mt-5 p-5">
            <h2 className="mb-4 font-extrabold">Phiếu bài tập mới · {subjectById(subject, profile).name}</h2>
            <WorksheetBuilder
              subject={subject}
              book={book}
              skills={skills}
              busy={busy}
              submitLabel="Tạo phiếu"
              onCreate={(body) => void create(body)}
            />
          </Card>
        )}
        {error && (
          <Notice tone="bad" className="mt-4">
            {error}
          </Notice>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-semibold",
                filter === f.id ? "bg-ink text-white" : "border border-line bg-white text-sub hover:text-ink",
              )}
            >
              {f.label} · {count_(f.id)}
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_400px]">
          <div className="space-y-3">
            {list === null && !error && <div className="h-32 animate-pulse rounded-[20px] bg-white" />}
            {list && shown.length === 0 && (
              <p className="rounded-[20px] bg-white p-6 text-sm text-sub">
                Không có bài nào ở đây. Tạo một bài luyện mới để bắt đầu nhé!
              </p>
            )}
            {shown.map((h) => {
              const subject = subjectById(h.subject, profile);
              return (
                <button
                  key={h.id}
                  onClick={() => setSelected(h.id)}
                  className={cn(
                    "flex w-full items-center gap-4 rounded-[20px] border bg-white p-4 text-left transition",
                    selected === h.id ? "border-violet ring-2 ring-violet/15" : "border-line hover:border-violet/50",
                  )}
                >
                  <span
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-lg font-extrabold"
                    style={{ background: subject.bg, color: subject.color }}
                  >
                    {subject.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold" style={{ color: subject.color }}>
                        {subject.name}
                      </span>
                      <HomeworkStatus status={h.status} />
                    </div>
                    <div className="mt-0.5 truncate font-bold">
                      {h.title} · {h.total} câu
                    </div>
                    <div className="text-xs text-sub">{dueText(h)}</div>
                  </div>
                  <span className="text-sm font-bold text-sub">
                    {h.done}/{h.total}
                  </span>
                </button>
              );
            })}
          </div>

          {detail && <DetailPanel hw={detail} learner={profile} />}
        </div>
      </main>
    </div>
  );
}

function DetailPanel({ hw, learner }: { hw: HomeworkDetail; learner: Profile | null }) {
  const next = hw.items.findIndex((i) => !i.state?.done);
  const skills = [...new Set(hw.items.map((i) => i.skill_name))];
  return (
    <Card className="h-fit p-6 lg:sticky lg:top-6">
      <div className="text-xs font-bold text-violet">{subjectById(hw.subject, learner).name}</div>
      <h2 className="mt-1 text-xl font-extrabold">{hw.title}</h2>
      <p className="mt-1 text-xs text-sub">
        Giao bởi: {hw.created_by === "parent" ? "phụ huynh" : "Học cùng (bạn tự tạo)"} · phụ huynh xem được kết quả
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-bg p-3">
          <dt className="text-xs text-sub">Hạn nộp</dt>
          <dd className="font-bold">{new Date(hw.due_at).toLocaleDateString("vi-VN")}</dd>
        </div>
        <div className="rounded-xl bg-bg p-3">
          <dt className="text-xs text-sub">Tiến độ</dt>
          <dd className="font-bold">
            {hw.done}/{hw.total} · đúng {hw.solved}
          </dd>
        </div>
        <div className="col-span-2 rounded-xl bg-bg p-3">
          <dt className="text-xs text-sub">Kỹ năng</dt>
          <dd className="font-bold">{skills.slice(0, 4).join(" · ")}{skills.length > 4 ? " …" : ""}</dd>
        </div>
      </dl>
      <div className="mt-5 mb-2 text-xs font-bold tracking-wide text-sub uppercase">Các câu hỏi</div>
      <ul className="max-h-[320px] space-y-1.5 overflow-y-auto">
        {hw.items.map((it, i) => {
          const s = it.state;
          const [text, cls] = s?.solved
            ? ["✓ Đúng", "text-ok"]
            : s?.done
              ? ["✕ Hết lượt thử", "text-bad"]
              : s?.tries
                ? [`✕ Sai ${s.tries} lần`, "text-warn"]
                : ["○ Chưa làm", "text-sub"];
          return (
            <li key={it.id} className="flex items-center justify-between rounded-lg px-3 py-2 text-sm odd:bg-bg">
              <span>
                Câu {i + 1} <span className="text-xs text-sub">· {it.skill_name}</span>
              </span>
              <span className={cn("text-xs font-bold", cls)}>{text}</span>
            </li>
          );
        })}
      </ul>
      <Link href={`/bai-tap/${hw.id}`} className="mt-5 block">
        <Button className="w-full">{next < 0 ? "Xem lại bài làm" : `Tiếp tục làm · Câu ${next + 1}`}</Button>
      </Link>
    </Card>
  );
}
