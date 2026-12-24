// Voice in the AI chat with the browser's own speech services (Web Speech API): speak a question
// instead of typing it, and hear an answer read aloud. Free; Chrome, Edge and Safari support
// recognition, every current browser reads aloud. Firefox has no recognition: the mic hides.

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
};

type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const canListen = () => recognitionCtor() !== null;

/** Listens in Vietnamese; `onWords` gets everything heard so far. Returns a stop function. */
export function listen(onWords: (words: string) => void, onEnd: (error?: string) => void): () => void {
  const Ctor = recognitionCtor();
  if (!Ctor) {
    onEnd("unsupported");
    return () => {};
  }
  stopSpeaking();
  const r = new Ctor();
  r.lang = "vi-VN";
  r.interimResults = true;
  r.continuous = false;
  r.onresult = (e) => {
    let words = "";
    for (let i = 0; i < e.results.length; i++) words += e.results[i][0].transcript;
    onWords(words.trim());
  };
  let failed: string | undefined;
  r.onerror = (e) => {
    failed = e.error;
  };
  r.onend = () => onEnd(failed);
  r.start();
  return () => r.stop();
}

/** A tutor message as it should sound: no drawing specs, Markdown marks or LaTeX commands. */
export function speakableText(md: string): string {
  let t = md.replace(/```[\s\S]*?```/g, " ");
  // Emoji are for the eyes: a voice would read ⭐ as "ngôi sao".
  t = t.replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u{1F1E6}-\u{1F1FF}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}\u{E0020}-\u{E007F}]/gu, "");
  t = t.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1 phần $2");
  t = t.replace(/\\sqrt\{([^{}]*)\}/g, "căn bậc hai của $1");
  const words: [string, string][] = [
    ["\\times", " nhân "],
    ["\\cdot", " nhân "],
    ["\\div", " chia "],
    ["\\le", " nhỏ hơn hoặc bằng "],
    ["\\ge", " lớn hơn hoặc bằng "],
    ["\\neq", " khác "],
    ["\\pi", " pi "],
    ["\\Rightarrow", ", vậy "],
    ["\\%", " phần trăm"],
  ];
  for (const [k, v] of words) t = t.split(k).join(v);
  t = t.replace(/\^\{?2\}?/g, " bình phương").replace(/\^\{?3\}?/g, " lập phương");
  t = t.replace(/\\[a-zA-Z]+/g, " ").replace(/[$*_#`>{}|\\]/g, " ");
  t = t.replace(/(\d)\s*-\s*(\d)/g, "$1 trừ $2").replace(/(\d)\s*\+\s*(\d)/g, "$1 cộng $2");
  t = t.replace(/^\s*[-•]\s+/gm, "");
  return t.replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
}

let speakingId: string | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

export const speaking = () => speakingId;
export function onSpeakingChange(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

let audio: HTMLAudioElement | null = null;
let loading: AbortController | null = null;

export function stopSpeaking() {
  if (typeof window === "undefined") return;
  loading?.abort();
  loading = null;
  if (audio) {
    audio.pause();
    audio = null;
  }
  window.speechSynthesis?.cancel();
  speakingId = null;
  changed();
}

const VI_MARKS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const VI_SYLLABLE = /^(ngh|ng|nh|ch|gh|gi|kh|ph|qu|th|tr|[bcdghklmnpqrstvx])?[aeiouy]{1,3}(ch|ng|nh|[cmnpt])?$/;
// Small English words that are not also plain Vietnamese words ("to", "do", "in", "con" are).
const EN_SMALL = new Set(
  "the a is are am was it he she we you i my his her this that and of on at be go yes not".split(" "),
);
const WORD = /[A-Za-zÀ-ỹđĐ]/;

/** Splits text into [lang, text] parts so each is read by a voice of its language. Words with
 * Vietnamese marks are Vietnamese. In a stretch of unmarked words, English starts at the first
 * word that cannot be a Vietnamese syllable ("grass") or is a small English word ("the"), and runs
 * to the last such word plus unmarked words after it up to a punctuation mark. Same rules as the
 * iPad app (lib/util/voice.dart). */
export function speechParts(text: string): ["vi" | "en", string][] {
  const tokens = text.match(/[A-Za-zÀ-ỹđĐ']+|[^A-Za-zÀ-ỹđĐ']+/g) ?? [];
  const kind = (w: string) => {
    const l = w.toLowerCase();
    if (VI_MARKS.test(l)) return "vi";
    if (EN_SMALL.has(l) || !VI_SYLLABLE.test(l.replace(/'/g, ""))) return "en";
    return "?";
  };
  const kinds = tokens.map((t) => (WORD.test(t) ? kind(t) : ""));
  const english = tokens.map(() => false);
  let i = 0;
  while (i < tokens.length) {
    if (kinds[i] !== "en") {
      i++;
      continue;
    }
    let end = i;
    for (let j = i + 1; j < tokens.length && kinds[j] !== "vi"; j++) if (kinds[j] === "en") end = j;
    for (let j = end + 1; j < tokens.length && kinds[j] !== "vi"; j++) {
      if (kinds[j] === "" && /[.,;:!?\n]/.test(tokens[j])) break;
      if (kinds[j] === "?") end = j;
    }
    for (let k = i; k <= end; k++) english[k] = true;
    i = end + 1;
  }
  const parts: ["vi" | "en", string][] = [];
  tokens.forEach((t, k) => {
    const lang = kinds[k] === "" ? (parts.at(-1)?.[0] ?? "vi") : english[k] ? "en" : "vi";
    const last = parts.at(-1);
    if (last && last[0] === lang) last[1] += t;
    else parts.push([lang, t]);
  });
  return parts.filter((p) => /[A-Za-zÀ-ỹđĐ0-9]/.test(p[1])).map(([l, t]) => [l, t.trim()]);
}

/** The most natural voice the browser has for "vi" or "en": Edge's "Natural"/"Online" voices
 * and Google's sound far less robotic than the system ones. */
function bestVoice(lang: "vi" | "en"): SpeechSynthesisVoice | undefined {
  const mine = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang));
  const rank = (v: SpeechSynthesisVoice) =>
    (/natural|online|neural/i.test(v.name) ? 0 : /google|premium|enhanced/i.test(v.name) ? 2 : 4) +
    (lang === "en" && !v.lang.toLowerCase().replace("_", "-").startsWith("en-us") ? 1 : 0);
  return mine.sort((a, b) => rank(a) - rank(b))[0];
}

// Server voice (POST /v1/speech): the young "marin" voice chosen for the app, the same voice for
// the whole message, English read by a native speaker. Audio already fetched is kept for the page.
const serverAudio = new Map<string, string>();
const SILENCE =
  "data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";
let serverOff = false; // the daily server reads are used up: the device voice until the page reloads

async function fetchVoice(parts: ["vi" | "en", string][], signal: AbortSignal): Promise<string | null> {
  const key = JSON.stringify(parts);
  const hit = serverAudio.get(key);
  if (hit) return hit;
  if (serverOff) return null;
  try {
    const res = await fetch("/api/v1/speech", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parts: parts.map(([lang, text]) => ({ lang, text })) }),
      credentials: "same-origin",
      signal,
    });
    if (res.status === 429) serverOff = true;
    if (!res.ok) return null;
    const url = URL.createObjectURL(await res.blob());
    serverAudio.set(key, url);
    return url;
  } catch {
    return null;
  }
}

/** Reads a message aloud; reading the same message again stops it. The server voice first; the
 * browser's own voice when it is not available. */
export function toggleSpeak(id: string, text: string) {
  const again = speakingId === id;
  stopSpeaking();
  if (again) return;
  const parts = speechParts(speakableText(text));
  if (!parts.length) return;
  speakingId = id;
  changed();
  const ctrl = new AbortController();
  loading = ctrl;
  // Made and started inside the tap: Safari only lets an element that a tap started play sound.
  const a = new Audio(SILENCE);
  audio = a;
  a.play().catch(() => {});
  const fallBack = () => {
    if (audio !== a) return;
    audio = null;
    deviceSpeak(id, parts);
  };
  void fetchVoice(parts, ctrl.signal).then((url) => {
    if (ctrl.signal.aborted || speakingId !== id || audio !== a) return;
    loading = null;
    if (!url) return fallBack();
    a.onended = () => {
      if (audio === a) audio = null;
      if (speakingId === id) {
        speakingId = null;
        changed();
      }
    };
    a.onerror = fallBack;
    a.src = url;
    a.play().catch(fallBack);
  });
}

function deviceSpeak(id: string, parts: ["vi" | "en", string][]) {
  if (!window.speechSynthesis) {
    if (speakingId === id) {
      speakingId = null;
      changed();
    }
    return;
  }
  parts.forEach(([lang, part], n) => {
    const u = new SpeechSynthesisUtterance(part);
    u.lang = lang === "en" ? "en-US" : "vi-VN";
    u.rate = 1; // the voice's own pace: slower sounds choppy
    const voice = bestVoice(lang);
    if (voice) u.voice = voice;
    if (n === parts.length - 1) {
      u.onend = u.onerror = () => {
        if (speakingId === id) {
          speakingId = null;
          changed();
        }
      };
    }
    window.speechSynthesis.speak(u);
  });
}
