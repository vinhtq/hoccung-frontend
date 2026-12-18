"use client";

import { useCallback, useEffect, useState } from "react";

const KEY = "hc-focus";

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };

function fullscreenElement(): Element | null {
  const d = document as FsDoc;
  return d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
}

export function canFullscreen(): boolean {
  if (typeof document === "undefined") return false;
  const el = document.documentElement as FsEl;
  // Installed as an app (PWA) the page already fills the screen.
  if (window.matchMedia("(display-mode: standalone)").matches) return false;
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
}

export async function enterFullscreen() {
  const el = document.documentElement as FsEl;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
    else await el.webkitRequestFullscreen?.();
  } catch {
    // Refused (no user gesture, iPhone Safari…): focus mode still hides the menus.
  }
}

export async function exitFullscreen() {
  const d = document as FsDoc;
  if (!fullscreenElement()) return;
  try {
    if (d.exitFullscreen) await d.exitFullscreen();
    else await d.webkitExitFullscreen?.();
  } catch {}
}

/** Full screen on its own (homework page): tracks the browser state, Esc included. */
export function useFullscreen() {
  const [on, setOn] = useState(false);
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    setAvailable(canFullscreen());
    const sync = () => setOn(Boolean(fullscreenElement()));
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);
  const toggle = useCallback(() => (on ? exitFullscreen() : enterFullscreen()), [on]);
  return { on, available, toggle };
}

/** Focus mode while practising: no app menu, fewer distractions, full screen where allowed.
 *  Remembered on this device; leaving full screen with Esc also leaves focus mode. */
export function useFocusMode() {
  const [focus, setFocus] = useState(false);
  const fs = useFullscreen();

  useEffect(() => {
    setFocus(localStorage.getItem(KEY) === "1");
  }, []);

  const enter = useCallback(async () => {
    setFocus(true);
    localStorage.setItem(KEY, "1");
    if (canFullscreen()) await enterFullscreen();
  }, []);

  const leave = useCallback(async () => {
    setFocus(false);
    localStorage.removeItem(KEY);
    await exitFullscreen();
  }, []);

  // Esc closes full screen in the browser: treat it as "leave focus mode".
  const [wasFull, setWasFull] = useState(false);
  useEffect(() => {
    if (fs.on) setWasFull(true);
    else if (wasFull) {
      setWasFull(false);
      setFocus(false);
      localStorage.removeItem(KEY);
    }
  }, [fs.on, wasFull]);

  return { focus, enter, leave };
}
