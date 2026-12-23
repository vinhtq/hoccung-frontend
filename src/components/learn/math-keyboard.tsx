"use client";

import { Delete } from "lucide-react";
import { cn } from "@/lib/cn";

type Key = { label: string; insert?: string; action?: "back" | "left" | "right"; wide?: boolean };

// Penpot "Làm bài · Biểu thức toán": a number pad on the left, maths symbols on the right.
// Every symbol is read by the grader's normalize() (−, ×, ÷, √, π, ≤, ≥, ≠, the decimal comma).
const NUMBERS: Key[][] = [
  [{ label: "7" }, { label: "8" }, { label: "9" }, { label: "÷" }],
  [{ label: "4" }, { label: "5" }, { label: "6" }, { label: "×" }],
  [{ label: "1" }, { label: "2" }, { label: "3" }, { label: "−" }],
  [{ label: "0" }, { label: "," }, { label: "=" }, { label: "+" }],
];
const SYMBOLS: Key[][] = [
  [{ label: "(" }, { label: ")" }, { label: "x" }, { label: "y" }],
  [{ label: "x²", insert: "^2" }, { label: "xⁿ", insert: "^" }, { label: "√", insert: "√(" }, { label: "|x|", insert: "||" }],
  [{ label: "<" }, { label: ">" }, { label: "≤" }, { label: "≥" }],
  [{ label: "π" }, { label: "xóa", action: "back" }, { label: "←", action: "left" }, { label: "→", action: "right" }],
];
const EXTRA: Key[] = [
  { label: ";" },
  { label: ":" },
  { label: "/" },
  { label: "≠" },
  { label: "vô nghiệm", insert: "vô nghiệm", wide: true },
  { label: "hoặc", insert: " hoặc ", wide: true },
];

export type KeyPress = { insert: string } | { action: "back" | "left" | "right" };

function KeyButton({
  k,
  onKey,
  disabled,
  tone,
}: {
  k: Key;
  onKey: (k: KeyPress) => void;
  disabled?: boolean;
  tone: "light" | "soft" | "unit";
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      // keep focus (and the caret) in the answer field
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onKey(k.action ? { action: k.action } : { insert: k.insert ?? k.label })}
      className={cn(
        "h-12 min-w-0 flex-1 rounded-xl text-[18px] font-semibold text-ink shadow-[0_1px_0_rgba(20,18,31,0.06)] active:brightness-95 disabled:opacity-50",
        tone === "light" ? "bg-white" : tone === "unit" ? "bg-[#ecfeff] text-[16px] text-[#0e7490]" : "bg-[#e9e7f2]",
        k.wide && "flex-[2] text-sm",
        k.action === "back" && "text-bad",
      )}
    >
      {k.action === "back" ? <Delete className="mx-auto h-5 w-5" aria-label="Xóa" /> : k.label}
    </button>
  );
}

/** Physics and chemistry answers (a number and its unit): powers of ten in school notation, then one key per unit. */
function physicsRow(units: string[]): Key[] {
  return [
    { label: "×10ⁿ", insert: ".10^" },
    { label: "/" },
    ...units.map((u) => ({ label: u, insert: ` ${u}`, wide: u.length > 3 })),
  ];
}

const BACK: Key = { label: "xóa", action: "back" };
const LEFT: Key = { label: "←", action: "left" };
const RIGHT: Key = { label: "→", action: "right" };

export type Pad = "number" | "primary" | "full";

/** Which keys a question needs. Young learners get only what the question can use (no π or xⁿ for
 *  "54 + 7"): primary school maths gets digits only for a number or a time, digits and + − × ÷ = < > ( )
 *  otherwise; lớp 6 and up, and other subjects, every key. Same rules as the iPad app. */
export function padFor(skill: string, kind: string): { pad: Pad; grade: number } {
  const m = /^m(\d+)\./.exec(skill);
  const grade = m ? Number(m[1]) : 12;
  if (!m || grade >= 6) return { pad: "full", grade };
  return { pad: kind === "number" || kind === "time" ? "number" : "primary", grade };
}

function padKeys(pad: Pad, grade: number): { left: Key[][]; right: Key[][]; bottom: Key[] } {
  if (pad === "number")
    return {
      left: [
        [{ label: "7" }, { label: "8" }, { label: "9" }],
        [{ label: "4" }, { label: "5" }, { label: "6" }],
        [{ label: "1" }, { label: "2" }, { label: "3" }],
        [{ label: "0", wide: true }, grade >= 5 ? { label: "," } : { label: "" }],
      ],
      right: [[BACK], [LEFT], [RIGHT], [grade >= 4 ? { label: "/" } : { label: "" }]],
      bottom: [],
    };
  if (pad === "primary")
    return {
      left: NUMBERS,
      right: [[{ label: "(" }, { label: ")" }], [{ label: "<" }, { label: ">" }], [BACK, { label: "/" }], [LEFT, RIGHT]],
      bottom: [],
    };
  return { left: NUMBERS, right: SYMBOLS, bottom: EXTRA };
}

/** On-screen maths keys; the player decides which field they type into. With `units` (physics,
 *  chemistry) the last row holds unit keys instead of "vô nghiệm" / "hoặc". `extra` keys from the
 *  question ("giờ", "phút") go in a row on top when the pad lacks them. */
export function MathKeyboard({
  onKey,
  disabled,
  units,
  pad = "full",
  grade = 12,
  extra = [],
}: {
  onKey: (k: KeyPress) => void;
  disabled?: boolean;
  units?: string[] | null;
  pad?: Pad;
  grade?: number;
  extra?: Key[];
}) {
  const keys = padKeys(pad, grade);
  const bottom = units?.length ? physicsRow(units) : keys.bottom;
  const have = new Set([...keys.left.flat(), ...keys.right.flat(), ...bottom].map((k) => k.insert ?? k.label));
  const more = extra.filter((k) => !have.has(k.insert ?? k.label)).slice(0, 6);
  const block = (rows: Key[][], tone: "light" | "soft") => (
    <div className="grid gap-2">
      {rows.map((row, i) => (
        <div key={i} className="flex gap-2">
          {row.map((k, j) =>
            k.label || k.action ? (
              <KeyButton key={k.label + j} k={k} onKey={onKey} disabled={disabled} tone={tone} />
            ) : (
              <span key={j} className="flex-1" />
            ),
          )}
        </div>
      ))}
    </div>
  );
  return (
    <div
      className={cn("mx-auto w-full rounded-[20px] bg-[#f1f0f6] p-4", pad === "number" ? "max-w-[520px]" : pad === "primary" && "max-w-[760px]")}
      aria-label={units?.length ? "Bàn phím số và đơn vị" : "Bàn phím toán"}
    >
      {more.length > 0 && (
        <div className="mb-2 flex gap-2 sm:mb-3">
          {more.map((k) => (
            <KeyButton key={k.label} k={k} onKey={onKey} disabled={disabled} tone="unit" />
          ))}
        </div>
      )}
      <div className={cn("grid gap-2 sm:gap-3", pad === "number" ? "grid-cols-[3fr_1fr]" : "sm:grid-cols-2")}>
        {block(keys.left, "light")}
        {block(keys.right, "soft")}
      </div>
      {bottom.length > 0 && (
        <div className="mt-2 flex gap-2 sm:mt-3">
          {bottom.map((k) => (
            <KeyButton key={k.label} k={k} onKey={onKey} disabled={disabled} tone={units?.length && k.insert?.startsWith(" ") ? "unit" : "soft"} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Apply a key to a text value at the caret; returns the new value and caret. */
export function applyKey(value: string, start: number, end: number, k: KeyPress): { value: string; caret: number } {
  if ("insert" in k) {
    const v = value.slice(0, start) + k.insert + value.slice(end);
    // "||" puts the caret inside
    const back = k.insert === "||" ? 1 : 0;
    return { value: v, caret: start + k.insert.length - back };
  }
  if (k.action === "left") return { value, caret: Math.max(0, start - 1) };
  if (k.action === "right") return { value, caret: Math.min(value.length, end + 1) };
  if (start !== end) return { value: value.slice(0, start) + value.slice(end), caret: start };
  if (start === 0) return { value, caret: 0 };
  return { value: value.slice(0, start - 1) + value.slice(start), caret: start - 1 };
}
