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

/** On-screen maths keys for tablets; the player decides which field they type into. With
 *  `units` (physics, chemistry) the last row holds unit keys instead of "vô nghiệm" / "hoặc". */
export function MathKeyboard({
  onKey,
  disabled,
  units,
}: {
  onKey: (k: KeyPress) => void;
  disabled?: boolean;
  units?: string[] | null;
}) {
  const extra = units?.length ? physicsRow(units) : EXTRA;
  return (
    <div className="rounded-[20px] bg-[#f1f0f6] p-4" aria-label={units?.length ? "Bàn phím số và đơn vị" : "Bàn phím toán"}>
      <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
        <div className="grid gap-2">
          {NUMBERS.map((row, i) => (
            <div key={i} className="flex gap-2">
              {row.map((k) => (
                <KeyButton key={k.label} k={k} onKey={onKey} disabled={disabled} tone="light" />
              ))}
            </div>
          ))}
        </div>
        <div className="grid gap-2">
          {SYMBOLS.map((row, i) => (
            <div key={i} className="flex gap-2">
              {row.map((k) => (
                <KeyButton key={k.label} k={k} onKey={onKey} disabled={disabled} tone="soft" />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex gap-2 sm:mt-3">
        {extra.map((k) => (
          <KeyButton key={k.label} k={k} onKey={onKey} disabled={disabled} tone={units?.length && k.insert?.startsWith(" ") ? "unit" : "soft"} />
        ))}
      </div>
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
