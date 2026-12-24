"use client";

import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import { asFigure, Figure, type FigureSpec } from "@/components/visuals/geometry";
import { Graph, type GraphSpec } from "@/components/visuals/graph";
import { asMotion, Motion, type MotionSpec } from "@/components/visuals/motion";

type Visual = GraphSpec | FigureSpec | MotionSpec;

const VISUAL = /```visual\s*\n([\s\S]*?)```/g;
const SUGGEST = /```suggest\s*\n([\s\S]*?)```/;
const GOAL = /```goal\s*\n([\s\S]*?)```/g;
const SUMMARY = /```summary\s*\n([\s\S]*?)```/g;

/** The session goal the tutor set (system prompt, "A goal for the session"). */
export type Goal = { title: string; steps: number; done: number };
export type Summary = { learned: string[]; review: string[]; next: string };

const strings = (v: unknown, n: number) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).slice(0, n) : [];

/** The last goal block of a message, or null. */
export function goalOf(text: string): Goal | null {
  let goal: Goal | null = null;
  for (const m of text.matchAll(GOAL)) {
    try {
      const g = JSON.parse(m[1]);
      const steps = Math.round(Number(g?.steps));
      if (typeof g?.title === "string" && steps >= 1 && steps <= 8) {
        goal = { title: g.title.slice(0, 60), steps, done: Math.max(0, Math.min(steps, Math.round(Number(g.done) || 0))) };
      }
    } catch {
      /* half-streamed */
    }
  }
  return goal;
}

export function summaryOf(text: string): Summary | null {
  for (const m of text.matchAll(SUMMARY)) {
    try {
      const j = JSON.parse(m[1]);
      const learned = strings(j?.learned, 3);
      if (learned.length) return { learned, review: strings(j?.review, 2), next: typeof j?.next === "string" ? j.next : "" };
    } catch {
      /* half-streamed */
    }
  }
  return null;
}

/** The replies the tutor suggests the learner could tap next (system prompt, "Suggested replies"). */
export function suggestionsOf(text: string): string[] {
  const m = SUGGEST.exec(text);
  if (!m) return [];
  try {
    const list = JSON.parse(m[1]);
    if (!Array.isArray(list)) return [];
    return list
      .filter((s): s is string => typeof s === "string" && s.trim() !== "")
      .map((s) => s.trim().slice(0, 80))
      .slice(0, 4);
  } catch {
    return [];
  }
}

/** The model sometimes writes maths as \( … \) or \[ … \]; the renderer reads $ … $ and $$ … $$. */
export const texDollars = (text: string) =>
  text
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m: string) => `$$${m}$$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, m: string) => `$${m}$`);

/** Splits a reply into text and the `visual` blocks the tutor appends (system prompt, "Visuals"). */
export function splitVisuals(text: string): { body: string; visuals: Visual[] } {
  const visuals: Visual[] = [];
  const body = texDollars(text).replace(VISUAL, (_, json: string) => {
    try {
      const spec = JSON.parse(json);
      if (spec?.type === "graph") visuals.push(spec as GraphSpec);
      const figure = asFigure(spec);
      if (figure) visuals.push(figure);
      const motion = asMotion(spec);
      if (motion) visuals.push(motion);
    } catch {
      /* half-streamed or invalid JSON: hide it */
    }
    return "";
  });
  // While streaming, hide an unfinished visual or suggestions block, or the start of its fence.
  let rest = body.replace(new RegExp(SUGGEST.source, "g"), "").replace(GOAL, "").replace(SUMMARY, "");
  for (const fence of ["```visual", "```suggest", "```goal", "```summary"]) {
    const open = rest.indexOf(fence);
    if (open >= 0) rest = rest.slice(0, open);
  }
  rest = rest.replace(/\n`{1,3}[a-z]*\s*$/, "");
  return { body: rest, visuals };
}

export function RichText({ text }: { text: string }) {
  const { body, visuals } = splitVisuals(text);
  const summary = summaryOf(text);
  return (
    <div className="prose-chat text-[15px] leading-relaxed">
      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
        {body}
      </ReactMarkdown>
      {visuals.map((v, i) => (
        <div key={i} className="mt-3">
          {v.type === "graph" ? <Graph spec={v} /> : v.type === "motion" ? <Motion spec={v} /> : <Figure spec={v} />}
        </div>
      ))}
      {summary && <SummaryCard summary={summary} />}
    </div>
  );
}

/** The end-of-session card (system prompt, "A goal for the session, and a summary at the end"). */
function SummaryCard({ summary }: { summary: Summary }) {
  return (
    <div className="mt-3 rounded-2xl border border-violet/30 bg-violet/5 p-4 not-prose">
      <div className="mb-2 text-sm font-extrabold text-violet">🎯 Tổng kết hôm nay</div>
      <div className="text-sm font-bold">Hôm nay bạn đã:</div>
      <ul className="mb-2 ml-5 list-disc text-sm">
        {summary.learned.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      {summary.review.length > 0 && (
        <>
          <div className="text-sm font-bold">Ôn thêm một chút:</div>
          <ul className="mb-2 ml-5 list-disc text-sm">
            {summary.review.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </>
      )}
      {summary.next && <div className="text-sm text-sub">➡️ {summary.next}</div>}
    </div>
  );
}
