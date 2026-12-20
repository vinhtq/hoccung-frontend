"use client";

import { useMemo } from "react";

export type GeometrySpec = {
  type: "geometry";
  points?: Record<string, [number, number]>;
  segments?: [string, string][];
  polygons?: string[][];
  circles?: { center: string; r: number }[];
  labels?: boolean;
};

const W = 520;
const H = 360;
const PAD = 30;

const isPoint = (v: unknown): v is [number, number] =>
  Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Number.isFinite(n));

/**
 * Renders the tutor's {"type":"geometry"} visual: named points, segments, polygons and circles.
 * The AI gives coordinates; this code draws them, y pointing up, both axes on the same scale so a
 * square stays square. Same rules as the tablet app (lib/widgets/geometry.dart).
 */
export function Geometry({ spec }: { spec: GeometrySpec }) {
  const fig = useMemo(() => {
    const pts = new Map<string, [number, number]>();
    for (const [k, v] of Object.entries(spec.points ?? {}).slice(0, 26)) if (isPoint(v)) pts.set(k, v);
    const circles = (spec.circles ?? [])
      .slice(0, 4)
      .filter((c) => typeof c?.r === "number" && pts.has(c.center));
    if (pts.size === 0) return null;

    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const grow = (x: number, y: number) => {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    };
    for (const [x, y] of pts.values()) grow(x, y);
    for (const c of circles) {
      const [x, y] = pts.get(c.center)!;
      grow(x - c.r, y - c.r);
      grow(x + c.r, y + c.r);
    }
    const w = Math.max(x1 - x0, 1e-6), h = Math.max(y1 - y0, 1e-6);
    const scale = Math.min((W - 2 * PAD) / w, (H - 2 * PAD) / h);
    const ox = (W - w * scale) / 2, oy = (H - h * scale) / 2;
    const at = ([x, y]: [number, number]): [number, number] => [ox + (x - x0) * scale, H - oy - (y - y0) * scale];

    const polygons = (spec.polygons ?? [])
      .slice(0, 8)
      .map((p) => p.filter((n) => pts.has(n)).map((n) => at(pts.get(n)!)))
      .filter((p) => p.length >= 3);
    const segments = (spec.segments ?? [])
      .slice(0, 60)
      .filter((s) => Array.isArray(s) && pts.has(s[0]) && pts.has(s[1]))
      .map(([a, b]) => [at(pts.get(a)!), at(pts.get(b)!)] as const);
    const mid = at([(x0 + x1) / 2, (y0 + y1) / 2]);
    const marks = [...pts.entries()].map(([name, p]) => {
      const [px, py] = at(p);
      let dx = px - mid[0], dy = py - mid[1];
      const d = Math.hypot(dx, dy);
      if (d < 1) { dx = 0; dy = -1; } else { dx /= d; dy /= d; }
      return { name, px, py, lx: px + dx * 16, ly: py + dy * 16 };
    });
    const rings = circles.map((c) => ({ c: at(pts.get(c.center)!), r: c.r * scale }));
    return { polygons, segments, marks, rings };
  }, [spec]);

  if (!fig) return null;
  return (
    <div className="rounded-2xl border border-line bg-white p-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Hình vẽ">
        <g fill="none" stroke="#7C3AED" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
          {fig.polygons.map((p, i) => (
            <polygon key={i} points={p.map((q) => q.join(",")).join(" ")} fill="rgba(124,58,237,0.07)" />
          ))}
          {fig.segments.map(([a, b], i) => (
            <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
          ))}
          {fig.rings.map((r, i) => (
            <circle key={i} cx={r.c[0]} cy={r.c[1]} r={r.r} />
          ))}
        </g>
        {fig.marks.map((m) => (
          <g key={m.name}>
            <circle cx={m.px} cy={m.py} r={4.5} fill="#D946EF" />
            {spec.labels !== false && (
              <text x={m.lx} y={m.ly} textAnchor="middle" dominantBaseline="central" fontSize={17} fontWeight={700} fill="#1E1B2E">
                {m.name}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
