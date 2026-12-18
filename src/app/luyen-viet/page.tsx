"use client";

import { ArrowLeft, Flag, PenLine } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PassageCard } from "@/components/learn/exercise-player";
import { LearnerHeader } from "@/components/learn/learner-header";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { Mascot, preloadMascot } from "@/components/mascot";
import { api, type Budget, errorText, type Writing, type WritingTask } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useLearner } from "@/lib/use-learner";
import { FORM_TEXT, LEVEL } from "@/lib/writing";

// Luyện viết (Ngữ văn): the learner writes a paragraph or an essay for a task, and Học cùng gives
// feedback against the task's published checklist (ý, bố cục, dẫn chứng, diễn đạt). The AI never
// writes the text; feedback costs one AI turn and does not count toward skill mastery.


/** Vietnamese "chữ": one per syllable, like the backend's count. */
function countWords(text: string) {
  return text.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
}

function countParagraphs(text: string) {
  return text.split(/\n/).filter((p) => p.trim()).length;
}

export default function WritingPage() {
  const { profile } = useLearner();
  const [tasks, setTasks] = useState<WritingTask[] | null>(null);
  const [grade, setGrade] = useState<number | null>(null);
  const [allGrades, setAllGrades] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTaskId(new URLSearchParams(window.location.search).get("task"));
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await api.writingTasks(allGrades);
      setTasks(r.tasks);
      setGrade(r.grade);
    } catch (e) {
      setError(errorText(e));
    }
  }, [allGrades]);

  useEffect(() => {
    if (profile) void load();
  }, [profile, load]);

  const open = (id: string | null) => {
    setTaskId(id);
    window.history.replaceState(null, "", id ? `/luyen-viet?task=${id}` : "/luyen-viet");
    if (!id) void load();
  };

  if (!profile) return <div className="min-h-dvh" />;
  const task = tasks?.find((t) => t.id === taskId) ?? null;

  return (
    <div className="flex min-h-dvh flex-col">
      <LearnerHeader profile={profile} />
      <main className="mx-auto w-full max-w-[920px] flex-1 px-5 py-8">
        {error && (
          <Notice tone="bad" className="mb-4">
            {error}
          </Notice>
        )}
        {taskId && task ? (
          <TaskView key={task.id} task={task} onBack={() => open(null)} />
        ) : taskId && tasks && !task && !allGrades ? (
          <AllGradesLoader onLoad={() => setAllGrades(true)} />
        ) : (
          <TaskList
            tasks={tasks}
            grade={grade}
            allGrades={allGrades}
            onToggle={() => setAllGrades((v) => !v)}
            onOpen={open}
          />
        )}
      </main>
    </div>
  );
}

/** A link to a task of another grade: load every task, then open it. */
function AllGradesLoader({ onLoad }: { onLoad: () => void }) {
  useEffect(onLoad, [onLoad]);
  return <div className="h-64 animate-pulse rounded-[20px] bg-white" />;
}

function TaskList({
  tasks,
  grade,
  allGrades,
  onToggle,
  onOpen,
}: {
  tasks: WritingTask[] | null;
  grade: number | null;
  allGrades: boolean;
  onToggle: () => void;
  onOpen: (id: string) => void;
}) {
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <h1 className="text-[26px] font-extrabold">Luyện viết Ngữ văn</h1>
        <Link href="/luyen-tap?subject=literature" className="text-sm font-semibold text-violet">
          ← Luyện tập Ngữ văn
        </Link>
      </div>
      <p className="mb-6 max-w-[680px] text-sm text-sub">
        Bạn tự viết, Học cùng nhận xét theo 4 điểm: ý, bố cục, dẫn chứng và diễn đạt, rồi gợi ý để bạn tự sửa. Học cùng
        không viết hộ. Mỗi lần nhận xét dùng 1 lượt hỏi AI, và không tính vào điểm kỹ năng.
      </p>
      <div className="mb-4 flex items-center gap-3 text-sm">
        <span className="font-semibold">{allGrades ? "Đề của mọi lớp" : `Đề cho lớp ${grade ?? "…"}`}</span>
        <Button variant="ghost" size="sm" onClick={onToggle}>
          {allGrades ? "Chỉ đề lớp của mình" : "Xem đề các lớp khác"}
        </Button>
      </div>
      {!tasks ? (
        <div className="h-64 animate-pulse rounded-[20px] bg-white" />
      ) : tasks.length === 0 ? (
        <Notice>Chưa có đề viết cho lớp này. Bấm «Xem đề các lớp khác» nhé.</Notice>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tasks.map((t) => (
            <button
              key={t.id}
              onClick={() => onOpen(t.id)}
              className="flex flex-col items-start rounded-[20px] border border-line bg-white p-5 text-left hover:border-violet"
            >
              <div className="mb-2 flex flex-wrap gap-2 text-xs font-bold">
                <span className="rounded-full bg-violet-50 px-2.5 py-1 text-violet">{FORM_TEXT[t.form]}</span>
                <span className="rounded-full bg-bg px-2.5 py-1 text-sub">
                  {t.words[0]}–{t.words[1]} chữ
                </span>
                {allGrades && (
                  <span className="rounded-full bg-bg px-2.5 py-1 text-sub">
                    Lớp {t.grades[0] === t.grades[1] ? t.grades[0] : `${t.grades[0]}–${t.grades[1]}`}
                  </span>
                )}
              </div>
              <div className="font-bold">{t.title}</div>
              <p className="mt-1 line-clamp-2 text-sm text-sub">{t.prompt}</p>
              {t.latest && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-semibold text-ink">Bản {t.latest.version}:</span>
                  {t.latest.feedback.criteria.map((c) => (
                    <span key={c.id} className={cn("rounded-full px-2 py-0.5 font-bold", LEVEL[c.level].cls)}>
                      {LEVEL[c.level].mark} {t.checklist.find((p) => p.id === c.id)?.name}
                    </span>
                  ))}
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function TaskView({ task, onBack }: { task: WritingTask; onBack: () => void }) {
  const [versions, setVersions] = useState<Writing[]>([]);
  const [shown, setShown] = useState<(Writing & { text: string }) | null>(null);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "warn" | "bad"; text: string } | null>(null);
  const [budget, setBudget] = useState<Budget | null>(null);
  const [reported, setReported] = useState(false);
  const draftKey = `hoccung.writing.${task.id}`;

  useEffect(() => {
    void (async () => {
      const [list, b] = await Promise.all([api.writings(task.id), api.budget()]);
      setVersions(list);
      setBudget(b);
      if (list[0]) {
        const latest = await api.writing(list[0].id);
        setShown(latest);
        setText(latest.text);
        setEditing(false);
      } else {
        setText(localStorage.getItem(draftKey) ?? "");
      }
    })().catch((e) => setNotice({ tone: "bad", text: errorText(e) }));
  }, [task.id, draftKey]);

  // Keep an unsent draft on this device, so a closed tab doesn't lose the work.
  useEffect(() => {
    if (editing) localStorage.setItem(draftKey, text);
  }, [editing, text, draftKey]);

  useEffect(() => preloadMascot("dang-nghi", "vui-mung", "dong-vien"), []);

  const words = useMemo(() => countWords(text), [text]);
  const paragraphs = useMemo(() => countParagraphs(text), [text]);
  const [lo, hi] = task.words;

  async function send() {
    setBusy(true);
    setNotice(null);
    try {
      const w = await api.submitWriting({ task_id: task.id, text, parent_id: shown?.id ?? null });
      setShown(w);
      setBudget(w.budget);
      setVersions((v) => [w, ...v]);
      setEditing(false);
      setReported(false);
      localStorage.removeItem(draftKey);
    } catch (e) {
      setNotice({ tone: "bad", text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  async function openVersion(id: string) {
    const w = await api.writing(id);
    setShown(w);
    setText(w.text);
    setEditing(false);
    setReported(w.reported_wrong);
  }

  const turnsLeft = budget
    ? budget.tier === "full"
      ? budget.full_limit - budget.full_used
      : budget.tier === "saver"
        ? budget.saver_limit - budget.saver_used
        : 0
    : null;

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft className="mr-1 h-4 w-4" /> Các đề viết
      </Button>

      <Card className="p-6 sm:p-8">
        <div className="mb-3 flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-full bg-violet-50 px-3 py-1.5 text-violet">{FORM_TEXT[task.form]}</span>
          <span className="rounded-full bg-bg px-3 py-1.5 text-ink">
            Khoảng {lo}–{hi} chữ
          </span>
        </div>
        {task.passage && <PassageCard passage={task.passage} />}
        <h1 className="text-[22px] leading-relaxed font-bold">{task.prompt}</h1>
        <details className="mt-4 rounded-xl bg-bg px-4 py-3 text-sm">
          <summary className="cursor-pointer font-semibold">Học cùng sẽ nhận xét theo 4 điểm này</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink">
            {task.checklist.map((c) => (
              <li key={c.id}>
                <span className="font-semibold">{c.name}:</span> {c.ask}
              </li>
            ))}
          </ol>
        </details>
      </Card>

      {editing ? (
        <Card className="p-6 sm:p-8">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-bold">
              {shown ? `Sửa bài (bản ${shown.version + 1})` : "Bài viết của bạn"}
            </span>
            <span
              className={cn(
                "font-semibold tabular-nums",
                words < lo ? "text-sub" : words > hi ? "text-warn" : "text-ok",
              )}
            >
              {words} / {lo}–{hi} chữ
              {task.form === "bai_van" && ` · ${paragraphs} đoạn`}
            </span>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={8000}
            rows={task.form === "bai_van" ? 16 : 9}
            spellCheck={false}
            placeholder={
              task.form === "doan_van"
                ? "Viết liền một đoạn, không xuống dòng…"
                : "Mở bài, thân bài, kết bài: mỗi phần ít nhất một đoạn (xuống dòng giữa các đoạn)…"
            }
            className="w-full resize-y rounded-2xl border-2 border-line bg-white px-5 py-4 text-[17px] leading-relaxed focus:border-violet focus:outline-none"
          />
          {task.form === "doan_van" && paragraphs > 1 && (
            <p className="mt-2 text-sm text-warn">Đề yêu cầu một đoạn văn: viết liền, không xuống dòng.</p>
          )}
          {notice && (
            <Notice tone={notice.tone} className="mt-4">
              {notice.text}
            </Notice>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {shown && (
              <Button variant="secondary" onClick={() => openVersion(shown.id)} disabled={busy}>
                Huỷ sửa
              </Button>
            )}
            <div className="flex-1" />
            {busy && <Mascot mood="dang-nghi" size={64} tappable={false} className="-my-3" />}
            {turnsLeft !== null && !busy && (
              <span className="text-sm text-sub">
                {turnsLeft > 0 ? `Dùng 1 lượt hỏi (hôm nay còn ${turnsLeft})` : "Hôm nay đã hết lượt hỏi"}
              </span>
            )}
            <Button onClick={send} disabled={busy || !text.trim() || turnsLeft === 0}>
              <PenLine className="mr-1.5 h-4 w-4" /> {busy ? "Học cùng đang đọc bài…" : "Nhận nhận xét"}
            </Button>
          </div>
        </Card>
      ) : (
        shown && (
          <FeedbackView
            task={task}
            writing={shown}
            reported={reported}
            onReport={async () => {
              await api.reportWriting(shown.id);
              setReported(true);
            }}
            onRevise={() => {
              setText(shown.text);
              setEditing(true);
            }}
            isLatest={versions[0]?.id === shown.id}
          />
        )
      )}

      {versions.length > 1 && (
        <Card className="p-5">
          <div className="mb-3 font-bold">Các bản đã viết</div>
          <div className="space-y-2">
            {versions.map((v) => (
              <button
                key={v.id}
                onClick={() => openVersion(v.id)}
                className={cn(
                  "flex w-full flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-bg",
                  shown?.id === v.id && "bg-violet-50",
                )}
              >
                <span className="font-semibold">Bản {v.version}</span>
                <span className="text-sub">· {v.word_count} chữ ·</span>
                {v.feedback.criteria.map((c) => (
                  <span key={c.id} className={cn("rounded-full px-2 py-0.5 text-xs font-bold", LEVEL[c.level].cls)}>
                    {LEVEL[c.level].mark} {task.checklist.find((p) => p.id === c.id)?.name}
                  </span>
                ))}
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function FeedbackView({
  task,
  writing,
  reported,
  onReport,
  onRevise,
  isLatest,
}: {
  task: WritingTask;
  writing: Writing & { text: string };
  reported: boolean;
  onReport: () => void;
  onRevise: () => void;
  isLatest: boolean;
}) {
  const fb = writing.feedback;
  return (
    <>
      <div className="grid gap-5 md:grid-cols-[1fr_1.1fr]">
        <Card className="p-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-bold">Bài của bạn · bản {writing.version}</span>
            <span className="text-sm text-sub">{writing.word_count} chữ</span>
          </div>
          <p className="text-[16px] leading-relaxed whitespace-pre-line">{writing.text}</p>
        </Card>

        <div className="space-y-3">
          {writing.checks.notes.map((n) => (
            <Notice key={n} tone="warn">
              {n}
            </Notice>
          ))}
          {fb.criteria.map((c) => {
            const point = task.checklist.find((p) => p.id === c.id);
            return (
              <Card key={c.id} className="p-4">
                <div className="mb-1.5 flex items-center gap-2">
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", LEVEL[c.level].cls)}>
                    {LEVEL[c.level].mark} {LEVEL[c.level].text}
                  </span>
                  <span className="font-bold">{point?.name}</span>
                </div>
                <p className="text-[15px]">{c.comment}</p>
                {c.question && <p className="mt-1.5 text-[15px] font-semibold text-violet">{c.question}</p>}
              </Card>
            );
          })}
          {fb.spelling.length > 0 && (
            <Card className="p-4">
              <div className="mb-1.5 font-bold">Chính tả</div>
              <ul className="space-y-1 text-[15px]">
                {fb.spelling.map((s) => (
                  <li key={s.wrong}>
                    <span className="text-bad line-through">{s.wrong}</span> → <span className="font-semibold">{s.right}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-[20px] border border-violet/20 bg-violet-50 px-5 py-4">
        {/* Cheers when every point is met, encourages otherwise; replays for each new version. */}
        <Mascot
          key={writing.id}
          mood={fb.criteria.every((c) => c.level === "dat") ? "vui-mung" : "dong-vien"}
          size={84}
          className="-my-3 -ml-2"
        />
        <div className="text-[15px]">
          <p>
            <span className="font-bold">Điểm làm tốt: </span>
            {fb.strength}
          </p>
          <p className="mt-1">
            <span className="font-bold">Lần sửa tới, bạn thử: </span>
            {fb.next_step}
          </p>
        </div>
      </div>

      {reported && <Notice tone="warn">Cảm ơn bạn! Nhận xét này được giữ lại để người lớn kiểm tra.</Notice>}
      <div className="flex flex-wrap items-center gap-3">
        {!reported && (
          <Button variant="ghost" size="sm" onClick={onReport} className="text-sub">
            <Flag className="h-4 w-4" /> Nhận xét chưa đúng
          </Button>
        )}
        <span className="text-xs text-sub">Nhận xét do AI đưa ra, có thể chưa chính xác, và không phải điểm số.</span>
        <div className="flex-1" />
        {isLatest && (
          <Button onClick={onRevise}>
            <PenLine className="mr-1.5 h-4 w-4" /> Sửa bài theo gợi ý
          </Button>
        )}
      </div>
    </>
  );
}
