"use client";

import { ChevronDown, Mic, Square, Trash2, Volume2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { goalOf, RichText, suggestionsOf } from "@/components/chat/rich-text";
import { LearnerHeader } from "@/components/learn/learner-header";
import { Mascot, type Mood, preloadMascot } from "@/components/mascot";
import { celebrate } from "@/lib/celebrate";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import {
  ApiError,
  api,
  CHAT_PAGE,
  type Budget,
  type ChatMessage,
  type Conversation,
  errorText,
  type TodaySuggestion,
  type Profile,
  type StreamEvent,
  type Subject,
  subjectsFor,
  streamMessage,
  streamOpening,
  subjectById,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { useLearner } from "@/lib/use-learner";
import { canListen, listen, onSpeakingChange, speaking, stopSpeaking, toggleSpeak } from "@/lib/voice";

type ToolState = { name: string; label: string; status: "running" | "done"; output?: string };
type LiveMessage = ChatMessage & { live?: boolean; toolStates?: ToolState[] };

// Phiên học · Desktop 1440 / iPad (Penpot "App · Học sinh"): subjects and history on the left,
// the conversation in the middle, the daily AI-turn meter in the header (states 13–15).
export default function LearnPage() {
  const { me, profile } = useLearner();
  const [budget, setBudget] = useState<Budget | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [moreChats, setMoreChats] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [active, setActive] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState<{ returning: boolean; suggestions: TodaySuggestion[] } | null>(null);
  const router = useRouter();
  // Speaking instead of typing: the words heard so far go after what was already in the box.
  const [listening, setListening] = useState(false);
  const [micOk, setMicOk] = useState(false);
  const stopMic = useRef<(() => void) | null>(null);
  const voiceRun = useRef(0); // which listening run may still write into the box
  useEffect(() => {
    setMicOk(canListen());
    return () => {
      stopMic.current?.();
      stopSpeaking();
    };
  }, []);
  const bottom = useRef<HTMLDivElement>(null);
  // The learner has not answered the tutor for a while: the mascot offers help (no AI call).
  const [nudge, setNudge] = useState(false);
  // The character beside the composer: waves when a session opens, thinks while the answer is
  // on its way, talks while it streams in, dozes off after 2 idle minutes or when out of turns.
  const [mood, setMood] = useState<Mood>("idle");
  const [cue, setCue] = useState(0);
  const act = useCallback((m: Mood) => {
    setMood(m);
    setCue((c) => c + 1);
  }, []);
  const asleep = mood === "buon-ngu" || mood === "ngu";
  // Primary learners: the character says a few words (a cheer for a right answer, the streak).
  const fun = profile ? (profile.fun_effects ?? profile.school_level === "primary") : false;
  const [say, setSay] = useState<string | null>(null);
  useEffect(() => {
    if (!say) return;
    const t = window.setTimeout(() => setSay(null), 3500);
    return () => window.clearTimeout(t);
  }, [say]);
  useEffect(() => {
    if (!fun) return;
    api.funToday().then(
      (t) => {
        const left = t.quests.filter((q) => !q.done).length;
        if (t.streak > 1) setSay(`🔥 ${t.streak} ngày liên tiếp rồi! Cố lên nhé!`);
        else if (left) setSay(`Hôm nay còn ${left} nhiệm vụ nho nhỏ đó!`);
      },
      () => {},
    );
  }, [fun]);

  useEffect(() => preloadMascot("idle", "chao", "dang-nghi", "dang-noi", "vui-mung"), []);

  useEffect(() => {
    if (budget?.tier === null) act("buon-ngu");
  }, [budget?.tier, act]);

  useEffect(() => {
    if (!active || sending || asleep) return;
    const t = window.setTimeout(() => act("buon-ngu"), 120_000);
    return () => window.clearTimeout(t);
  }, [active, sending, asleep, text, messages.length, act]);

  const loadSide = useCallback(async () => {
    const [b, list] = await Promise.all([api.budget(), api.conversations()]);
    setBudget(b);
    setConversations(list);
    setMoreChats(list.length >= CHAT_PAGE);
  }, []);

  // The next page of recent chats, older than the last one shown.
  const loadMoreChats = async () => {
    const last = conversations.at(-1)?.updated_at;
    if (!last || loadingMore) return;
    setLoadingMore(true);
    try {
      const more = await api.conversations(last);
      setConversations((c) => [...c, ...more.filter((m) => !c.some((x) => x.id === m.id))]);
      setMoreChats(more.length >= CHAT_PAGE);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoadingMore(false);
    }
  };

  const deleteChat = async (c: Conversation) => {
    if (!window.confirm(`Xoá phiên trò chuyện này?\n${c.title ?? subjectById(c.subject, profile).name}`)) return;
    try {
      await api.deleteConversation(c.id);
      setConversations((list) => list.filter((x) => x.id !== c.id));
      if (active?.id === c.id) {
        setActive(null);
        setMessages([]);
      }
    } catch (e) {
      setError(errorText(e));
    }
  };

  useEffect(() => {
    if (profile) void loadSide().catch((e) => setError(errorText(e)));
    // What to do today: nice to have, so a failure here is not shown.
    if (profile) api.today().then(setToday, () => {});
  }, [profile, loadSide]);

  // "Hỏi Học cùng" from a practice or homework question opens its chat here: /hoc?c=<id>
  useEffect(() => {
    if (!profile) return;
    const id = new URLSearchParams(window.location.search).get("c");
    if (!id) return;
    window.history.replaceState(null, "", "/hoc");
    api.conversation(id).then(
      ({ messages: list, ...conv }) => {
        setActive(conv);
        setMessages(list);
        setConversations((c) => (c.some((x) => x.id === conv.id) ? c : [conv, ...c]));
        // Opened from a question: the tutor starts from the learner's own attempt.
        if (list.length === 0) void opening(conv);
      },
      (e) => setError(errorText(e)),
    );
  }, [profile]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, nudge]);

  useEffect(() => {
    setNudge(false);
    const last = messages.at(-1);
    if (!active || sending || listening || text.trim() || !last || last.role !== "assistant" || last.live) return;
    const t = window.setTimeout(() => setNudge(true), 40_000);
    return () => window.clearTimeout(t);
  }, [active, sending, listening, text, messages]);

  async function open(conv: Conversation) {
    setError(null);
    setActive(conv);
    act("chao");
    const detail = await api.conversation(conv.id);
    setMessages(detail.messages);
  }

  /** A new session; `open`: the tutor speaks first (otherwise the caller sends the first message). */
  async function startSubject(subject: Subject, open = true) {
    setError(null);
    const conv = await api.createConversation(subject);
    setActive(conv);
    setMessages([]);
    act("chao");
    setConversations((c) => [conv, ...c]);
    if (open) void opening(conv);
    return conv;
  }

  /** A "today" suggestion: open the homework, or start a session that opens with the request. */
  async function takeSuggestion(s: TodaySuggestion) {
    if (s.homework_id) return router.push(`/bai-tap/${s.homework_id}`);
    try {
      const conv = await startSubject(s.subject, !s.prompt);
      if (s.prompt) void send(undefined, s.prompt, conv);
    } catch (err) {
      setError(errorText(err));
    }
  }

  function toggleMic() {
    if (listening) return stopMic.current?.();
    const before = text.trim();
    const run = ++voiceRun.current;
    setListening(true);
    setError(null);
    if (asleep) act("chao");
    stopMic.current = listen(
      // Words heard after the message was sent are dropped, or they would come back into the box.
      (words) => {
        if (run === voiceRun.current) setText([before, words].filter(Boolean).join(" "));
      },
      (err) => {
        setListening(false);
        stopMic.current = null;
        if (err === "not-allowed" || err === "service-not-allowed")
          setError("Chưa dùng được micro. Nhờ phụ huynh cho phép trình duyệt dùng micro nhé.");
      },
    );
  }

  async function send(e?: React.FormEvent, typed?: string, conv: Conversation | null = active) {
    e?.preventDefault();
    const value = (typed ?? text).trim();
    if (!value || !conv || sending) return;
    voiceRun.current++;
    stopMic.current?.();
    setSending(true);
    setError(null);
    setText("");
    const now = new Date().toISOString();
    const userMsg: LiveMessage = {
      id: `local-${now}`,
      role: "user",
      content: value,
      tools: [],
      tier: null,
      reported_wrong: false,
      created_at: now,
    };
    const reply: LiveMessage = { ...userMsg, id: `live-${now}`, role: "assistant", content: "", live: true, toolStates: [] };
    setMessages((m) => [...m, userMsg, reply]);
    const unsent = await runReply((on) => streamMessage(conv.id, value, on), reply.id);
    if (unsent) {
      // It never reached the server (already tried 3 times): keep the words in the box to send again.
      setMessages((m) => m.filter((x) => x.id !== userMsg.id));
      setText((t) => t || value);
      return;
    }
    if (!conv.title) setConversations((list) => list.map((c) => (c.id === conv.id ? { ...c, title: value.slice(0, 80) } : c)));
  }

  /** The tutor speaks first in a new session (backend coach.py): no turn of the learner's is used. */
  async function opening(conv: Conversation) {
    setSending(true);
    setError(null);
    const now = new Date().toISOString();
    const reply: LiveMessage = {
      id: `live-${now}`,
      role: "assistant",
      content: "",
      tools: [],
      tier: null,
      reported_wrong: false,
      created_at: now,
      live: true,
      toolStates: [],
    };
    setMessages((m) => [...m, reply]);
    await runReply((on) => streamOpening(conv.id, on), reply.id);
  }

  /** Shows a streamed tutor reply as it arrives. */
  /** Returns true when the message never reached the server (network, after the retries). */
  async function runReply(
    stream: (on: (e: StreamEvent) => void) => Promise<void>,
    replyId: string,
  ): Promise<boolean> {
    setNudge(false);
    act("dang-nghi");
    let talkingSince = 0;
    let finished = false;
    let rewarded = false;
    const patch = (fn: (m: LiveMessage) => LiveMessage) =>
      setMessages((list) => list.map((m) => (m.id === replyId || (m.live && m.role === "assistant") ? fn(m) : m)));

    try {
      await stream((ev) => {
        if (ev.type === "start") patch((m) => ({ ...m, tier: ev.tier }));
        else if (ev.type === "delta") {
          if (!talkingSince) {
            talkingSince = Date.now();
            act("dang-noi");
          }
          patch((m) => ({ ...m, content: m.content + ev.text }));
        }
        else if (ev.type === "tool")
          patch((m) => {
            const others = (m.toolStates ?? []).filter((t) => !(t.name === ev.name && t.status === "running"));
            return { ...m, toolStates: [...others, { name: ev.name, label: ev.label, status: ev.status, output: ev.output }] };
          });
        else if (ev.type === "reward") {
          rewarded = ev.fun;
          celebrate(ev);
        } else if (ev.type === "done") {
          finished = true;
          patch((m) => ({
            ...m,
            id: ev.message_id,
            live: false,
            tools: (m.toolStates ?? []).filter((t) => t.status === "done").map((t) => ({ name: t.name, output: t.output ?? "" })),
          }));
          setBudget(ev.budget);
          // Short answers arrive at once: let him talk for a moment before going quiet.
          const left = talkingSince ? 1500 - (Date.now() - talkingSince) : 0;
          if (rewarded) {
            act("vui-mung"); // a right answer: he cheers
            setSay(CHEERS[Math.floor(Math.random() * CHEERS.length)]);
          }
          else if (left > 0) window.setTimeout(() => setMood((m) => (m === "dang-noi" ? "idle" : m)), left);
          else act("idle");
        } else if (ev.type === "error") {
          finished = true;
          act("idle");
          setError(errorText(new ApiError(503, ev.code)));
          setMessages((list) => list.filter((m) => !m.live));
        }
      });
      if (!finished) {
        // Nothing came (the session had already started, or no AI turns are left).
        act("idle");
        setMessages((list) => list.filter((m) => !m.live));
      }
    } catch (err) {
      setError(errorText(err));
      setMessages((list) => list.filter((m) => !m.live));
      act("idle");
      if (err instanceof ApiError && err.code === "out_of_ai_turns") void api.budget().then(setBudget);
      return err instanceof ApiError && ["network", "timeout", "server_unreachable"].includes(err.code);
    } finally {
      setSending(false);
    }
    return false;
  }

  if (!me || !profile) return <div className="min-h-dvh" />;
  const subject = active ? subjectById(active.subject, profile) : null;

  return (
    <div className="flex h-dvh flex-col">
      <LearnerHeader profile={profile}>
        {subject && (
          <span className="rounded-full px-3 py-1 text-sm font-bold" style={{ color: subject.color, background: subject.bg }}>
            {subject.name}
          </span>
        )}
        {budget && <TurnMeter budget={budget} />}
      </LearnerHeader>

      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-[280px] shrink-0 flex-col gap-5 overflow-y-auto border-r border-line bg-white p-4 md:flex">
          <div>
            <div className="mb-2 px-1 text-xs font-bold tracking-wide text-sub uppercase">Bắt đầu phiên mới</div>
            <div className="grid grid-cols-2 gap-2">
              {subjectsFor(profile).map((s) => (
                <button
                  key={s.id}
                  onClick={() => startSubject(s.id)}
                  className="rounded-xl px-3 py-2.5 text-left text-sm font-bold transition hover:brightness-95"
                  style={{ background: s.bg, color: s.color }}
                >
                  <span className="mr-1.5">{s.icon}</span>
                  {s.name}
                </button>
              ))}
            </div>
          </div>
          <div className="min-h-0 overflow-y-auto">
            <div className="mb-2 px-1 text-xs font-bold tracking-wide text-sub uppercase">Phiên gần đây</div>
            {conversations.length === 0 && <p className="px-1 text-sm text-sub">Chưa có phiên học nào.</p>}
            <ul className="space-y-1">
              {conversations.map((c) => (
                <li
                  key={c.id}
                  className={cn(
                    "group flex items-center rounded-lg hover:bg-violet-50",
                    active?.id === c.id && "bg-violet-50",
                  )}
                >
                  <button
                    onClick={() => open(c)}
                    className={cn(
                      "min-w-0 flex-1 truncate px-3 py-2 text-left text-sm",
                      active?.id === c.id && "font-semibold text-violet",
                    )}
                  >
                    <span style={{ color: subjectById(c.subject).color }}>{subjectById(c.subject).icon}</span>{" "}
                    {c.title ?? `${subjectById(c.subject, profile).name} · phiên mới`}
                  </button>
                  <button
                    onClick={() => void deleteChat(c)}
                    title="Xoá phiên này"
                    aria-label="Xoá phiên này"
                    className="mr-1 shrink-0 rounded-md p-1.5 text-sub opacity-60 hover:bg-white hover:text-red-700 group-hover:opacity-100"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            {moreChats && (
              <button
                onClick={() => void loadMoreChats()}
                disabled={loadingMore}
                className="mt-1 inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-violet hover:bg-violet-50 disabled:opacity-50"
              >
                <ChevronDown className="size-4" />
                {loadingMore ? "Đang tải…" : "Xem thêm"}
              </button>
            )}
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          {!active ? (
            <PickSubject learner={profile} onPick={startSubject} today={today} onSuggestion={takeSuggestion} />
          ) : (
            <>
              <GoalBar
                goal={currentGoal(messages)}
                onEnd={
                  messages.some((m) => m.role === "user") && !sending
                    ? () => void send(undefined, END_SESSION)
                    : undefined
                }
              />
              <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
                <div className="mx-auto max-w-[760px] space-y-5">
                  {messages.length === 0 && (
                    <div className="rounded-[20px] border border-line bg-white p-6 text-sub">
                      {active.item_id
                        ? `Mình đã xem câu bạn vừa làm và các câu trả lời của bạn. Bạn chưa hiểu chỗ nào? Ví dụ: "Bước đầu tiên làm thế nào?"`
                        : `Chào ${profile.display_name}! Hôm nay mình học gì môn ${subject?.name}? Bạn có thể gửi một bài tập, hoặc hỏi điều bạn chưa hiểu.`}
                    </div>
                  )}
                  {messages.map((m) => (
                    <MessageBubble key={m.id} m={m} />
                  ))}
                  {!sending && messages.length > 0 && messages.at(-1)!.role === "assistant" && (
                    <div className="flex flex-wrap gap-2 pl-[52px]">
                      {suggestionsOf(messages.at(-1)!.content).map((s) => (
                        <button
                          key={s}
                          onClick={() => void send(undefined, s)}
                          className="rounded-full border border-violet-100 bg-violet-50 px-4 py-2 text-sm font-semibold text-violet transition hover:brightness-95"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                  {nudge && !sending && <Nudge onAsk={(a) => void send(undefined, a)} />}
                  <div ref={bottom} />
                </div>
              </div>
              <div className="border-t border-line bg-white px-4 py-3 sm:px-8">
                <div className="mx-auto max-w-[760px]">
                  {error && (
                    <Notice tone={error.includes("hết lượt") ? "warn" : "bad"} className="mb-3">
                      {error}
                    </Notice>
                  )}
                  {budget?.tier === "saver" && !error && (
                    <p className="mb-2 text-xs text-sub">
                      Đã dùng hết lượt AI đầy đủ hôm nay. Học cùng vẫn giúp bạn, câu trả lời sẽ ngắn hơn.
                    </p>
                  )}
                  <form onSubmit={send} className="flex items-end gap-3">
                    <div className="relative shrink-0">
                      {fun && say && (
                        <div
                          role="status"
                          className="hc-pop absolute bottom-full left-2 z-10 mb-2 w-max max-w-[240px] rounded-2xl rounded-bl-md bg-amber-50 px-3 py-1.5 text-sm font-bold text-amber-800 shadow ring-1 ring-amber-200"
                        >
                          {say}
                        </div>
                      )}
                      <Mascot mood={mood} cue={cue} className="-my-1 h-[60px] w-[60px] sm:-my-2 sm:h-[88px] sm:w-[88px]" />
                    </div>
                    <textarea
                      value={text}
                      onChange={(e) => {
                        setText(e.target.value);
                        if (asleep && budget?.tier !== null) act("chao");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          void send();
                        }
                      }}
                      rows={1}
                      maxLength={4000}
                      placeholder={listening ? "Học cùng đang nghe bạn nói…" : micOk ? "Hỏi Học cùng… hoặc bấm micro để nói" : "Hỏi Học cùng…"}
                      disabled={budget?.tier === null}
                      className="max-h-40 min-h-12 flex-1 resize-none rounded-2xl border border-line bg-bg px-4 py-3 text-[15px] focus:border-violet focus:outline-none"
                    />
                    {micOk && (
                      <button
                        type="button"
                        onClick={toggleMic}
                        disabled={sending || budget?.tier === null}
                        title={listening ? "Dừng nghe" : "Nói thay vì gõ"}
                        aria-label={listening ? "Dừng nghe" : "Nói thay vì gõ"}
                        className={cn(
                          "grid h-12 w-12 shrink-0 place-items-center rounded-full transition disabled:opacity-40",
                          listening ? "animate-pulse bg-magenta text-white" : "bg-violet-50 text-violet hover:brightness-95",
                        )}
                      >
                        {listening ? <Square className="h-5 w-5" /> : <Mic className="h-6 w-6" />}
                      </button>
                    )}
                    <Button type="submit" disabled={sending || !text.trim() || budget?.tier === null}>
                      {sending ? "…" : "Gửi"}
                    </Button>
                  </form>
                  <p className="mt-2 text-center text-[11px] text-sub">
                    Học cùng là AI và có thể sai. Phép tính được kiểm tra bằng SymPy.
                  </p>
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function TurnMeter({ budget }: { budget: Budget }) {
  const saver = budget.tier === "saver";
  const out = budget.tier === null;
  const used = saver ? budget.saver_used : budget.full_used;
  const limit = saver ? budget.saver_limit : budget.full_limit;
  const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  const unlimited = limit >= 100_000; // a test account (backend Family.unlimited)
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold",
        out ? "bg-bad-bg text-bad" : saver ? "bg-warn-bg text-warn" : "bg-violet-50 text-violet",
      )}
      title="Lượt hỏi Học cùng hôm nay, mở lại lúc 6:00 sáng"
    >
      ✦ {out ? "Hết lượt AI hôm nay" : unlimited ? "AI không giới hạn" : saver ? `Tiết kiệm ${used}/${limit}` : `AI hôm nay ${used}/${limit}`}
      {!out && !unlimited && (
        <span className="h-1.5 w-14 overflow-hidden rounded-full bg-white">
          <span className="bg-brand block h-full" style={{ width: `${pct}%` }} />
        </span>
      )}
    </div>
  );
}

const CHEERS = ["Giỏi quá! 🎉", "Chính xác luôn! ⭐", "Tuyệt vời! 👏", "Bạn làm được rồi! 💪", "Hay lắm! 🌟"];

function MessageBubble({ m }: { m: LiveMessage }) {
  const [reported, setReported] = useState(m.reported_wrong);
  const reading = useSyncExternalStore(onSpeakingChange, speaking, () => null) === m.id;
  if (m.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="bg-brand max-w-[80%] rounded-2xl rounded-br-md px-4 py-2.5 text-[15px] whitespace-pre-wrap text-white">
          {m.content}
        </div>
      </div>
    );
  }
  const tools = m.toolStates ?? m.tools.map((t) => ({ name: t.name, label: "", status: "done" as const, output: t.output }));
  const checked = tools.filter((t) => t.name === "sympy_tool");
  return (
    <div className="flex gap-3">
      {/* The still 3D character; the animated one lives beside the composer. */}
      <img src="/mascot/avatar.png" alt="" width={40} height={40} className="mt-0.5 h-10 w-10 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="rounded-2xl rounded-tl-md border border-line bg-white px-4 py-3">
          {tools
            .filter((t) => t.status === "running")
            .map((t) => (
              <div key={t.name} className="mb-2 flex items-center gap-2 text-xs font-semibold text-violet">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-violet-100 border-t-violet" />
                {t.label}…
              </div>
            ))}
          {m.content ? (
            <RichText text={m.content} />
          ) : (
            m.live && <span className="inline-block h-4 w-2 animate-pulse bg-violet/60" aria-label="Đang trả lời" />
          )}
          {checked.length > 0 && !m.live && (
            <details className="mt-2">
              <summary className="inline-flex cursor-pointer rounded-lg bg-ok-bg px-2 py-1 text-xs font-bold text-ok">
                ✓ Đã kiểm tra bằng SymPy
              </summary>
              <ul className="mt-1 space-y-0.5 text-xs text-sub">
                {checked.map((t, i) => (
                  <li key={i} className="font-mono">
                    {t.output}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
        {!m.live && m.content && (
          <button
            onClick={() => toggleSpeak(m.id, m.content)}
            className="mt-1 ml-1 inline-flex items-center gap-1 text-xs font-semibold text-violet hover:brightness-90"
          >
            {reading ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-4 w-4" />}
            {reading ? "Dừng đọc" : "Đọc to"}
          </button>
        )}
        {!m.live && !m.id.startsWith("live-") && (
          <button
            disabled={reported}
            onClick={async () => {
              await api.reportWrong(m.id);
              setReported(true);
            }}
            className="mt-1 ml-1 text-xs font-semibold text-sub hover:text-bad disabled:text-ok"
          >
            {reported ? "Đã báo sai · cảm ơn bạn" : "Báo sai"}
          </button>
        )}
      </div>
    </div>
  );
}

const TODAY_ICON: Record<TodaySuggestion["kind"], string> = { homework: "📝", weak: "💪", review: "🔁", current: "➜" };

function PickSubject({
  learner,
  onPick,
  today,
  onSuggestion,
}: {
  learner: Profile;
  onPick: (s: Subject) => void;
  today: { returning: boolean; suggestions: TodaySuggestion[] } | null;
  onSuggestion: (s: TodaySuggestion) => void;
}) {
  const name = learner.display_name;
  const tips = today?.suggestions ?? [];
  return (
    <div className="flex-1 overflow-y-auto p-6 sm:p-10">
      <div className="flex items-center gap-4">
        <Mascot mood="chao" size={128} className="-my-4 -ml-3 shrink-0" />
        <div>
          <h1 className="text-[28px] font-extrabold">
            {today?.returning ? `Chào ${name}, vui quá bạn quay lại! 👋` : `Chào ${name}! Hôm nay học gì nào?`}
          </h1>
          <p className="mt-1 text-sub">
            {tips.length ? "Hôm nay mình gợi ý bạn làm thế này nhé:" : "Chọn một môn để bắt đầu phiên học mới."}
          </p>
        </div>
      </div>
      {tips.length > 0 && (
        <>
          <div className="mt-6 grid max-w-[900px] gap-3">
            {tips.map((s, i) => {
              const sub = subjectById(s.subject, learner);
              return (
                <button
                  key={i}
                  onClick={() => onSuggestion(s)}
                  className="flex items-center gap-4 rounded-[18px] px-5 py-4 text-left transition hover:brightness-95"
                  style={{ background: s.overdue ? "#FDF2F8" : sub.bg, color: s.overdue ? "#BE185D" : sub.color }}
                >
                  <span className="text-xl" aria-hidden>
                    {TODAY_ICON[s.kind]}
                  </span>
                  <span className="flex-1 font-bold">{s.label}</span>
                  <span className="text-xs font-semibold text-sub">{sub.name}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-6 text-sm font-semibold text-sub">Hoặc chọn một môn:</p>
        </>
      )}
      <div className="mt-6 grid max-w-[900px] gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {subjectsFor(learner).map((s) => (
          <button
            key={s.id}
            onClick={() => onPick(s.id)}
            className="rounded-[20px] p-6 text-left transition hover:-translate-y-0.5 hover:shadow-md"
            style={{ background: s.bg }}
          >
            <div className="text-3xl font-extrabold" style={{ color: s.color }}>
              {s.icon}
            </div>
            <div className="mt-4 text-lg font-extrabold" style={{ color: s.color }}>
              {s.name}
            </div>
            <div className="text-sm text-sub">{s.hint}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

const NUDGE_ASKS = ["Gợi ý cho mình một chút", "Mình chưa hiểu đề", "Giải thích cách khác giúp mình"];

const END_SESSION = "Mình muốn dừng ở đây, tổng kết giúp mình nhé.";

/** The latest goal the tutor set in this session (a `goal` block), or null. */
function currentGoal(messages: LiveMessage[]) {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role !== "assistant") continue;
    const g = goalOf(messages[i].content);
    if (g) return g;
  }
  return null;
}

/** The session goal as a progress bar, and "Dừng và tổng kết" (asks the tutor for a summary). */
function GoalBar({ goal, onEnd }: { goal: ReturnType<typeof currentGoal>; onEnd?: () => void }) {
  if (!goal && !onEnd) return null;
  return (
    <div className="border-b border-line bg-white px-4 py-2 sm:px-8">
      <div className="mx-auto flex max-w-[760px] items-center gap-3">
        {goal ? (
          <>
            <span className="text-lg" aria-hidden>
              🎯
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{goal.title}</div>
              <div className="mt-1 flex gap-1" aria-label={`Đã xong ${goal.done}/${goal.steps}`}>
                {Array.from({ length: goal.steps }, (_, i) => (
                  <span key={i} className={`h-2 flex-1 rounded-full ${i < goal.done ? "bg-violet" : "bg-violet-100"}`} />
                ))}
              </div>
            </div>
            <span className="text-xs font-bold text-sub">
              {goal.done}/{goal.steps}
            </span>
          </>
        ) : (
          <div className="flex-1" />
        )}
        {onEnd && (
          <button
            onClick={onEnd}
            className="rounded-full border border-line px-3 py-1 text-xs font-bold text-sub hover:bg-violet-50"
          >
            Dừng và tổng kết
          </button>
        )}
      </div>
    </div>
  );
}

/** Shown when the learner has not answered the tutor for a while: help is one tap away. No AI call
 *  until they tap; the tapped words go to the tutor like typed ones. */
function Nudge({ onAsk }: { onAsk: (text: string) => void }) {
  return (
    <div className="ml-[52px] rounded-2xl border border-violet-100 bg-violet-50 p-4">
      <p className="font-semibold">Bạn đang suy nghĩ à? Cứ từ từ nhé. Nếu thấy khó, bấm một nút để Học cùng giúp tiếp.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {NUDGE_ASKS.map((a) => (
          <button
            key={a}
            onClick={() => onAsk(a)}
            className="rounded-full border border-violet-100 bg-white px-4 py-2 text-sm font-semibold text-violet transition hover:brightness-95"
          >
            {a}
          </button>
        ))}
      </div>
    </div>
  );
}
