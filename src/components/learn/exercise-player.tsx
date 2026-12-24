"use client";

import { Flag, MessageCircleQuestion, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { RichText } from "@/components/chat/rich-text";
import { applyKey, type KeyPress, MathKeyboard, padFor } from "@/components/learn/math-keyboard";
import { Mascot } from "@/components/mascot";
import { celebrate } from "@/lib/celebrate";
import { Figure } from "@/components/visuals/geometry";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { type AttemptResult, api, errorText, type Item, type Mastery, type Passage, REASON_TEXT, type Solution } from "@/lib/api";
import { cn } from "@/lib/cn";

const MAX_TRIES = 3;

const KIND_LABEL: Record<Item["kind"], string> = {
  number: "Tính",
  expression: "Biến đổi biểu thức",
  set: "Giải phương trình",
  pair: "Giải hệ",
  inequality: "Bất phương trình",
  choice: "Chọn đáp án",
  quantity: "Tính đại lượng",
  text: "Điền từ",
  time: "Xem đồng hồ",
};

const ORIGIN_TEXT: Record<Passage["origin"], string> = {
  bien_soan: "Học cùng biên soạn",
  dan_gian: "Dân gian",
  van_ban_goc: "Trích văn bản",
};

/** Ngữ văn: the text the question is about, above the question. Poems keep their line breaks. */
export function PassageCard({ passage }: { passage: Passage }) {
  return (
    <div className="mb-6 rounded-2xl border border-line bg-bg px-5 py-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-2 text-sm">
        <span className="font-bold">{passage.title}</span>
        {passage.author && <span className="text-sub">· {passage.author}</span>}
        <span className="text-xs text-sub">({ORIGIN_TEXT[passage.origin]})</span>
      </div>
      <div
        className={cn(
          "max-h-[45vh] overflow-y-auto text-[17px] leading-relaxed whitespace-pre-line",
          passage.form === "poem" && "italic",
        )}
      >
        {passage.text}
      </div>
    </div>
  );
}

type Graded = Extract<AttemptResult, { status: "graded" }>;
type Shown = { correct: boolean; feedback: string; errorStep: number | null; answer: string; steps: string[] };

/**
 * One question, following Penpot "Làm bài · Biểu thức toán" and "Kết quả · Sai ở bước nào":
 * the answer view (prompt, working steps, answer, maths keyboard) and, after "Nộp", the result
 * view (the learner's working with the first wrong step marked, the answer when it may be shown,
 * and how the skill was recorded). Practice shows the answer after 3 wrong tries; homework only
 * once it is solved.
 */
export function ExercisePlayer({
  item,
  homeworkId,
  position,
  onAnswered,
  onNext,
  nextLabel = "Câu tiếp theo →",
}: {
  item: Item;
  homeworkId?: string;
  position?: { index: number; total: number };
  onAnswered?: (r: Graded) => void;
  onNext?: () => void;
  nextLabel?: string;
}) {
  const router = useRouter();
  const initial = item.state;
  const [answer, setAnswer] = useState("");
  const [steps, setSteps] = useState<string[]>([]);
  const [shown, setShown] = useState<Shown | null>(
    initial?.tries && initial.last_feedback
      ? {
          correct: initial.solved,
          feedback: initial.last_feedback,
          errorStep: null,
          answer: initial.last_answer ?? "",
          steps: [],
        }
      : null,
  );
  const [view, setView] = useState<"answer" | "result">(initial?.done ? "result" : "answer");
  const [mastery, setMastery] = useState<Mastery | null>(null);
  const [tries, setTries] = useState(initial?.tries ?? 0);
  const [done, setDone] = useState(initial?.done ?? false);
  const [solution, setSolution] = useState<Solution | null>(item.solution ?? null);
  const [notice, setNotice] = useState<{ tone: "warn" | "bad"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState(false);
  const started = useRef(Date.now());
  const fields = useRef<(HTMLInputElement | null)[]>([]);
  const focused = useRef(0); // 0 = answer, 1.. = steps

  useEffect(() => {
    started.current = Date.now();
    if (view === "answer") fields.current[0]?.focus();
  }, [item.id, view]);

  const isChoice = item.kind === "choice";
  const isText = item.kind === "text";
  // Ngữ văn options are words or sentences: one per row, full width.
  const longChoices =
    isChoice && (item.subject === "literature" || (item.choices ?? []).some((c) => c.length > 14));
  const values = [answer, ...steps];
  const setValue = (i: number, v: string) =>
    i === 0 ? setAnswer(v) : setSteps((s) => s.map((x, j) => (j === i - 1 ? v : x)));

  function onKey(k: KeyPress) {
    const i = focused.current;
    const el = fields.current[i];
    const v = values[i] ?? "";
    const next = applyKey(v, el?.selectionStart ?? v.length, el?.selectionEnd ?? v.length, k);
    setValue(i, next.value);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(next.caret, next.caret);
    });
  }

  async function submit(value = answer) {
    if (!value.trim() || busy || done) return;
    setBusy(true);
    setNotice(null);
    const elapsed = Date.now() - started.current;
    started.current = Date.now();
    const sentSteps = steps.map((s) => s.trim()).filter(Boolean);
    try {
      const r = await api.answer(item.id, {
        answer: value.trim(),
        steps: sentSteps,
        homework_id: homeworkId ?? null,
        time_ms: Math.min(elapsed, 3_600_000),
      });
      if (r.status === "invalid") {
        setNotice({ tone: "warn", text: r.feedback });
        return;
      }
      const display = isChoice ? (item.choices?.[Number(value)] ?? value) : value.trim();
      setShown({ correct: r.correct, feedback: r.feedback, errorStep: r.error_step, answer: display, steps: sentSteps });
      setMastery(r.mastery);
      setTries(r.tries);
      setDone(r.done);
      if (r.solution) setSolution(r.solution);
      setView("result");
      celebrate(r.reward);
      if (r.challenge_done)
        setNotice({
          tone: "warn",
          text: `🏆 Bạn đã hoàn thành thử thách của bố mẹ! Phần thưởng: ${r.challenge_done.challenge}. Bố mẹ đã nhận được thông báo.`,
        });
      else if (r.reward?.goal_done)
        setNotice({
          tone: "warn",
          text: `🎉 Bạn đã đủ ${r.reward.goal_done.target} ⭐ cho mục tiêu “${r.reward.goal_done.title}”! Bố mẹ đã nhận được thông báo.`,
        });
      else if (r.mistake?.fixed)
        setNotice({ tone: "warn", text: `📒 Đã sửa xong lỗi sai “${r.mistake.name ?? ""}” trong sổ tay! +⭐` });
      else if (r.mistake && r.correct)
        setNotice({
          tone: "warn",
          text: `📒 Sổ tay lỗi sai: đúng ${r.mistake.streak}/${r.mistake.need} lần liên tiếp, thêm một lần nữa là xoá được lỗi này!`,
        });
      onAnswered?.(r);
    } catch (e) {
      setNotice({ tone: "bad", text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  async function ask() {
    setBusy(true);
    try {
      const conv = await api.askTutor(item.id);
      router.push(`/hoc?c=${conv.id}`);
    } catch (e) {
      setNotice({ tone: "bad", text: errorText(e) });
      setBusy(false);
    }
  }

  async function report() {
    try {
      await api.reportItem(item.id);
      setReported(true);
      setDone(true);
    } catch (e) {
      setNotice({ tone: "bad", text: errorText(e) });
    }
  }

  const chips = (
    <div className="mb-5 flex flex-wrap items-center gap-2 text-xs font-bold">
      <span className="rounded-full bg-violet-50 px-3 py-1.5 text-violet">
        {position ? `Câu ${position.index + 1} · ` : ""}
        {KIND_LABEL[item.kind]}
      </span>
      <span className="rounded-full bg-bg px-3 py-1.5 text-ink">Kỹ năng: {item.skill_name}</span>
      {item.reason && <span className="rounded-full bg-bg px-3 py-1.5 text-sub">{REASON_TEXT[item.reason]}</span>}
      {tries > 0 && !done && <span className="text-sub">Lần thử {tries + 1}/{MAX_TRIES}</span>}
    </div>
  );

  const actions = (
    <>
      <Button variant="secondary" onClick={ask} disabled={busy}>
        <MessageCircleQuestion className="h-4 w-4" /> Hỏi Học cùng
      </Button>
      {!reported && (
        <Button variant="ghost" size="sm" onClick={report} className="text-sub">
          <Flag className="h-4 w-4" /> Câu này sai đề
        </Button>
      )}
    </>
  );

  if (view === "result" && shown) {
    return (
      <ResultView
        item={item}
        shown={shown}
        solution={solution}
        done={done}
        tries={tries}
        homework={!!homeworkId}
        mastery={mastery}
        reported={reported}
        notice={notice}
        actions={actions}
        onRetry={
          !done && !shown.correct
            ? () => {
                setView("answer");
                setNotice(null);
              }
            : undefined
        }
        onNext={onNext}
        nextLabel={nextLabel}
      />
    );
  }

  return (
    <div className="space-y-5">
      <Card className="p-6 sm:p-8">
        {chips}
        {item.passage && <PassageCard passage={item.passage} />}
        <div className="text-[22px] leading-relaxed font-bold">
          <RichText text={item.prompt} />
        </div>
        {item.figure && <Figure spec={item.figure} className="mx-auto mt-4 max-w-[520px]" />}
        {item.answer_format && !isChoice && <p className="mt-4 text-sm text-sub">Gợi ý định dạng: {item.answer_format}</p>}

        {isChoice ? (
          <div className={cn("mt-6 gap-3", longChoices ? "grid" : "flex flex-wrap")}>
            {(item.choices ?? []).map((c, i) =>
              longChoices ? (
                <button
                  key={c}
                  disabled={busy || done}
                  onClick={() => void submit(String(i))}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-line bg-white px-5 py-3 text-left text-[17px] font-semibold hover:border-violet disabled:opacity-60"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-bg text-sm font-bold text-violet">
                    {"ABCDEF"[i]}
                  </span>
                  {c}
                </button>
              ) : (
                <button
                  key={c}
                  disabled={busy || done}
                  onClick={() => void submit(String(i))}
                  className="h-14 min-w-20 rounded-2xl border-2 border-line bg-white px-5 text-xl font-bold hover:border-violet disabled:opacity-60"
                >
                  {c}
                </button>
              ),
            )}
          </div>
        ) : (
          <form
            className="mt-6 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <div className="text-sm font-bold">Bài làm của bạn</div>
            {item.steps &&
              steps.map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-bg text-xs font-bold text-sub">
                    {i + 1}
                  </span>
                  <input
                    ref={(el) => {
                      fields.current[i + 1] = el;
                    }}
                    value={s}
                    onFocus={() => (focused.current = i + 1)}
                    onChange={(e) => setValue(i + 1, e.target.value)}
                    placeholder={
                      item.kind === "quantity" ? "Một bước, ví dụ: v = s : t = 120 : 4" : "Một bước biến đổi, ví dụ: 2x = 6"
                    }
                    className="h-12 flex-1 rounded-xl border border-line bg-white px-4 text-[17px] focus:border-violet focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setSteps((x) => x.filter((_, j) => j !== i))}
                    className="grid h-9 w-9 place-items-center rounded-full text-sub hover:bg-bg"
                    aria-label={`Bỏ bước ${i + 1}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            {item.steps && steps.length < 20 && (
              <button
                type="button"
                onClick={() => setSteps((x) => [...x, ""])}
                className="inline-flex items-center gap-1 text-sm font-semibold text-violet"
              >
                <Plus className="h-4 w-4" /> Thêm một bước biến đổi
              </button>
            )}
            <input
              ref={(el) => {
                fields.current[0] = el;
              }}
              value={answer}
              onFocus={() => (focused.current = 0)}
              onChange={(e) => setAnswer(e.target.value)}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={isText ? 120 : 500}
              placeholder={
                item.kind === "quantity"
                  ? `Đáp số kèm đơn vị, ví dụ 30 ${item.units?.[0] ?? ""}`
                  : isText
                    ? item.subject === "english"
                      ? "Gõ từ tiếng Anh…"
                      : "Gõ từ hoặc cụm từ, có dấu…"
                    : "Đáp án…"
              }
              aria-label="Đáp án"
              className="h-[72px] w-full rounded-2xl border-2 border-violet bg-white px-6 text-[26px] font-bold focus:ring-4 focus:ring-violet/15 focus:outline-none"
            />
          </form>
        )}
        {notice && (
          <Notice tone={notice.tone} className="mt-4">
            {notice.text}
          </Notice>
        )}
      </Card>

      {!isChoice && !isText && (
        <MathKeyboard onKey={onKey} disabled={busy} units={item.units} extra={item.keys} {...padFor(item.skill, item.kind)} />
      )}

      <div className="flex flex-wrap items-center gap-3">
        {actions}
        <div className="flex-1" />
        {onNext && (
          <Button variant="secondary" onClick={onNext}>
            Bỏ qua
          </Button>
        )}
        {!isChoice && (
          <Button onClick={() => void submit()} disabled={busy || !answer.trim()}>
            {busy ? "Đang chấm…" : "Nộp câu trả lời"}
          </Button>
        )}
      </div>
      {homeworkId && (
        <p className="text-sm text-sub">Ở chế độ bài tập, Học cùng gợi ý từng bước chứ không đưa sẵn đáp án.</p>
      )}
    </div>
  );
}

function daysUntil(iso: string | null) {
  if (!iso) return null;
  return Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

function ResultView({
  item,
  shown,
  solution,
  done,
  tries,
  homework,
  mastery,
  reported,
  notice,
  actions,
  onRetry,
  onNext,
  nextLabel,
}: {
  item: Item;
  shown: Shown;
  solution: Solution | null;
  done: boolean;
  tries: number;
  homework: boolean;
  mastery: Mastery | null;
  reported: boolean;
  notice: { tone: "warn" | "bad"; text: string } | null;
  actions: React.ReactNode;
  onRetry?: () => void;
  onNext?: () => void;
  nextLabel: string;
}) {
  const wrongAt = shown.correct ? null : shown.errorStep;
  const headline = shown.correct
    ? "Chính xác!"
    : wrongAt
      ? `Gần đúng rồi! Sai ở bước ${wrongAt}`
      : done
        ? "Chưa đúng, và đã hết lượt thử"
        : "Chưa đúng rồi";
  const due = daysUntil(mastery?.due_at ?? null);
  // Ngữ văn and Tiếng Anh keys are words, checked against the answer list (not maths, not SymPy).
  const words = item.subject === "literature" || item.subject === "english";
  const checked = words ? "Đã đối chiếu đáp án" : "Đã kiểm tra bằng SymPy";
  // The grader starts with "Chính xác!" / "Chưa đúng rồi."; the headline already says that.
  const detail = shown.feedback.replace(/^(Chính xác!|Chưa đúng rồi\.)\s*/, "");

  return (
    <div className="space-y-5">
      <div
        className={cn(
          "flex flex-wrap items-center gap-4 rounded-[20px] border px-6 py-5",
          shown.correct ? "border-ok/30 bg-ok-bg" : "border-bad/20 bg-bad-bg/60",
        )}
      >
        <Mascot mood={shown.correct ? "vui-mung" : "dong-vien"} size={84} className="-my-3 -ml-2" />
        <div className="min-w-0 flex-1">
          <div className={cn("text-lg font-extrabold", shown.correct ? "text-ok" : "text-bad")}>{headline}</div>
          {detail && <div className="text-sm text-ink">{detail}</div>}
        </div>
        <span className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-ok">{checked} ✓</span>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 font-bold">Bài làm của bạn</div>
          <Row n={1} label="Đề bài">
            <RichText text={item.prompt} />
            {item.figure && <Figure spec={item.figure} className="mt-2 max-w-[360px]" />}
          </Row>
          {shown.steps.map((s, i) => {
            const n = i + 1;
            const state = wrongAt === n ? "bad" : wrongAt && n > wrongAt ? "after" : "plain";
            return (
              <Row
                key={i}
                n={n + 1}
                tone={state === "bad" ? "bad" : undefined}
                label={state === "bad" ? "Bước này không tương đương với bước trước" : state === "after" ? `Kéo theo từ bước ${wrongAt}` : undefined}
              >
                <span className="font-mono">{s}</span>
              </Row>
            );
          })}
          <Row n={shown.steps.length + 2} tone={shown.correct ? "ok" : "bad"} label={shown.correct ? "Kết quả" : "Kết quả (chưa đúng)"}>
            <span className={words ? "font-semibold" : "font-mono"}>{shown.answer}</span>
          </Row>
        </Card>

        <Card className="p-5">
          <div className="mb-3 font-bold">Đáp án đúng</div>
          {solution?.tex ? (
            <>
              <Row n={1} tone="ok" label={checked}>
                {words ? <span className="font-semibold">{solution.tex}</span> : <RichText text={`$${solution.tex}$`} />}
              </Row>
              {solution.explain && (
                <p className="mt-3 rounded-xl bg-bg px-4 py-3 text-[15px] leading-relaxed">
                  <span className="font-bold">Vì sao: </span>
                  {solution.explain}
                </p>
              )}
            </>
          ) : (
            <p className="rounded-xl bg-bg px-4 py-4 text-sm text-sub">
              {homework
                ? "Đáp án hiện khi bạn làm đúng. Bấm «Hỏi Học cùng» để được gợi ý từng bước."
                : `Đáp án hiện sau ${MAX_TRIES} lần thử (còn ${Math.max(0, MAX_TRIES - tries)}). Thử lại, hoặc hỏi Học cùng để được gợi ý.`}
            </p>
          )}
        </Card>
      </div>

      {!shown.correct && (
        <div className="flex items-start gap-3 rounded-[20px] border border-violet/20 bg-violet-50 px-5 py-4">
          <img src="/brand/hoccung-mark-color.svg" alt="" className="h-9 w-9 shrink-0" />
          <div className="text-sm">
            <div className="font-bold">Học cùng</div>
            <p className="text-ink">
              Chưa hiểu vì sao sai? Bấm «Hỏi Học cùng»: mình đã xem đề và bài làm của bạn, và sẽ gợi ý từng bước chứ
              không làm hộ.
            </p>
          </div>
        </div>
      )}

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {reported && <Notice tone="warn">Cảm ơn bạn! Câu này được ẩn để người lớn kiểm tra lại.</Notice>}

      <div className="flex flex-wrap items-center gap-3">
        {actions}
        <div className="flex-1" />
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            Thử lại
          </Button>
        )}
        {onNext && (
          <Button onClick={onNext} variant={onRetry ? "secondary" : "primary"}>
            {nextLabel}
          </Button>
        )}
      </div>
      {mastery && (
        <p className="text-sm text-sub">
          Kỹ năng “{item.skill_name}” ghi nhận: {mastery.correct}/{mastery.attempts} lần đúng ngay lần đầu · {mastery.level_name}
          {due !== null && ` · ôn lại ${due === 0 ? "hôm nay" : `sau ${due} ngày`}`}
        </p>
      )}
    </div>
  );
}

function Row({
  n,
  label,
  tone,
  children,
}: {
  n: number;
  label?: string;
  tone?: "ok" | "bad";
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "mb-2 flex items-start gap-3 rounded-xl border px-3 py-2.5",
        tone === "bad" ? "border-bad/40 bg-bad-bg/60" : tone === "ok" ? "border-ok/40 bg-ok-bg" : "border-transparent bg-bg",
      )}
    >
      <span
        className={cn(
          "grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold",
          tone === "bad" ? "bg-bad text-white" : tone === "ok" ? "bg-ok text-white" : "bg-white text-sub",
        )}
      >
        {n}
      </span>
      <div className="min-w-0 flex-1 text-[15px]">
        {children}
        {label && <div className={cn("text-xs", tone === "bad" ? "font-semibold text-bad" : "text-sub")}>{label}</div>}
      </div>
    </div>
  );
}
