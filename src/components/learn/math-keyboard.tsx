"use client";

import { Delete } from "lucide-react";
import { cn } from "@/lib/cn";

type Key = { label: string; insert?: string; wide?: boolean; action?: "back" | "left" | "right" };

// Symbols the tablet keyboard makes hard to reach. Every one is read by the grader's normalize()
// (−, ×, ÷, √, π, ≤, ≥, ≠ and the decimal comma), so what the learner sees is what they send.
const ROWS: Key[][] = [
  [{ label: "x" }, { label: "y" }, { label: "(" }, { label: ")" }, { label: "^" }, { label: "²", insert: "^2" }, { label: "√", insert: "√(" }, { label: "π" }],
  [{ label: "+" }, { label: "−" }, { label: "×" }, { label: ":" }, { label: "/" }, { label: "=" }, { label: "," }, { label: ";" }],
  [{ label: "<" }, { label: ">" }, { label: "≤" }, { label: "≥" }, { label: "≠" }, { label: "|x|", insert: "||" }, { label: "←", action: "left" }, { label: "→", action: "right" }],
  [{ label: "vô nghiệm", insert: "vô nghiệm", wide: true }, { label: "hoặc", insert: " hoặc ", wide: true }, { label: "xóa", action: "back", wide: true }],
];

export type KeyPress = { insert: string } | { action: "back" | "left" | "right" };

/** On-screen maths keys for tablets; the player decides which field they type into. */
export function MathKeyboard({ onKey, disabled }: { onKey: (k: KeyPress) => void; disabled?: boolean }) {
  return (
    <div className="grid gap-1.5 rounded-2xl border border-line bg-bg p-2" aria-label="Bàn phím toán">
      {ROWS.map((row, i) => (
        <div key={i} className="flex gap-1.5">
          {row.map((k) => (
            <button
              key={k.label}
              type="button"
              disabled={disabled}
              // keep focus (and the caret) in the answer field
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onKey(k.action ? { action: k.action } : { insert: k.insert ?? k.label })}
              className={cn(
                "h-11 min-w-0 flex-1 rounded-xl border border-line bg-white text-[17px] font-semibold text-ink",
                "active:bg-violet-50 disabled:opacity-50",
                k.wide && "flex-[2] text-sm",
                k.action === "back" && "text-bad",
              )}
            >
              {k.action === "back" ? <Delete className="mx-auto h-5 w-5" aria-label="Xóa" /> : k.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Apply a key to a text value at the caret; returns the new value and caret. */
export function applyKey(value: string, start: number, end: number, k: KeyPress): { value: string; caret: number } {
  if ("insert" in k) {
    const v = value.slice(0, start) + k.insert + value.slice(end);
    // "||" and "√(" put the caret inside
    const back = k.insert === "||" ? 1 : 0;
    return { value: v, caret: start + k.insert.length - back };
  }
  if (k.action === "left") return { value, caret: Math.max(0, start - 1) };
  if (k.action === "right") return { value, caret: Math.min(value.length, end + 1) };
  if (start !== end) return { value: value.slice(0, start) + value.slice(end), caret: start };
  if (start === 0) return { value, caret: 0 };
  return { value: value.slice(0, start - 1) + value.slice(start), caret: start - 1 };
}
