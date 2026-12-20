"use client";

import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import { asFigure, Figure, type FigureSpec } from "@/components/visuals/geometry";
import { Graph, type GraphSpec } from "@/components/visuals/graph";

type Visual = GraphSpec | FigureSpec;

const VISUAL = /```visual\s*\n([\s\S]*?)```/g;
const SUGGEST = /```suggest\s*\n([\s\S]*?)```/;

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
      .slice(0, 3);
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
    } catch {
      /* half-streamed or invalid JSON: hide it */
    }
    return "";
  });
  // While streaming, hide an unfinished visual or suggestions block, or the start of its fence.
  let rest = body.replace(new RegExp(SUGGEST.source, "g"), "");
  for (const fence of ["```visual", "```suggest"]) {
    const open = rest.indexOf(fence);
    if (open >= 0) rest = rest.slice(0, open);
  }
  rest = rest.replace(/\n`{1,3}[a-z]*\s*$/, "");
  return { body: rest, visuals };
}

export function RichText({ text }: { text: string }) {
  const { body, visuals } = splitVisuals(text);
  return (
    <div className="prose-chat text-[15px] leading-relaxed">
      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
        {body}
      </ReactMarkdown>
      {visuals.map((v, i) => (
        <div key={i} className="mt-3">
          {v.type === "graph" ? <Graph spec={v} /> : <Figure spec={v} />}
        </div>
      ))}
    </div>
  );
}
