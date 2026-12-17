"use client";

import { useMemo } from "react";
import { compile } from "@/lib/expr";

export type GraphSpec = {
  type: "graph";
  expr?: string;
  exprs?: string[];
  x_range?: [number, number];
  marks?: { x: number; y: number; label?: string }[];
};

const COLORS = ["#7C3AED", "#D946EF", "#0E7490", "#C2410C"];
const W = 520;
const H = 340;
const PAD = 32;

function niceStep(span: number) {
  const raw = span / 8;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * pow;
}

// Renders the tutor's {"type":"graph"} visual spec (plan rule 3: the AI describes, our code draws).
export function Graph({ spec }: { spec: GraphSpec }) {
  const plot = useMemo(() => {
    const sources = (spec.exprs ?? (spec.expr ? [spec.expr] : [])).slice(0, 4);
    const [x0, x1] =
      spec.x_range && spec.x_range[1] > spec.x_range[0] ? spec.x_range : ([-5, 5] as [number, number]);
    const series: { src: string; pts: [number, number][] }[] = [];
    const errors: string[] = [];
    for (const src of sources) {
      try {
        const f = compile(src);
        const pts: [number, number][] = [];
        for (let i = 0; i <= 400; i++) {
          const x = x0 + ((x1 - x0) * i) / 400;
          const y = f(x);
          if (Number.isFinite(y)) pts.push([x, y]);
        }
        series.push({ src, pts });
      } catch (e) {
        errors.push(`${src}: ${(e as Error).message}`);
      }
    }
    const ys = series.flatMap((s) => s.pts.map((p) => p[1])).concat((spec.marks ?? []).map((m) => m.y));
    let y0 = ys.length ? Math.min(...ys) : -5;
    let y1 = ys.length ? Math.max(...ys) : 5;
    // Keep steep curves readable: clip to a window around the middle of the values.
    const sorted = [...ys].sort((a, b) => a - b);
    if (sorted.length > 20) {
      y0 = Math.max(y0, sorted[Math.floor(sorted.length * 0.02)] - 1);
      y1 = Math.min(y1, sorted[Math.floor(sorted.length * 0.98)] + 1);
    }
    if (y1 - y0 < 1e-9) {
      y0 -= 1;
      y1 += 1;
    }
    const padY = (y1 - y0) * 0.08;
    return { series, errors, x0, x1, y0: y0 - padY, y1: y1 + padY };
  }, [spec]);

  const { x0, x1, y0, y1 } = plot;
  const sx = (x: number) => PAD + ((x - x0) / (x1 - x0)) * (W - 2 * PAD);
  const sy = (y: number) => H - PAD - ((y - y0) / (y1 - y0)) * (H - 2 * PAD);
  const xStep = niceStep(x1 - x0);
  const yStep = niceStep(y1 - y0);
  const ticks = (a: number, b: number, step: number) => {
    const out: number[] = [];
    for (let v = Math.ceil(a / step) * step; v <= b; v += step) out.push(Math.round(v / step) * step);
    return out;
  };

  return (
    <figure className="rounded-2xl border border-line bg-white p-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Đồ thị hàm số">
        {ticks(x0, x1, xStep).map((v) => (
          <g key={`x${v}`}>
            <line x1={sx(v)} x2={sx(v)} y1={PAD} y2={H - PAD} stroke="#EFEDF5" />
            <text x={sx(v)} y={H - PAD + 16} fontSize="10" textAnchor="middle" fill="#5C5A6E">
              {+v.toFixed(4)}
            </text>
          </g>
        ))}
        {ticks(y0, y1, yStep).map((v) => (
          <g key={`y${v}`}>
            <line x1={PAD} x2={W - PAD} y1={sy(v)} y2={sy(v)} stroke="#EFEDF5" />
            <text x={PAD - 6} y={sy(v) + 3} fontSize="10" textAnchor="end" fill="#5C5A6E">
              {+v.toFixed(4)}
            </text>
          </g>
        ))}
        {y0 <= 0 && y1 >= 0 && <line x1={PAD} x2={W - PAD} y1={sy(0)} y2={sy(0)} stroke="#9A97AD" />}
        {x0 <= 0 && x1 >= 0 && <line x1={sx(0)} x2={sx(0)} y1={PAD} y2={H - PAD} stroke="#9A97AD" />}
        <clipPath id="plot-area">
          <rect x={PAD} y={PAD} width={W - 2 * PAD} height={H - 2 * PAD} />
        </clipPath>
        <g clipPath="url(#plot-area)">
          {plot.series.map((s, i) => (
            <polyline
              key={s.src}
              fill="none"
              stroke={COLORS[i % COLORS.length]}
              strokeWidth={2.5}
              strokeLinejoin="round"
              points={s.pts.map(([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(" ")}
            />
          ))}
        </g>
        {(spec.marks ?? []).slice(0, 8).map((m, i) => (
          <g key={i}>
            <circle cx={sx(m.x)} cy={sy(m.y)} r={5} fill="#D946EF" stroke="white" strokeWidth={2} />
            {m.label && (
              <text x={sx(m.x) + 8} y={sy(m.y) - 8} fontSize="12" fontWeight="700" fill="#D946EF">
                {m.label} ({m.x}; {m.y})
              </text>
            )}
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-3 px-1 text-xs text-sub">
        {plot.series.map((s, i) => (
          <span key={s.src} className="font-semibold" style={{ color: COLORS[i % COLORS.length] }}>
            y = {s.src}
          </span>
        ))}
        {plot.errors.map((e) => (
          <span key={e} className="text-bad">
            Không vẽ được {e}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
