"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppHeader } from "@/components/app-header";
import { RichText } from "@/components/chat/rich-text";
import { LevelBar, NextSteps, SkillMap } from "@/components/learn/skill-map";
import { HomeworkStatus } from "@/components/learn/homework-status";
import { SubjectTabs } from "@/components/learn/subject-tabs";
import { WorksheetBuilder } from "@/components/learn/worksheet-builder";
import { Card, Notice } from "@/components/ui/card";
import {
  api,
  type Book,
  errorText,
  type HomeworkIn,
  type ChildLeague,
  type Goal,
  type GoalHistory,
  type Reminders,
  type HomeworkSummary,
  type Interest,
  LEVEL_STYLE,
  type Progress,
  type Report,
  type Subject,
  subjectById,
  type TutorNote,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { useMe } from "@/lib/use-me";
import { LEVEL } from "@/lib/writing";

const pct = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);

// Phụ huynh · Báo cáo của con: the weekly report (strengths, weak skills with the questions that
// show it and the likely root cause, next steps, time), the skill map, and "Giao bài tập".
export default function ChildReportPage() {
  const { id } = useParams<{ id: string }>();
  const { me } = useMe();
  const [days, setDays] = useState(7);
  const [report, setReport] = useState<Report | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [focus, setFocus] = useState<string>("");
  const [subject, setSubject] = useState<Subject>("math");

  useEffect(() => {
    if (!me) return;
    setError(null);
    setFocus("");
    Promise.all([api.childReport(id, days, subject), api.childProgress(id, subject)]).then(
      ([r, p]) => {
        setReport(r);
        setProgress(p);
      },
      (e) => setError(errorText(e)),
    );
  }, [me, id, days, subject]);

  if (!me) return <div className="min-h-dvh" />;
  const child = me.profiles.find((p) => p.id === id);

  return (
    <div className="min-h-dvh">
      <AppHeader me={me} />
      <main className="mx-auto max-w-[1100px] px-6 py-8">
        <Link href="/phu-huynh" className="inline-flex items-center gap-1 text-sm font-semibold text-violet">
          <ArrowLeft className="h-4 w-4" /> Tổng quan
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <h1 className="flex-1 text-[28px] font-extrabold">
            Báo cáo của {child?.display_name ?? report?.profile.display_name ?? "con"}
          </h1>
          <div className="flex rounded-full border border-line bg-white p-1">
            {[7, 30].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={cn("rounded-full px-4 py-1.5 text-sm font-semibold", days === d ? "bg-violet-50 text-violet" : "text-sub")}
              >
                {d} ngày
              </button>
            ))}
          </div>
        </div>
        {error && (
          <Notice tone="bad" className="mt-4">
            {error}
          </Notice>
        )}
        {!report && !error && <div className="mt-6 h-48 animate-pulse rounded-[20px] bg-white" />}

        {report && (
          <>
            <Card className="mt-6 bg-violet-50 p-6">
              <div className="text-xs font-bold tracking-wide text-violet">TÓM TẮT CHO BỐ MẸ</div>
              <p className="mt-2 text-[22px] font-extrabold leading-snug">
                {days === 7 ? "Tuần này" : `${days} ngày qua`}, {child?.display_name ?? report.profile.display_name} luyện tập{" "}
                {duration(report.time_minutes)}
                {report.questions > 0 && (
                  <>
                    , làm {report.questions} câu, đúng ngay lần đầu {pct(report.accuracy)}
                  </>
                )}
                .
              </p>
              <p className="mt-1 text-sm text-sub">
                {report.strengths.length} kỹ năng đã vững · {report.weak.length} kỹ năng cần luyện thêm · hỏi Học cùng{" "}
                {report.ai_turns} lượt
                {report.mistakes && (report.mistakes.fixed > 0 || report.mistakes.open > 0) && (
                  <>
                    {" "}
                    · sổ tay lỗi sai: đã sửa {report.mistakes.fixed}, còn {report.mistakes.open} chủ đề
                  </>
                )}
              </p>
            </Card>

            <Card className="mt-5 overflow-x-auto p-0">
              <div className="px-6 pt-5 text-xs font-bold tracking-wide text-sub">THEO MÔN</div>
              <table className="mt-2 w-full text-sm">
                <thead className="text-left text-xs text-sub">
                  <tr>
                    <th className="px-6 py-2 font-semibold">Môn</th>
                    <th className="px-3 py-2 font-semibold">Thời gian</th>
                    <th className="px-3 py-2 font-semibold">Câu đã làm</th>
                    <th className="px-3 py-2 font-semibold">Đúng ngay lần đầu</th>
                    <th className="px-6 py-2 font-semibold">Kỹ năng đã luyện</th>
                  </tr>
                </thead>
                <tbody>
                  {report.subjects.length === 0 && (
                    <tr className="border-t border-line">
                      <td colSpan={5} className="px-6 py-3 text-sub">
                        Chưa có câu luyện tập nào trong {report.period.days} ngày qua.
                      </td>
                    </tr>
                  )}
                  {report.subjects.map((line) => (
                    <tr key={line.subject} className="border-t border-line">
                      <td className="px-6 py-3 font-bold" style={{ color: subjectById(line.subject, child).color }}>
                        {subjectById(line.subject, child).name}
                      </td>
                      <td className="px-3 py-3">{duration(line.time_minutes)}</td>
                      <td className="px-3 py-3">
                        {line.questions} <span className="text-sub">({line.answers} lần trả lời)</span>
                      </td>
                      <td className="px-3 py-3 font-semibold">{pct(line.accuracy)}</td>
                      <td className="px-6 py-3 text-sub">
                        {line.subject === subject && report.skills_practiced.length
                          ? report.skills_practiced
                              .slice(0, 3)
                              .map((s) => s.name)
                              .join(", ") +
                            (report.skills_practiced.length > 3 ? ` +${report.skills_practiced.length - 3}` : "")
                          : `${line.skills} kỹ năng`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-extrabold">Chi tiết theo môn</h2>
              <SubjectTabs value={subject} onChange={setSubject} learner={child} />
            </div>

            {!report.ready && (
              <Notice tone="info" className="mt-5">
                Chưa đủ dữ liệu để nhận xét môn {subjectById(subject, child).name}: cần ít nhất 5 câu trong{" "}
                {report.period.days} ngày. Giao một bài tập ngắn để
                Học cùng hiểu con hơn nhé.
              </Notice>
            )}

            {report.ready && (
              <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_1.4fr]">
                <Card className="p-6">
                  <h2 className="font-extrabold">Con đã làm được</h2>
                  {report.strengths.length === 0 && <p className="mt-2 text-sm text-sub">Chưa có kỹ năng nào vững hẳn.</p>}
                  <ul className="mt-3 space-y-2">
                    {report.strengths.map((s) => (
                      <li key={s.skill} className="flex items-center gap-2 text-sm">
                        <span className="h-2.5 w-2.5 rounded-full bg-ok" />
                        <span className="flex-1">{s.name}</span>
                        <span className="text-sub">
                          {s.questions} câu · {pct(s.accuracy)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <h2 className="mt-6 font-extrabold">Bố mẹ có thể giúp</h2>
                  <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
                    {report.weak.slice(0, 2).map((w) => (
                      <li key={w.skill}>
                        Hỏi con giải thích lại một câu «{w.name}» bằng lời của con
                        {w.root_cause && <> (nên ôn lại «{w.root_cause.name}» trước)</>}.
                      </li>
                    ))}
                    <li>Khen con vì đã luyện đều, không chỉ vì điểm đúng.</li>
                    <li>Giao một bài ngắn 5–10 câu thay vì một bài dài.</li>
                  </ul>
                  <h2 className="mt-6 font-extrabold">Nên luyện tiếp</h2>
                  <div className="mt-3">
                    <NextSteps steps={report.next_steps} onPick={setFocus} stacked />
                  </div>
                </Card>

                <Card className="p-6">
                  <h2 className="font-extrabold">Cần luyện thêm</h2>
                  {report.weak.length === 0 && <p className="mt-2 text-sm text-sub">Không có kỹ năng nào đáng lo trong kỳ này.</p>}
                  <div className="mt-3 space-y-5">
                    {report.weak.map((w) => (
                      <div key={w.skill} className="border-l-4 pl-4" style={{ borderColor: LEVEL_STYLE.weak.color }}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold">{w.name}</span>
                          <span className="text-xs text-sub">
                            {w.questions} câu · đúng {pct(w.accuracy)}
                          </span>
                          <button onClick={() => setFocus(w.skill)} className="ml-auto text-xs font-bold text-violet">
                            Giao bài luyện →
                          </button>
                        </div>
                        {w.root_cause && (
                          <p className="mt-1 text-sm text-warn">
                            Có thể do chưa vững kỹ năng nền: <b>{w.root_cause.name}</b>.
                          </p>
                        )}
                        {w.examples.map((ex, i) => (
                          <details key={i} className="mt-2 rounded-xl bg-bg px-3 py-2 text-sm">
                            <summary className="cursor-pointer font-semibold">Ví dụ câu con làm sai</summary>
                            <div className="mt-2">
                              <RichText text={ex.prompt} />
                            </div>
                            <div className="mt-1">
                              Con trả lời: <span className="font-mono font-semibold text-bad">{ex.answer}</span>
                            </div>
                            {ex.solution && (
                              <div className="mt-1 flex items-baseline gap-1">
                                Đáp án: <RichText text={`$${ex.solution}$`} />
                              </div>
                            )}
                            <div className="mt-1 text-xs text-sub">{ex.feedback}</div>
                          </details>
                        ))}
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            )}

            {subject === "literature" && report.writings && report.writings.length > 0 && (
              <Card className="mt-6 p-6">
                <h2 className="mb-1 font-extrabold">Luyện viết</h2>
                <p className="mb-4 text-sm text-sub">
                  Bài viết của {child?.display_name ?? "con"} và nhận xét của Học cùng theo 4 điểm. Bài viết là của con
                  nên không hiện ở đây; nhận xét do AI đưa ra, không phải điểm số.
                </p>
                <div className="space-y-2">
                  {report.writings.map((w) => (
                    <div key={`${w.task_id}-${w.version}`} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold">{w.title}</span>
                      <span className="text-sub">
                        · bản {w.version} · {w.words} chữ ·
                      </span>
                      {w.levels.map((l) => (
                        <span key={l.name} className={cn("rounded-full px-2 py-0.5 text-xs font-bold", LEVEL[l.level].cls)}>
                          {LEVEL[l.level].mark} {l.name}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <AssignHomework
              profileId={id}
              subject={subject}
              name={child?.display_name ?? "con"}
              skills={progress?.skills.map((s) => ({ code: s.code, name: s.name, grade: s.grade })) ?? []}
              focus={focus}
              setFocus={setFocus}
              counts={report.homework}
            />

            <ChildInterests profileId={id} name={child?.display_name ?? "con"} />

            <ChildGoalCard profileId={id} name={child?.display_name ?? "con"} />

            <ChildRemindersCard profileId={id} name={child?.display_name ?? "con"} />

            <ChildLeagueCard profileId={id} name={child?.display_name ?? "con"} />

            <TutorNotes profileId={id} name={child?.display_name ?? "con"} />

            {progress && (
              <Card className="mt-6 p-6">
                <h2 className="mb-4 font-extrabold">Bản đồ kỹ năng {subjectById(subject, child).name}</h2>
                <LevelBar levels={progress.levels} />
                <div className="mt-6">
                  <SkillMap progress={progress} onPick={setFocus} pickLabel="Giao bài về kỹ năng này" />
                </div>
              </Card>
            )}
            <p className="mt-6 text-center text-xs text-sub">
              Báo cáo dựa trên các câu con tự luyện tập trên Học cùng; đây không phải đánh giá của nhà trường.
            </p>
          </>
        )}
      </main>
    </div>
  );
}

function duration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} phút`;
  return m ? `${h} giờ ${m} phút` : `${h} giờ`;
}

function AssignHomework({
  profileId,
  subject,
  name,
  skills,
  focus,
  counts,
}: {
  profileId: string;
  subject: Subject;
  name: string;
  skills: { code: string; name: string; grade: number }[];
  focus: string;
  setFocus: (s: string) => void;
  counts: Report["homework"];
}) {
  const [busy, setBusy] = useState(false);
  const [book, setBook] = useState<Book | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [given, setGiven] = useState<HomeworkSummary[]>([]);
  const [challenge, setChallenge] = useState("");

  useEffect(() => {
    api.childHomework(profileId).then((l) => setGiven(l.filter((h) => h.created_by === "parent")), () => {});
  }, [profileId]);

  async function remove(hw: HomeworkSummary) {
    if (!window.confirm(`Xoá phiếu «${hw.title}»? ${name} sẽ không thấy bài này nữa.`)) return;
    try {
      await api.deleteChildHomework(profileId, hw.id);
      setGiven((g) => g.filter((h) => h.id !== hw.id));
    } catch (err) {
      setMsg({ tone: "bad", text: errorText(err) });
    }
  }

  useEffect(() => {
    if (focus) document.getElementById("giao-bai")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focus]);

  useEffect(() => {
    setBook(null);
    api.parentBook(profileId, subject).then(setBook, () => setBook(null));
  }, [profileId, subject]);

  const grade = book?.grade ?? Math.max(0, ...skills.map((s) => s.grade));
  const topics = useMemo(() => skills.filter((s) => s.grade <= grade), [skills, grade]);

  async function create(body: HomeworkIn) {
    setBusy(true);
    setMsg(null);
    try {
      const hw = await api.assignHomework(profileId, { ...body, challenge: challenge.trim() || null });
      setGiven((g) => [hw, ...g]);
      setChallenge("");
      setMsg({
        tone: "ok",
        text: `Đã giao «${hw.title}» (${hw.total} câu). ${name} sẽ thấy bài trong mục Bài tập.${
          hw.challenge ? " Khi con làm xong, bạn sẽ thấy thông báo ở trang phụ huynh." : ""
        }`,
      });
    } catch (err) {
      setMsg({ tone: "bad", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card id="giao-bai" className="mt-6 p-6">
      <div className="flex flex-wrap items-baseline gap-3">
        <h2 className="flex-1 font-extrabold">
          Giao phiếu bài tập {subjectById(subject).name} cho {name}
        </h2>
        <span className="text-sm text-sub">
          Đang làm {counts.open} · quá hạn {counts.overdue} · đã xong {counts.done}
        </span>
      </div>
      <p className="mb-4 mt-1 text-sm text-sub">
        Chọn một chương, một vài bài, hoặc để Học cùng tự chọn theo tiến độ của con. Câu hỏi không lặp lại câu con đã
        làm; đáp án chỉ hiện khi con làm đúng.
      </p>
      <label className="mb-4 block rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
        <span className="text-sm font-bold text-amber-900">🏆 Thử thách của bố mẹ (không bắt buộc)</span>
        <span className="mt-0.5 block text-xs text-amber-900/80">
          Phần thưởng khi con làm xong phiếu này, ví dụ «Cuối tuần đi công viên». Con thấy trên phiếu; xong là con được
          thêm 3 ⭐ và bạn nhận thông báo.
        </span>
        <input
          value={challenge}
          onChange={(e) => setChallenge(e.target.value.slice(0, 120))}
          placeholder="Phần thưởng cho con…"
          className="mt-2 h-10 w-full rounded-xl border border-amber-200 bg-white px-3 text-sm"
        />
      </label>
      <WorksheetBuilder
        subject={subject}
        book={book}
        skills={topics}
        preset={focus || undefined}
        withDue
        busy={busy}
        submitLabel="Giao bài"
        onCreate={(body) => void create(body)}
      />
      {msg && (
        <Notice tone={msg.tone} className="mt-4">
          {msg.text}
        </Notice>
      )}
      {given.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 text-xs font-bold tracking-wide text-sub uppercase">Phiếu phụ huynh đã giao</div>
          <ul className="max-h-[280px] divide-y divide-line overflow-y-auto">
            {given.map((h) => (
              <li key={h.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {h.title}
                  {h.challenge && (
                    <span className="ml-2 text-xs font-bold text-amber-700">
                      🏆 {h.challenge}
                      {h.challenge_done ? " · con đã hoàn thành!" : ""}
                    </span>
                  )}
                </span>
                <HomeworkStatus status={h.status} />
                <span className="text-xs text-sub">
                  {h.done}/{h.total} · {new Date(h.created_at).toLocaleDateString("vi-VN")}
                </span>
                <button onClick={() => void remove(h)} className="text-xs font-semibold text-sub hover:text-bad">
                  Xoá
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

/** Giải đấu tuần: off until a parent turns it on; the child then shows only as a made-up nickname. */
function ChildGoalCard({ profileId, name }: { profileId: string; name: string }) {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [history, setHistory] = useState<GoalHistory[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState(100);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.childGoal(profileId).then((r) => {
      setGoal(r.goal);
      setHistory(r.history);
      setLoaded(true);
    }, () => {});
  }, [profileId]);
  if (!loaded) return null;
  async function run(fn: () => Promise<{ goal: Goal | null; history: GoalHistory[] }>) {
    setBusy(true);
    setError(null);
    try {
      const r = await fn();
      setGoal(r.goal);
      setHistory(r.history);
      setEditing(false);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="mt-6 p-6">
      <h2 className="font-extrabold">🎯 Mục tiêu và phần thưởng</h2>
      <p className="mt-1 text-sm text-sub">
        Đặt một phần thưởng thật cho {name} khi đủ số sao, ví dụ «Đủ 150 ⭐ → cả nhà đi công viên». Sao được tính từ lúc
        đặt mục tiêu; khi đủ, bố mẹ nhận thông báo ở trang phụ huynh.
      </p>
      {error && (
        <div className="mt-3">
          <Notice tone="bad">{error}</Notice>
        </div>
      )}
      {goal && !editing && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 font-bold">{goal.title}</div>
            <div className="text-sm font-extrabold text-amber-700">
              {goal.have}/{goal.target} ⭐
            </div>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-amber-50">
            <div className="h-full rounded-full bg-amber-400" style={{ width: `${(100 * goal.have) / goal.target}%` }} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {goal.done_at ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(() => api.childGoalGiven(profileId))}
                className="rounded-full bg-violet px-4 py-2 text-sm font-bold text-white"
              >
                🎁 Đã trao thưởng
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="rounded-full px-3 py-2 text-sm font-semibold text-violet hover:bg-violet-50"
              >
                Đổi mục tiêu
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(() => api.deleteChildGoal(profileId))}
              className="rounded-full px-3 py-2 text-sm font-semibold text-sub hover:bg-slate-50"
            >
              Bỏ mục tiêu
            </button>
          </div>
        </div>
      )}
      {(!goal || editing) && (
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => api.setChildGoal(profileId, title, target));
          }}
        >
          <label className="min-w-[220px] flex-1 text-sm font-semibold">
            Phần thưởng
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              required
              minLength={2}
              placeholder="Đi công viên cuối tuần"
              className="mt-1 w-full rounded-xl px-3 py-2 ring-1 ring-line"
            />
          </label>
          <label className="w-32 text-sm font-semibold">
            Số sao
            <input
              type="number"
              min={10}
              max={1000}
              step={10}
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
              className="mt-1 w-full rounded-xl px-3 py-2 ring-1 ring-line"
            />
          </label>
          <button type="submit" disabled={busy} className="rounded-full bg-violet px-4 py-2 text-sm font-bold text-white">
            Đặt mục tiêu
          </button>
        </form>
      )}
      {history.length > 0 && (
        <p className="mt-4 text-xs text-sub">
          Đã đạt: {history.map((h) => `${h.title} (${h.target} ⭐)`).join(" · ")}
        </p>
      )}
    </Card>
  );
}

function ChildRemindersCard({ profileId, name }: { profileId: string; name: string }) {
  const [r, setR] = useState<Reminders | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api.childReminders(profileId).then(setR, () => {});
  }, [profileId]);
  if (!r) return null;
  async function save(on: boolean, time: string) {
    setBusy(true);
    try {
      setR(await api.setChildReminders(profileId, on, time));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="mt-6 p-6">
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-[260px] flex-1">
          <h2 className="font-extrabold">🔔 Nhắc học trên iPad</h2>
          <p className="mt-1 text-sm text-sub">
            Ứng dụng Học cùng trên iPad nhắc {name} ôn bài mỗi ngày một lần, chỉ trong khung 16:00–20:30 và không nhắc
            nếu hôm đó con đã học. Lần đầu iPad sẽ hỏi quyền gửi thông báo.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {r.on && (
            <select
              value={r.time}
              disabled={busy}
              onChange={(e) => void save(true, e.target.value)}
              className="rounded-xl px-3 py-2 text-sm ring-1 ring-line"
              aria-label="Giờ nhắc"
            >
              {["16:00", "16:30", "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void save(!r.on, r.time)}
            className={
              r.on
                ? "rounded-full bg-white px-4 py-2 text-sm font-bold ring-1 ring-line hover:bg-bad-bg"
                : "rounded-full bg-violet px-4 py-2 text-sm font-bold text-white"
            }
          >
            {r.on ? "Tắt nhắc nhở" : "Bật nhắc nhở"}
          </button>
        </div>
      </div>
    </Card>
  );
}

function ChildLeagueCard({ profileId, name }: { profileId: string; name: string }) {
  const [league, setLeague] = useState<ChildLeague | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api.childLeague(profileId).then(setLeague, () => {});
  }, [profileId]);
  if (!league) return null;
  async function set(on: boolean, newNick = false) {
    setBusy(true);
    try {
      setLeague(await api.setChildLeague(profileId, on, newNick));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="mt-6 p-6">
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-[260px] flex-1">
          <h2 className="font-extrabold">🏆 Giải đấu tuần</h2>
          <p className="mt-1 text-sm text-sub">
            {name} thi điểm luyện tập hằng tuần với các bạn cùng lớp. Các bạn khác chỉ thấy một biệt danh tự đặt (ví dụ
            «Cáo Xanh 27»), không thấy tên thật, trường hay ảnh, và không nhắn tin được cho nhau. Chỉ tính câu đúng
            ngay lần đầu, có giới hạn điểm mỗi ngày. Bạn tắt được bất cứ lúc nào.
          </p>
          {league.on && (
            <p className="mt-2 text-sm">
              Biệt danh: <b>{league.emoji} {league.name}</b> · hạng {league.tier.emoji} {league.tier.name} · tuần này{" "}
              <b>{league.points ?? 0} điểm</b>
              {league.last && ` · tuần trước hạng ${league.last.rank}/${league.last.size}`}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {league.on && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void set(true, true)}
              className="rounded-full px-3 py-2 text-sm font-semibold text-violet hover:bg-violet-50"
            >
              Đổi biệt danh
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void set(!league.on)}
            className={
              league.on
                ? "rounded-full bg-white px-4 py-2 text-sm font-bold ring-1 ring-line hover:bg-bad-bg"
                : "bg-brand rounded-full px-4 py-2 text-sm font-bold text-white"
            }
          >
            {league.on ? "Tắt giải đấu" : "Cho con tham gia"}
          </button>
        </div>
      </div>
    </Card>
  );
}

/** What the child likes: the tutor sets examples and word problems in that world. */
function ChildInterests({ profileId, name }: { profileId: string; name: string }) {
  const [all, setAll] = useState<Interest[]>([]);
  const [mine, setMine] = useState<string[]>([]);
  const [max, setMax] = useState(5);
  useEffect(() => {
    api.childInterests(profileId).then(
      (r) => {
        setAll(r.all);
        setMine(r.mine.map((i) => i.id));
        setMax(r.max);
      },
      () => {},
    );
  }, [profileId]);
  if (!all.length) return null;
  async function toggle(i: string) {
    const next = mine.includes(i) ? mine.filter((x) => x !== i) : mine.length < max ? [...mine, i] : mine;
    setMine(next);
    const r = await api.setChildInterests(profileId, next);
    setMine(r.mine.map((x) => x.id));
  }
  return (
    <Card className="mt-6 p-6">
      <h2 className="font-extrabold">Sở thích của {name}</h2>
      <p className="mt-1 text-sm text-sub">
        Học cùng dùng sở thích của con để đặt ví dụ và bài toán gần gũi hơn (chọn tối đa {max}).
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {all.map((i) => {
          const on = mine.includes(i.id);
          return (
            <button
              key={i.id}
              type="button"
              aria-pressed={on}
              onClick={() => void toggle(i.id)}
              className={
                on
                  ? "rounded-full bg-violet px-3 py-1.5 text-sm font-bold text-white"
                  : "rounded-full bg-white px-3 py-1.5 text-sm font-bold ring-1 ring-line hover:bg-violet-50"
              }
            >
              {i.emoji} {i.name}
            </button>
          );
        })}
      </div>
    </Card>
  );
}

const NOTE_KIND: Record<string, string> = {
  mistake: "Hay nhầm",
  what_works: "Cách giải thích hợp",
  interest: "Sở thích",
  goal: "Mục tiêu",
};

/** What the tutor noted to know the child in later sessions; the parent can delete any of it. */
function TutorNotes({ profileId, name }: { profileId: string; name: string }) {
  const [notes, setNotes] = useState<TutorNote[] | null>(null);
  useEffect(() => {
    api.childNotes(profileId).then(setNotes, () => setNotes([]));
  }, [profileId]);
  if (!notes) return null;
  return (
    <Card className="mt-6 p-6">
      <h2 className="font-extrabold">Học cùng ghi nhớ về {name}</h2>
      <p className="mt-1 text-sm text-sub">
        Những điều Học cùng tự ghi lại trong lúc luyện học để lần sau giúp {name} đúng chỗ hơn. Không có thông tin cá
        nhân. Phụ huynh xoá được bất kỳ ghi chú nào.
      </p>
      {notes.length === 0 ? (
        <p className="mt-4 text-sm text-sub">Chưa có ghi chú nào.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {notes.map((n, i) => (
            <li key={`${n.at}-${i}`} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="w-36 shrink-0 text-xs font-bold text-violet">{NOTE_KIND[n.kind] ?? n.kind}</span>
              <span className="flex-1">{n.text}</span>
              <span className="text-xs text-sub">{new Date(n.at).toLocaleDateString("vi-VN")}</span>
              <button
                onClick={() => api.deleteChildNote(profileId, i).then(setNotes, () => {})}
                className="text-xs font-semibold text-sub hover:text-bad"
              >
                Xoá
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
