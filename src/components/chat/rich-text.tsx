"use client";

import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import { Graph, type GraphSpec } from "@/components/visuals/graph";

const VISUAL = /```visual\s*\n([\s\S]*?)```/g;

/** Splits a reply into text and the `visual` blocks the tutor appends (system prompt, "Visuals"). */
export function splitVisuals(text: string): { body: string; visuals: GraphSpec[] } {
  const visuals: GraphSpec[] = [];
  const body = text.replace(VISUAL, (_, json: string) => {
    try {
      const spec = JSON.parse(json);
      if (spec?.type === "graph") visuals.push(spec as GraphSpec);
    } catch {
      /* half-streamed or invalid JSON: hide it */
    }
    return "";
  });
  // While streaming, hide an unfinished visual block.
  const open = body.indexOf("```visual");
  return { body: open >= 0 ? body.slice(0, open) : body, visuals };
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
          <Graph spec={v} />
        </div>
      ))}
    </div>
  );
}
