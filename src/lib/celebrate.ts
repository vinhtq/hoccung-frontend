// Rewards for right answers: pages call celebrate(reward); the RewardLayer in the learner header shows
// the confetti, the "+1 ⭐" and a new sticker, and plays a short chime. Only when reward.fun is on
// (lớp 1–5 by default; a parent can change it).

import type { Reward } from "@/lib/api";

const EVENT = "hoccung:reward";
const SOUND_KEY = "hoccung.sound";

export function celebrate(reward: Reward | null | undefined) {
  if (!reward || typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<Reward>(EVENT, { detail: reward }));
}

export function onReward(fn: (r: Reward) => void): () => void {
  const listener = (e: Event) => fn((e as CustomEvent<Reward>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

export function soundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    /* private mode: the choice lasts for this page only */
  }
}

let audio: AudioContext | null = null;

/** A soft two-note chime made with Web Audio: no sound file to download. A sticker gets three notes. */
export function chime(big = false) {
  if (!soundOn()) return;
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    if (ctx.state === "suspended") void ctx.resume();
    const notes = big ? [784, 988, 1319] : [880, 1319]; // G5 B5 E6 / A5 E6
    notes.forEach((freq, i) => {
      const at = ctx.currentTime + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.18, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.5);
    });
  } catch {
    /* no audio on this device */
  }
}
