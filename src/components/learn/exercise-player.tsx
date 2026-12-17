"use client";

import { Flag, MessageCircleQuestion, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { RichText } from "@/components/chat/rich-text";
import { applyKey, type KeyPress, MathKeyboard } from "@/components/learn/math-keyboard";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { type AttemptResult, api, errorText, type Item, LEVEL_STYLE, REASON_TEXT, type Solution } from "@/lib/api";
import { cn } from "@/lib/cn";

const MAX_TRIES = 3;

type Graded = Extract<AttemptResult, { status: "graded" }>;

/**
 * One question: the prompt, an answer field with the maths keyboard, optional working steps,
 * and the grader's answer. A wrong step is marked in red (grader's error_step, 1-based).
 * Practice shows the answer after 3 wrong tries; homework only once it is solved.
 */
export function ExercisePlayer({
  item,
  homeworkId,
  onAnswered,
  onNext,
  nextLabel = "Câu tiếp theo",
}: {
  item: Item;
  homeworkId?: string;
  onAnswered?: (r: Graded) => void;
  onNext?: () => void;
  nextLabel?: string;
}) {
  const router = useRouter();
  const initial = item.state;
  const [answer, setAnswer] = useState(initial?.done ? (initial.last_answer ?? "") : "");
  const [steps, setSteps] = useState<string[]>([]);
  const [result, setResult] = useState<Graded | null>(null);
  const [tries, setTries] = useState(initial?.tries ?? 0);
  const [done, setDone] = useState(initial?.done ?? false);
  const [solved, setSolved] = useState(initial?.solved ?? false);
  const [solution, setSolution] = useState<Solution | null>(item.solution ?? null);
  const [notice, setNotice] = useState<{ tone: "warn" | "bad"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState(false);
  const started = useRef(Date.now());
  const fields = useRef<(HTMLInputElement | null)[]>([]);
  const focused = useRef(0); // 0 = answer, 1.. = steps

  useEffect(() => {
    started.current = Date.now();
    fields.current[0]?.focus();
  }, [item.id]);

  const isChoice = item.kind === "choice";
  const values = [answer, ...steps];
  const setValue = (i: number, v: string) =>
    i === 0 ? setAnswer(v) : setSteps((s) => s.map((x, j) => (j === i - 1 ? v : x)));

  function onKey(k: KeyPress) {
    const i = focused.current;
    const el = fields.current[i];
    const v = values[i] ?? "";
    const start = el?.selectionStart ?? v.length;
    const end = el?.selectionEnd ?? v.length;
    const next = applyKey(v, start, end, k);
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
    try {
      const r = await api.answer(item.id, {
        answer: value.trim(),
        steps: steps.map((s) => s.trim()).filter(Boolean),
        homework_id: homeworkId ?? null,
        time_ms: Math.min(elapsed, 3_600_000),
      });
      if (r.status === "invalid") {
        setNotice({ tone: "warn", text: r.feedback });
        return;
      }
      setResult(r);
      setTries(r.tries);
      setDone(r.done);
      setSolved((s) => s || r.correct);
      if (r.solution) setSolution(r.solution);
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

  const errorStep = result && !result.correct ? result.error_step : null;
  const triesLeft = MAX_TRIES - tries;
  const lastFeedback = result?.feedback ?? (initial?.tries ? initial.last_feedback : undefined);
  const lastCorrect = result ? result.correct : initial?.solved;

  return (
    <Card className="p-6 sm:p-8">
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-full bg-violet-50 px-3 py-1 text-violet">{item.skill_name}</span>
        {item.reason && <span className="rounded-full bg-bg px-3 py-1 text-sub">{REASON_TEXT[item.reason]}</span>}
        <span className="text-sub">Mức {item.difficulty}/3</span>
      </div>

      <div className="text-[19px] leading-relaxed">
        <RichText text={item.prompt} />
      </div>

      {isChoice ? (
        <div className="mt-6 flex flex-wrap gap-3">
          {(item.choices ?? []).map((c, i) => (
            <button
              key={c}
              disabled={busy || done}
              onClick={() => void submit(String(i))}
              className={cn(
                "h-14 min-w-20 rounded-2xl border-2 border-line bg-white px-5 text-xl font-bold hover:border-violet disabled:opacity-60",
                initial?.last_answer === String(i) && "border-violet",
              )}
            >
              {c}
            </button>
          ))}
        </div>
      ) : (
        <form
          className="mt-6 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {item.steps && (
            <div className="space-y-2">
              {steps.map((s, i) => (
                <div key={i}>
                  <div className="flex items-center gap-2">
                    <span className={cn("w-14 shrink-0 text-xs font-bold text-sub", errorStep === i + 1 && "text-bad")}>
                      Bước {i + 1}
                    </span>
                    <input
                      ref={(el) => {
                        fields.current[i + 1] = el;
                      }}
                      value={s}
                      disabled={done}
                      onFocus={() => (focused.current = i + 1)}
                      onChange={(e) => setValue(i + 1, e.target.value)}
                      placeholder="ví dụ: 2x = 6"
                      className={cn(
                        "h-11 flex-1 rounded-xl border border-line bg-white px-3.5 font-mono text-[16px] focus:border-violet focus:outline-none",
                        errorStep === i + 1 && "border-bad bg-bad-bg",
                      )}
                    />
                    <button
                      type="button"
                      disabled={done}
                      onClick={() => setSteps((x) => x.filter((_, j) => j !== i))}
                      className="grid h-9 w-9 place-items-center rounded-full text-sub hover:bg-bg"
                      aria-label={`Bỏ bước ${i + 1}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {errorStep === i + 1 && (
                    <p className="mt-1 ml-16 text-xs font-semibold text-bad">
                      Chỗ sai đầu tiên ở đây.
                    </p>
                  )}
                </div>
              ))}
              {!done && steps.length < 20 && (
                <button
                  type="button"
                  onClick={() => setSteps((x) => [...x, ""])}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-violet"
                >
                  <Plus className="h-4 w-4" /> Thêm một bước biến đổi
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-xs font-bold text-sub">Đáp án</span>
            <input
              ref={(el) => {
                fields.current[0] = el;
              }}
              value={answer}
              disabled={done}
              onFocus={() => (focused.current = 0)}
              onChange={(e) => setAnswer(e.target.value)}
              inputMode="text"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={500}
              placeholder={done ? "" : "Viết đáp án…"}
              className="h-12 flex-1 rounded-xl border border-line bg-white px-3.5 font-mono text-[17px] focus:border-violet focus:ring-2 focus:ring-violet/20 focus:outline-none"
            />
            {!done && (
              <Button type="submit" disabled={busy || !answer.trim()}>
                {busy ? "Đang chấm…" : "Kiểm tra"}
              </Button>
            )}
          </div>
          {item.answer_format && !done && <p className="ml-16 text-xs text-sub">{item.answer_format}</p>}
          {!done && <MathKeyboard onKey={onKey} disabled={busy} />}
        </form>
      )}

      <div className="mt-5 space-y-3">
        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        {lastFeedback && !reported && (
          <Notice tone={lastCorrect ? "ok" : "bad"}>
            {lastCorrect ? "✓ " : ""}
            {lastFeedback}
            {!lastCorrect && !done && triesLeft > 0 && (
              <span className="mt-1 block font-normal">
                {homeworkId ? `Còn ${triesLeft} lần thử.` : `Thử lại nhé, còn ${triesLeft} lần trước khi xem đáp án.`}
              </span>
            )}
          </Notice>
        )}
        {done && !solved && !solution && !reported && (
          <Notice tone="warn">Câu này đã hết lượt thử. Hỏi gia sư để hiểu cách làm nhé.</Notice>
        )}
        {reported && <Notice tone="warn">Cảm ơn bạn! Câu này được ẩn để người lớn kiểm tra lại.</Notice>}
        {solution?.tex && (
          <div className="rounded-xl border border-line bg-bg px-4 py-3">
            <div className="text-xs font-bold text-sub uppercase">Đáp án</div>
            <RichText text={`$${solution.tex}$`} />
          </div>
        )}
        {result && (
          <p className="text-xs text-sub">
            Kỹ năng «{item.skill_name}»:{" "}
            <span className="font-bold" style={{ color: LEVEL_STYLE[result.mastery.level].color }}>
              {result.mastery.level_name}
            </span>
          </p>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <Button variant="secondary" size="sm" onClick={ask} disabled={busy}>
          <MessageCircleQuestion className="h-4 w-4" /> Hỏi gia sư
        </Button>
        {!reported && (
          <Button variant="ghost" size="sm" onClick={report} className="text-sub">
            <Flag className="h-4 w-4" /> Câu này sai đề
          </Button>
        )}
        <div className="flex-1" />
        {onNext && (
          <Button onClick={onNext} variant={done ? "primary" : "secondary"}>
            {done ? nextLabel : "Bỏ qua"}
          </Button>
        )}
      </div>
    </Card>
  );
}
