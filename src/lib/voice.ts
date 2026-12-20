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

export function stopSpeaking() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  speakingId = null;
  changed();
}

/** Reads a message aloud; reading the same message again stops it. */
export function toggleSpeak(id: string, text: string) {
  if (!window.speechSynthesis) return;
  const again = speakingId === id;
  stopSpeaking();
  if (again) return;
  const u = new SpeechSynthesisUtterance(speakableText(text));
  u.lang = "vi-VN";
  u.rate = 0.9;
  const vi = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("vi"));
  if (vi) u.voice = vi;
  u.onend = u.onerror = () => {
    if (speakingId === id) {
      speakingId = null;
      changed();
    }
  };
  speakingId = id;
  changed();
  window.speechSynthesis.speak(u);
}
