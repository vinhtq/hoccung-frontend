"use client";

// Motion in physics (system prompt, "Visuals" → motion): a small animation the learner can play
// and pause. Fast motion is slowed down so it can be followed; the real period is written under.

import { useEffect, useRef, useState } from "react";

export type MotionSpec = {
  type: "motion";
  kind: "pendulum" | "spring" | "wave" | "circle" | "projectile";
  period?: number;
  amplitude?: number;
  wavelength?: number;
  phase?: number;
  speed?: number;
  height?: number;
  labels?: boolean;
};

const KINDS = ["pendulum", "spring", "wave", "circle", "projectile"];

export function asMotion(spec: unknown): MotionSpec | null {
  const s = spec as MotionSpec | null;
  return s && s.type === "motion" && KINDS.includes(s.kind) ? s : null;
}

const W = 360;
const H = 220;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Seconds on screen for one period: between 1.5 s and 6 s, whatever the real period is. */
export function shownPeriod(real: number): number {
  return clamp(real, 1.5, 6);
}

export function Motion({ spec }: { spec: MotionSpec }) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const last = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) {
      last.current = null;
      return;
    }
    let id = 0;
    const step = (now: number) => {
      if (last.current != null) setT((v) => v + (now - last.current!) / 1000);
      last.current = now;
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [playing]);

  const real = clamp(spec.period ?? 2, 0.01, 100);
  const shown = shownPeriod(real);
  const amp = clamp(spec.amplitude ?? 0.3, 0.05, 0.5);
  const labels = spec.labels !== false;
  const phase = spec.phase ?? 0;
  const angle = (2 * Math.PI * t) / shown + phase;

  return (
    <div className="rounded-2xl border border-line bg-white p-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[420px]" role="img" aria-label="Hình động">
        {spec.kind === "pendulum" && <Pendulum angle={angle} amp={amp} labels={labels} />}
        {spec.kind === "spring" && <Spring angle={angle} amp={amp} labels={labels} />}
        {spec.kind === "wave" && <Wave angle={angle} amp={amp} wavelength={clamp(spec.wavelength ?? 0.5, 0.1, 1)} />}
        {spec.kind === "circle" && <Circle angle={angle} labels={labels} />}
        {spec.kind === "projectile" && (
          <Projectile t={t} speed={clamp(spec.speed ?? 5, 0.5, 50)} height={clamp(spec.height ?? 5, 0.5, 100)} />
        )}
      </svg>
      <div className="mt-2 flex items-center gap-3 text-xs text-sub">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="rounded-full border border-line px-3 py-1 font-bold text-ink"
        >
          {playing ? "⏸ Dừng" : "▶ Chạy"}
        </button>
        <button type="button" onClick={() => setT(0)} className="rounded-full border border-line px-3 py-1 font-bold text-ink">
          ↺ Từ đầu
        </button>
        {spec.kind !== "projectile" && (
          <span>
            Chu kì thật: {fmt(real)} s{shown !== real ? ` · hình chạy ${shown > real ? "chậm" : "nhanh"} lại cho dễ nhìn` : ""}
          </span>
        )}
      </div>
    </div>
  );
}

const fmt = (n: number) => (Math.round(n * 100) / 100).toString().replace(".", ",");
const INK = "#334155";
const ACCENT = "#4F46E5";
const SOFT = "#94A3B8";

function Pendulum({ angle, amp, labels }: { angle: number; amp: number; labels: boolean }) {
  const max = amp * 1.4; // radians, at most ~40°
  const a = max * Math.cos(angle);
  const px = W / 2;
  const py = 20;
  const L = 160;
  const x = px + L * Math.sin(a);
  const y = py + L * Math.cos(a);
  const end = (s: number) => [px + L * Math.sin(s * max), py + L * Math.cos(s * max)];
  const [lx, ly] = end(-1);
  const [rx, ry] = end(1);
  return (
    <g>
      <line x1={px - 50} y1={py} x2={px + 50} y2={py} stroke={INK} strokeWidth={3} />
      <line x1={px} y1={py} x2={px} y2={py + L + 14} stroke={SOFT} strokeDasharray="4 4" />
      <line x1={px} y1={py} x2={x} y2={y} stroke={INK} strokeWidth={2} />
      <circle cx={x} cy={y} r={13} fill={ACCENT} />
      {labels && (
        <g fontSize={11} fill={SOFT} textAnchor="middle">
          <circle cx={lx} cy={ly} r={3} fill={SOFT} />
          <circle cx={rx} cy={ry} r={3} fill={SOFT} />
          <text x={lx} y={ly + 22}>Biên</text>
          <text x={rx} y={ry + 22}>Biên</text>
          <text x={px} y={py + L + 30}>Vị trí cân bằng</text>
        </g>
      )}
    </g>
  );
}

function Spring({ angle, amp, labels }: { angle: number; amp: number; labels: boolean }) {
  const wall = 30;
  const rest = 200;
  const A = amp * 200;
  const x = rest + A * Math.cos(angle);
  const y = 110;
  const coils = 12;
  const pts = Array.from({ length: coils * 2 + 1 }, (_, i) => {
    const px = wall + ((x - 22 - wall) * i) / (coils * 2);
    const py = i === 0 || i === coils * 2 ? y : y + (i % 2 ? -12 : 12);
    return `${px},${py}`;
  }).join(" ");
  return (
    <g>
      <line x1={wall} y1={60} x2={wall} y2={150} stroke={INK} strokeWidth={4} />
      <line x1={wall} y1={136} x2={W - 10} y2={136} stroke={SOFT} />
      <polyline points={pts} fill="none" stroke={INK} strokeWidth={2} />
      <rect x={x - 22} y={y - 22} width={44} height={44} rx={6} fill={ACCENT} />
      {labels && (
        <g fontSize={11} fill={SOFT} textAnchor="middle">
          {[-1, 0, 1].map((s) => (
            <g key={s}>
              <line x1={rest + s * A} y1={150} x2={rest + s * A} y2={158} stroke={SOFT} />
              <text x={rest + s * A} y={174}>{s === 0 ? "O (cân bằng)" : s < 0 ? "−A" : "+A"}</text>
            </g>
          ))}
        </g>
      )}
    </g>
  );
}

function Wave({ angle, amp, wavelength }: { angle: number; amp: number; wavelength: number }) {
  const lam = wavelength * (W - 40);
  const A = amp * 160;
  const pts = Array.from({ length: 121 }, (_, i) => {
    const x = 20 + ((W - 40) * i) / 120;
    const y = 110 - A * Math.sin((2 * Math.PI * (x - 20)) / lam - angle);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  const mx = 20 + lam / 4;
  const my = 110 - A * Math.sin(Math.PI / 2 - angle);
  return (
    <g>
      <line x1={20} y1={110} x2={W - 20} y2={110} stroke={SOFT} strokeDasharray="4 4" />
      <polyline points={pts} fill="none" stroke={ACCENT} strokeWidth={3} />
      <circle cx={mx} cy={my} r={6} fill="#F97316" />
      <g fontSize={11} fill={SOFT}>
        <text x={mx + 10} y={Math.min(200, my + 4)}>một điểm trên dây</text>
        <line x1={20} y1={196} x2={20 + lam} y2={196} stroke={SOFT} />
        <text x={20 + lam / 2} y={212} textAnchor="middle">λ (bước sóng)</text>
      </g>
    </g>
  );
}

function Circle({ angle, labels }: { angle: number; labels: boolean }) {
  const cx = 120;
  const cy = 105;
  const R = 75;
  const x = cx + R * Math.cos(angle);
  const y = cy - R * Math.sin(angle);
  return (
    <g>
      <circle cx={cx} cy={cy} r={R} fill="none" stroke={SOFT} />
      <line x1={cx - R - 20} y1={cy} x2={W - 20} y2={cy} stroke={SOFT} />
      <line x1={cx} y1={cy} x2={x} y2={y} stroke={INK} strokeWidth={2} />
      <line x1={x} y1={y} x2={x} y2={cy} stroke="#F97316" strokeDasharray="3 3" />
      <circle cx={x} cy={y} r={9} fill={ACCENT} />
      <circle cx={x} cy={cy} r={6} fill="#F97316" />
      {labels && (
        <g fontSize={11} fill={SOFT}>
          <text x={cx + 6} y={cy + 16}>O</text>
          <text x={W - 150} y={cy - 60}>Điểm tròn: chuyển động tròn đều</text>
          <text x={W - 150} y={cy - 44} fill="#F97316">Bóng trên trục x: dao động điều hòa</text>
        </g>
      )}
    </g>
  );
}

function Projectile({ t, speed, height }: { t: number; speed: number; height: number }) {
  const g = 9.8;
  const fall = Math.sqrt((2 * height) / g);
  const range = speed * fall;
  const scale = Math.min((W - 60) / Math.max(range, 0.1), 150 / height);
  const shown = 2.5; // seconds on screen for the whole flight
  const tt = ((t % (shown + 0.8)) / shown) * fall;
  const real = Math.min(tt, fall);
  const x0 = 30;
  const y0 = 30;
  const X = (x: number) => x0 + x * scale;
  const Y = (y: number) => y0 + (height - y) * scale;
  const pts = Array.from({ length: 41 }, (_, i) => {
    const s = (fall * i) / 40;
    return `${X(speed * s).toFixed(1)},${Y(height - (g * s * s) / 2).toFixed(1)}`;
  }).join(" ");
  return (
    <g>
      <line x1={x0 - 10} y1={Y(0)} x2={W - 10} y2={Y(0)} stroke={INK} strokeWidth={2} />
      <line x1={x0} y1={Y(height)} x2={x0} y2={Y(0)} stroke={SOFT} strokeDasharray="4 4" />
      <polyline points={pts} fill="none" stroke={SOFT} strokeDasharray="4 4" />
      <circle cx={X(speed * real)} cy={Y(height - (g * real * real) / 2)} r={8} fill={ACCENT} />
      <g fontSize={11} fill={SOFT}>
        <text x={x0 + 6} y={Y(height / 2)}>h = {fmt(height)} m</text>
        <text x={X(range) - 40} y={Y(0) + 16}>L ≈ {fmt(range)} m</text>
        <text x={x0 + 6} y={Y(height) - 8}>v₀ = {fmt(speed)} m/s</text>
      </g>
    </g>
  );
}
