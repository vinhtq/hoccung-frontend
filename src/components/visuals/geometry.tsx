"use client";

import { useMemo } from "react";

type Pair = [string, string];

export type GeometrySpec = {
  type: "geometry";
  points?: Record<string, [number, number]>;
  segments?: Pair[];
  polygons?: string[][];
  circles?: { center: string; r: number }[];
  /** dashed lines, e.g. a height */
  dashed?: Pair[];
  /** [from, to], head at `to` (forces, a lens) */
  arrows?: Pair[];
  /** [p, vertex, q]: a right-angle mark at the vertex */
  right_angles?: [string, string, string][];
  /** [a, b, text]: a side's length beside it */
  seg_labels?: [string, string, string][];
  /** points drawn without a dot or a name */
  hide?: string[];
  /** shown name of a point, e.g. {"F2": "F'"} */
  names?: Record<string, string>;
  labels?: boolean;
};

/** {"type":"clock","hour":3,"minute":30}: a clock face with two hands. */
export type ClockSpec = { type: "clock"; hour?: number; minute?: number };

export type FigureSpec = GeometrySpec | ClockSpec;

const W = 520;
const H = 360;
const VIOLET = "#7C3AED";
const MAGENTA = "#D946EF";
const INK = "#1E1B2E";

const isPoint = (v: unknown): v is [number, number] =>
  Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Number.isFinite(n));

const tuples = <T extends string[]>(v: unknown, n: number, max: number): T[] =>
  (Array.isArray(v) ? v : [])
    .filter((p): p is T => Array.isArray(p) && p.length === n && p.every((s) => typeof s === "string"))
    .slice(0, max);

/** A figure spec from the API or a tutor reply, or null when the type is unknown. */
export function asFigure(v: unknown): FigureSpec | null {
  if (!v || typeof v !== "object") return null;
  const t = (v as { type?: unknown }).type;
  return t === "geometry" || t === "clock" ? (v as FigureSpec) : null;
}

/** A question's or the tutor's picture: a geometry figure or a clock. */
export function Figure({ spec, className }: { spec: FigureSpec; className?: string }) {
  return spec.type === "clock" ? <Clock spec={spec} className={className} /> : <Geometry spec={spec} className={className} />;
}

/**
 * Renders a {"type":"geometry"} figure: named points, segments, polygons, circles, dashed lines,
 * arrows, right-angle marks and side lengths. Coordinates come from the spec; y points up and both
 * axes share a scale so a square stays square. Same rules as the tablet app
 * (lib/widgets/geometry.dart).
 */
export function Geometry({ spec, className }: { spec: GeometrySpec; className?: string }) {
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
    const segLabels = tuples<[string, string, string]>(spec.seg_labels, 3, 12);
    const pad = segLabels.length ? 48 : 30;
    const w = Math.max(x1 - x0, 1e-6), h = Math.max(y1 - y0, 1e-6);
    const scale = Math.min((W - 2 * pad) / w, (H - 2 * pad) / h);
    const ox = (W - w * scale) / 2, oy = (H - h * scale) / 2;
    const at = ([x, y]: [number, number]): [number, number] => [ox + (x - x0) * scale, H - oy - (y - y0) * scale];
    const P = (n: string) => at(pts.get(n)!);
    const known = ([a, b]: string[]) => pts.has(a) && pts.has(b);

    const polygons = (spec.polygons ?? [])
      .slice(0, 8)
      .map((p) => p.filter((n) => pts.has(n)).map(P))
      .filter((p) => p.length >= 3);
    const segments = tuples<Pair>(spec.segments, 2, 60).filter(known).map(([a, b]) => [P(a), P(b)] as const);
    const dashedPairs = tuples<Pair>(spec.dashed, 2, 20).filter(known);
    const dashed = dashedPairs.map(([a, b]) => [P(a), P(b)] as const);
    const arrows = tuples<Pair>(spec.arrows, 2, 20)
      .filter(known)
      .map(([a, b]) => {
        const s = P(a), e = P(b);
        const len = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1;
        const dx = (e[0] - s[0]) / len, dy = (e[1] - s[1]) / len;
        const head = [
          e,
          [e[0] - dx * 14 - dy * 7, e[1] - dy * 14 + dx * 7],
          [e[0] - dx * 14 + dy * 7, e[1] - dy * 14 - dx * 7],
        ];
        return { s, e, head: head.map((q) => q.join(",")).join(" ") };
      });
    const rightAngles = tuples<[string, string, string]>(spec.right_angles, 3, 8)
      .filter(([p, v, q]) => pts.has(p) && pts.has(v) && pts.has(q))
      .map(([p, v, q]) => {
        const o = P(v);
        const unit = (x: [number, number]) => {
          const d = Math.hypot(x[0] - o[0], x[1] - o[1]) || 1;
          return [((x[0] - o[0]) / d) * 12, ((x[1] - o[1]) / d) * 12];
        };
        const u1 = unit(P(p)), u2 = unit(P(q));
        return `M${o[0] + u1[0]},${o[1] + u1[1]} L${o[0] + u1[0] + u2[0]},${o[1] + u1[1] + u2[1]} L${o[0] + u2[0]},${o[1] + u2[1]}`;
      });

    // Labels are pushed away from the points' centroid (inside a triangle, unlike the bounding
    // box's centre, which lies on a right triangle's hypotenuse).
    let cx = 0, cy = 0;
    for (const p of pts.values()) {
      const [x, y] = at(p);
      cx += x / pts.size;
      cy += y / pts.size;
    }
    type Box = { w: number; h: number };
    const box = (t: string, fs: number): Box => ({ w: t.length * fs * 0.58, h: fs * 1.25 });
    const fits = ([x, y]: number[], s: Box) =>
      x - s.w / 2 >= 2 && x + s.w / 2 <= W - 2 && y - s.h / 2 >= 2 && y + s.h / 2 <= H - 2;
    const keep = ([x, y]: number[], s: Box) => ({
      x: Math.min(Math.max(x, s.w / 2 + 2), W - s.w / 2 - 2),
      y: Math.min(Math.max(y, s.h / 2 + 2), H - s.h / 2 - 2),
    });

    const isDashed = (a: string, b: string) =>
      dashedPairs.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
    const sideLabels = segLabels.filter(known).map(([a, b, text]) => {
      const s = P(a), e = P(b);
      const m = [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2];
      const len = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1e-6;
      const ux = (e[0] - s[0]) / len, uy = (e[1] - s[1]) / len;
      let nx = -uy, ny = ux;
      const side = (m[0] - cx) * nx + (m[1] - cy) * ny;
      if (Math.abs(side) < 4) {
        // A side through the centre (a beam, an axis): below it, or right of it.
        if (ny < -0.1 || (Math.abs(ny) <= 0.1 && nx < 0)) { nx = -nx; ny = -ny; }
      } else if (side < 0 !== isDashed(a, b)) {
        // Outside the figure; a dashed line (a height) is labelled on its inner side.
        nx = -nx; ny = -ny;
      }
      const sz = box(text, 15);
      const out = [m[0] + nx * (sz.w / 2 + 8), m[1] + ny * (sz.h / 2 + 6)];
      const along = (Math.abs(ux) * sz.w) / 2 + (Math.abs(uy) * sz.h) / 2 + 10;
      const past = [e[0] + ux * along, e[1] + uy * along];
      const inner = [m[0] - nx * (sz.w / 2 + 8), m[1] - ny * (sz.h / 2 + 6)];
      // No room beside it (a force at the edge of the picture): past its end, else the other side.
      return { text, ...keep(fits(out, sz) ? out : fits(past, sz) ? past : inner, sz) };
    });

    const hidden = new Set(spec.hide ?? []);
    const marks = [...pts.entries()]
      .filter(([name]) => !hidden.has(name))
      .map(([name, p]) => {
        const [px, py] = at(p);
        let dx = px - cx, dy = py - cy;
        const d = Math.hypot(dx, dy);
        if (d < 1) { dx = 0; dy = -1; } else { dx /= d; dy /= d; }
        // On a level line through the centre the name would sit on the line: lift it.
        if (Math.abs(dy) < 0.3) { dx = Math.sign(dx) * 0.6; dy = -0.8; }
        const label = spec.names?.[name] ?? name;
        return { name, label, px, py, ...keep([px + dx * 16, py + dy * 16], box(label, 17)) };
      });
    const rings = circles.map((c) => ({ c: P(c.center), r: c.r * scale }));
    return { polygons, segments, dashed, arrows, rightAngles, sideLabels, marks, rings };
  }, [spec]);

  if (!fig) return null;
  return (
    <div className={`rounded-2xl border border-line bg-white p-3 ${className ?? ""}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Hình vẽ">
        <g fill="none" stroke={VIOLET} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
          {fig.polygons.map((p, i) => (
            <polygon key={i} points={p.map((q) => q.join(",")).join(" ")} fill="rgba(124,58,237,0.07)" />
          ))}
          {fig.segments.map(([a, b], i) => (
            <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
          ))}
          {fig.dashed.map(([a, b], i) => (
            <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} strokeWidth={1.6} strokeDasharray="6 6" strokeLinecap="butt" />
          ))}
          {fig.arrows.map((a, i) => (
            <g key={i}>
              <line x1={a.s[0]} y1={a.s[1]} x2={a.e[0]} y2={a.e[1]} />
              <polygon points={a.head} fill={VIOLET} stroke="none" />
            </g>
          ))}
          {fig.rings.map((r, i) => (
            <circle key={i} cx={r.c[0]} cy={r.c[1]} r={r.r} />
          ))}
          {fig.rightAngles.map((d, i) => (
            <path key={i} d={d} strokeWidth={1.6} />
          ))}
        </g>
        {fig.sideLabels.map((l, i) => (
          <text key={i} x={l.x} y={l.y} textAnchor="middle" dominantBaseline="central" fontSize={15} fontWeight={700} fill={MAGENTA}>
            {l.text}
          </text>
        ))}
        {fig.marks.map((m) => (
          <g key={m.name}>
            <circle cx={m.px} cy={m.py} r={4.5} fill={MAGENTA} />
            {spec.labels !== false && (
              <text x={m.x} y={m.y} textAnchor="middle" dominantBaseline="central" fontSize={17} fontWeight={700} fill={INK}>
                {m.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

/** A clock face; the hour hand moves on between the numbers as the minutes pass. */
export function Clock({ spec, className }: { spec: ClockSpec; className?: string }) {
  const hour = ((Math.trunc(spec.hour ?? 12) % 12) + 12) % 12;
  const minute = Math.min(59, Math.max(0, Math.trunc(spec.minute ?? 0)));
  const S = 300, o = S / 2, r = S / 2 - 6;
  const at = (turns: number, len: number) => [
    o + Math.sin(turns * 2 * Math.PI) * len,
    o - Math.cos(turns * 2 * Math.PI) * len,
  ];
  const hourEnd = at((hour + minute / 60) / 12, r * 0.48);
  const minuteEnd = at(minute / 60, r * 0.78);
  return (
    <div className={`rounded-2xl border border-line bg-white p-3 ${className ?? ""}`}>
      <svg viewBox={`0 0 ${S} ${S}`} className="mx-auto w-full max-w-[300px]" role="img" aria-label="Hình đồng hồ">
        <circle cx={o} cy={o} r={r} fill="white" stroke={VIOLET} strokeWidth={4} />
        {Array.from({ length: 60 }, (_, i) => {
          const big = i % 5 === 0;
          const [ax, ay] = at(i / 60, r * (big ? 0.86 : 0.92));
          const [bx, by] = at(i / 60, r * 0.97);
          return <line key={i} x1={ax} y1={ay} x2={bx} y2={by} stroke={INK} strokeWidth={big ? 3 : 1.2} />;
        })}
        {Array.from({ length: 12 }, (_, i) => {
          const [x, y] = at((i + 1) / 12, r * 0.7);
          return (
            <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={r * 0.16} fontWeight={700} fill={INK}>
              {i + 1}
            </text>
          );
        })}
        <line x1={o} y1={o} x2={hourEnd[0]} y2={hourEnd[1]} stroke={INK} strokeWidth={r * 0.07} strokeLinecap="round" />
        <line x1={o} y1={o} x2={minuteEnd[0]} y2={minuteEnd[1]} stroke={MAGENTA} strokeWidth={r * 0.035} strokeLinecap="round" />
        <circle cx={o} cy={o} r={r * 0.05} fill={INK} />
      </svg>
    </div>
  );
}
