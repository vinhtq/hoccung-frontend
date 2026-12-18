"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

/** The Học cùng character's moods. Each is a transparent animated AVIF (WebP fallback) in /public/mascot,
 *  rendered in Blender (source: ai-tutor/mascot/hoccung-mascot.blend), 240×240, 30 fps. */
export type Mood = "idle" | "chao" | "dang-nghi" | "dang-noi" | "vui-mung" | "dong-vien" | "buon-ngu" | "ngu";

/** Clips that play once, how long they last and what comes after. The rest loop. */
const ONE_SHOT: Partial<Record<Mood, { ms: number; then: Mood }>> = {
  chao: { ms: 3000, then: "idle" },
  "vui-mung": { ms: 3000, then: "idle" },
  "dong-vien": { ms: 3000, then: "idle" },
  "buon-ngu": { ms: 4030, then: "ngu" },
};

const LABEL: Record<Mood, string> = {
  idle: "Học cùng",
  chao: "Học cùng vẫy tay chào",
  "dang-nghi": "Học cùng đang suy nghĩ",
  "dang-noi": "Học cùng đang trả lời",
  "vui-mung": "Học cùng vui mừng",
  "dong-vien": "Học cùng động viên bạn",
  "buon-ngu": "Học cùng buồn ngủ",
  ngu: "Học cùng đang ngủ",
};

// Animated AVIF is less than half the size of WebP; browsers that can't decode it
// (Safari before 16) get the WebP files.
const AVIF_1PX =
  "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAGGbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAACxpbG9jAAAAAEQAAAIAAQAAAAEAAAHCAAAAIQACAAAAAQAAAa4AAAAUAAAAQmlpbmYAAAAAAAIAAAAaaW5mZQIAAAAAAQAAYXYwMUNvbG9yAAAAABppbmZlAgAAAAACAABhdjAxQWxwaGEAAAAAGmlyZWYAAAAAAAAADmF1eGwAAgABAAEAAADDaXBycAAAAJ1pcGNvAAAAFGlzcGUAAAAAAAAAAQAAAAEAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAAA5waXhpAAAAAAEIAAAADGF2MUOBABwAAAAAOGF1eEMAAAAAdXJuOm1wZWc6bXBlZ0I6Y2ljcDpzeXN0ZW1zOmF1eGlsaWFyeTphbHBoYQAAAAAeaXBtYQAAAAAAAAACAAEEAQKDBAACBAEFhgcAAAA9bWRhdBIACgQYAAYVMgoYACihAAIhHctgEgAKCBgABogIaDQgMhMZR4eGIYeeeeaAAACQQMkcYUK+";
let ext: Promise<"avif" | "webp"> | null = null;
function format() {
  ext ??= new Promise((resolve) => {
    const probe = new Image();
    probe.onload = () => resolve(probe.width > 0 ? "avif" : "webp");
    probe.onerror = () => resolve("webp");
    probe.src = AVIF_1PX;
  });
  return ext;
}

// Each clip is fetched once; every play gets its own object URL so the animation restarts
// from the first frame (the same URL would keep playing where the browser left it).
const clips = new Map<Mood, Promise<Blob>>();
function load(m: Mood): Promise<Blob> {
  let p = clips.get(m);
  if (!p) {
    p = format().then((e) => fetch(`/mascot/${m}.${e}`)).then((r) => {
      if (!r.ok) throw new Error(`mascot ${m}: ${r.status}`);
      return r.blob();
    });
    p.catch(() => clips.delete(m));
    clips.set(m, p);
  }
  return p;
}

/** Fetch clips ahead of time so the switch is instant (e.g. "đang nghĩ" before sending). */
export function preloadMascot(...moods: Mood[]) {
  for (const m of moods) void load(m).catch(() => undefined);
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(q.matches);
    const on = () => setReduced(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return reduced;
}

/**
 * The live Học cùng character. `mood` says what he should be doing; bump `cue` to replay a
 * one-shot mood (e.g. a second "vui-mung"). One-shots fall back to `then`, or to `mood`
 * when that is a loop. Tapping him makes him cheer (or wakes him up). With reduced motion
 * the still poster is shown.
 */
export function Mascot({
  mood = "idle",
  cue = 0,
  size,
  tappable = true,
  className,
}: {
  mood?: Mood;
  cue?: number;
  /** Pixels; leave out to size it with className (e.g. responsive h-/w- classes). */
  size?: number;
  tappable?: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [src, setSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState<Mood>(mood);
  const [tap, setTap] = useState<{ mood: Mood; n: number } | null>(null);
  const wanted = useRef(mood);
  wanted.current = mood;
  const current = useRef<string | null>(null);

  useEffect(() => {
    if (reduced) return;
    let alive = true;
    let timer: number | undefined;
    const play = (m: Mood) => {
      load(m).then(
        (blob) => {
          if (!alive) return;
          const url = URL.createObjectURL(blob);
          const old = current.current;
          current.current = url;
          setSrc(url);
          setPlaying(m);
          if (old) window.setTimeout(() => URL.revokeObjectURL(old), 1000);
          const one = ONE_SHOT[m];
          if (one) {
            const back = wanted.current !== m && !ONE_SHOT[wanted.current] ? wanted.current : one.then;
            timer = window.setTimeout(() => play(back), one.ms);
          }
        },
        () => undefined,
      );
    };
    play(tap ? tap.mood : mood);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [mood, cue, tap, reduced]);

  // A new mood from the page wins over a tap.
  useEffect(() => setTap(null), [mood, cue]);

  useEffect(
    () => () => {
      if (current.current) URL.revokeObjectURL(current.current);
    },
    [],
  );

  const label = LABEL[reduced ? mood : playing];
  const img = (
    // A plain <img>: next/image would re-encode the animation.
    <img
      src={reduced || !src ? "/mascot/poster.png" : src}
      alt={label}
      width={size ?? 240}
      height={size ?? 240}
      draggable={false}
      className="pointer-events-none h-full w-full select-none"
    />
  );
  const box = size ? { width: size, height: size } : undefined;
  if (!tappable) {
    return (
      <span className={cn("inline-block shrink-0", className)} style={box}>
        {img}
      </span>
    );
  }
  return (
    <button
      type="button"
      title="Chạm vào Học cùng"
      onClick={() =>
        setTap((t) => ({
          mood: playing === "ngu" || playing === "buon-ngu" ? "chao" : (t?.n ?? 0) % 2 ? "chao" : "vui-mung",
          n: (t?.n ?? 0) + 1,
        }))
      }
      className={cn("inline-block shrink-0 rounded-full transition active:scale-95", className)}
      style={box}
    >
      {img}
    </button>
  );
}
