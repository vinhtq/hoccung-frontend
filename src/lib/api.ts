// Typed calls to the FastAPI backend, through the same-origin /api/v1 proxy (next.config.ts).

import type { FigureSpec } from "@/components/visuals/geometry";

export type Profile = {
  id: string;
  display_name: string;
  birth_year: number;
  age: number;
  grade: number | null;
  avatar: string;
  kids_mode: boolean;
  /** The subjects this learner's grade studies (GDPT 2018); missing from an older API: all of them. */
  subjects?: Subject[];
  school_level?: "primary" | "lower_secondary" | "upper_secondary";
  /** Textbook series of the learner's school (kntt | ctst | cd). */
  book_series?: BookSeries;
  /** Stars, confetti and stickers: on for lớp 1–5 unless a parent turned them off. */
  fun_effects?: boolean;
  stars?: number;
};

/** A star for a right answer; every few stars a sticker for the album. */
export type Reward = {
  added: number;
  stars: number;
  /** stars left to spend in the shop */
  balance?: number;
  next_sticker_in: number;
  sticker: Sticker | null;
  /** this reward reached the parent's goal */
  goal_done?: Goal | null;
  /** Show the effects (confetti, sound, star counter) for this learner. */
  fun: boolean;
};
export type Sticker = { id: string; emoji: string; name: string };
export type Album = {
  fun: boolean;
  stars: number;
  next_sticker_in: number;
  stars_per_sticker: number;
  stickers: (Sticker & { count: number })[];
  balance: number;
  wear: Wear;
  goal: Goal | null;
};

export type BookSeries = "kntt" | "ctst" | "cd";
export const BOOK_SERIES: { code: BookSeries; name: string }[] = [
  { code: "kntt", name: "Kết nối tri thức" },
  { code: "ctst", name: "Chân trời sáng tạo" },
  { code: "cd", name: "Cánh diều" },
];

/** The learner's textbook for one subject and grade, and where the class is now. */
export type Book = {
  subject: Subject;
  series: BookSeries;
  series_name: string;
  grade: number;
  week: number;
  picked: boolean;
  current: { chapter: string; lesson: number } | null;
  chapters: {
    code: string;
    n: number;
    name: string;
    status: "done" | "current" | "upcoming";
    lessons: { n: number; name: string; skills: { code: string; name: string; level: string }[] }[];
  }[];
};

export type Me = {
  user: { id: string; email: string; name: string | null; role: "parent" | "admin" };
  family: { id: string; status: string; plan: string; trial_ends_at: string | null };
  profiles: Profile[];
  active_profile_id: string | null;
};

export type Subject = "math" | "physics" | "chemistry" | "english" | "literature" | "programming";

export type Budget = {
  full_used: number;
  full_limit: number;
  saver_used: number;
  saver_limit: number;
  tier: "full" | "saver" | null;
  resets_at: string;
};

export const CHAT_PAGE = 20;

export type Conversation = {
  id: string;
  subject: Subject;
  mode: "friend" | "tutor";
  item_id?: string | null;
  title: string | null;
  created_at: string;
  updated_at: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools: { name: string; output: string }[];
  tier: "full" | "saver" | null;
  reported_wrong: boolean;
  created_at: string;
};

// ---------------------------------------------------------------- practice and homework

export type Level = "new" | "weak" | "learning" | "strong";
export type PickReason = "weak" | "current" | "review";

export type Mastery = {
  skill: string;
  p_known: number | null;
  level: Level;
  level_name: string;
  attempts: number;
  correct: number;
  due_at: string | null;
};

export type ItemState = {
  tries: number;
  solved: boolean;
  done: boolean;
  reveal: boolean;
  first_try_correct?: boolean;
  last_feedback?: string;
  last_answer?: string;
};

/** `explain` (Ngữ văn): why the answer is right. */
export type Solution = { display: string | null; tex: string | null; explain?: string };

/** Ngữ văn: the text a reading question is about. */
export type Passage = {
  title: string;
  author: string | null;
  /** bien_soan: written by Học cùng; dan_gian: folk; van_ban_goc: published text */
  origin: "bien_soan" | "dan_gian" | "van_ban_goc";
  form: "poem" | "prose";
  text: string;
};

export type Item = {
  id: string;
  subject: Subject;
  skill: string;
  skill_name: string;
  kind: "number" | "expression" | "set" | "pair" | "inequality" | "choice" | "quantity" | "text" | "time";
  prompt: string;
  choices: string[] | null;
  answer_format: string | null;
  /** physics, chemistry: unit buttons for the keyboard (the key's unit first) */
  units?: string[] | null;
  passage?: Passage | null;
  /** the picture the question is about (drawn under it) */
  figure?: FigureSpec | null;
  steps: boolean;
  /** keys the answer needs beyond the digits ("giờ", "phút", ":", "cm²"); the keypad adds the ones it lacks */
  keys?: { label: string; insert?: string }[];
  difficulty: number;
  reason?: PickReason;
  state?: ItemState;
  solution?: Solution;
};

export type AttemptResult =
  | { status: "invalid"; feedback: string }
  | {
      status: "graded";
      correct: boolean;
      score: number;
      feedback: string;
      error_step: number | null;
      tries: number;
      done: boolean;
      mastery: Mastery;
      solution?: Solution;
      reward?: Reward | null;
      /** this answer finished a parent's challenge set */
      challenge_done?: { challenge: string; title: string; reward: Reward | null } | null;
      /** the mistake notebook: progress on fixing this topic (from a day after the mistake) */
      mistake?: { skill: string; name?: string; streak: number; need: number; fixed: boolean } | null;
    };

export type HomeworkSummary = {
  id: string;
  title: string;
  subject: Subject;
  created_by: "learner" | "tutor" | "parent";
  due_at: string;
  created_at: string;
  total: number;
  done: number;
  solved: number;
  status: "open" | "overdue" | "done";
  /** a parent's challenge: what the learner gets for finishing */
  challenge?: string | null;
  challenge_done?: boolean;
};

export type HomeworkDetail = HomeworkSummary & { items: Item[] };

export type HomeworkView = "all" | "open" | "overdue" | "done" | "archived";
export type HomeworkRow = HomeworkSummary & { finished_at: string | null; archived: boolean; topics: string[] };
export type HomeworkPage = { items: HomeworkRow[]; counts: Record<HomeworkView, number>; next_offset: number | null };

export type SkillInfo = {
  code: string;
  subject: Subject;
  grade: number;
  name: string;
  prereqs: string[];
  math_basis?: string[];
};

export type SkillProgress = SkillInfo & Mastery;

export type Progress = {
  subject: Subject;
  grade: number;
  levels: Record<Level, number>;
  skills: SkillProgress[];
  next_steps: { skill: string; name: string; reason: PickReason }[];
};

export type ReportSkill = Mastery & { name: string; questions: number; accuracy: number };

export type SubjectLine = {
  subject: Subject;
  questions: number;
  answers: number;
  accuracy: number | null;
  time_minutes: number;
  skills: number;
};

export type Report = {
  profile: { id: string; display_name: string };
  period: { from: string; to: string; days: number };
  /** the subject the skill details below are about */
  subject: Subject;
  /** one line per subject practised in the period */
  subjects: SubjectLine[];
  ready: boolean;
  questions: number;
  answers: number;
  accuracy: number | null;
  time_minutes: number;
  ai_turns: number;
  skills_practiced: ReportSkill[];
  strengths: ReportSkill[];
  weak: (ReportSkill & {
    examples: { prompt: string; answer: string; feedback: string; solution: string | null }[];
    root_cause: { skill: string; name: string } | null;
  })[];
  next_steps: Progress["next_steps"];
  homework: { open: number; overdue: number; done: number };
  /** the mistake notebook: open topics, ready to redo, fixed in the period */
  mistakes?: { open: number; ready: number; fixed: number };
  /** Ngữ văn writing in the period (the text stays with the learner) */
  writings?: ReportWriting[];
};

/** Ngữ văn writing practice (luyện viết): one point of the published checklist. */
export type ChecklistPoint = { id: "y" | "bo_cuc" | "dan_chung" | "dien_dat"; name: string; ask: string };

export type WritingLevel = "dat" | "gan_dat" | "chua_dat";

export type WritingFeedback = {
  criteria: { id: ChecklistPoint["id"]; level: WritingLevel; comment: string; question: string }[];
  strength: string;
  next_step: string;
  spelling: { wrong: string; right: string }[];
};

export type Writing = {
  id: string;
  task_id: string;
  parent_id: string | null;
  version: number;
  word_count: number;
  /** checks made without AI */
  checks: { words: number; paragraphs: number; notes: string[] };
  feedback: WritingFeedback;
  reported_wrong: boolean;
  created_at: string;
  /** only when one writing is fetched */
  text?: string;
};

export type WritingTask = {
  id: string;
  grades: [number, number];
  /** doan_van: one paragraph; bai_van: mở bài, thân bài, kết bài */
  form: "doan_van" | "bai_van";
  type: string;
  title: string;
  prompt: string;
  words: [number, number];
  passage: Passage | null;
  checklist: ChecklistPoint[];
  latest: Writing | null;
};

export type ReportWriting = {
  task_id: string;
  title: string;
  version: number;
  words: number;
  levels: { name: string; level: WritingLevel }[];
  created_at: string;
};

/** One thing to do now, for the chat's start screen (GET /learning/today). */
export type TodaySuggestion = {
  kind: "homework" | "weak" | "review" | "current";
  subject: Subject;
  label: string;
  prompt?: string;
  homework_id?: string;
  overdue?: boolean;
};

export type TutorNote = { kind: string; text: string; subject?: string; at: string };

export type HomeworkDifficulty = "auto" | "easy" | "medium" | "hard" | "mixed";

/** No skills: Học cùng picks by progress. skills: 1–6 topics, questions split evenly. */
export type HomeworkIn = {
  subject?: Subject;
  count?: number;
  skill?: string | null;
  skills?: string[];
  difficulty?: HomeworkDifficulty;
  due_in_days?: number;
  title?: string | null;
  /** parents only: the reward for finishing ("Cuối tuần đi công viên") */
  challenge?: string | null;
};

export type StreamEvent =
  | { type: "start"; user_message_id: string; tier: "full" | "saver" }
  | { type: "delta"; text: string }
  | { type: "tool"; name: string; label: string; status: "running" | "done"; output?: string }
  | ({ type: "reward" } & Reward)
  | { type: "done"; message_id: string; budget: Budget }
  | { type: "error"; code: string };

// Games (backend app/learning/fun.py)
export type Quest = { id: "correct" | "chat" | "game"; emoji: string; title: string; progress: number; goal: number; done: boolean };
export type Interest = { id: string; emoji: string; name: string };
export type Exam = { name: string; date: string; days: number; approx: boolean };
export type FunToday = {
  fun: boolean;
  day: string;
  quests: Quest[];
  quests_bonus: { stars: number; ready: boolean; claimed: boolean };
  streak: number;
  chest: {
    week: string;
    need: number;
    have: number;
    days: { day: string; active: boolean }[];
    stars: number;
    ready: boolean;
    claimed: boolean;
  };
  best: Record<string, number>;
  exam: Exam | null;
  interests: Interest[];
  review: ReviewState;
  mistakes: { open: number; ready: number };
  goal: Goal | null;
  wear: Wear;
  balance: number;
  exam_plan: boolean;
};

// Coming back every day (backend app/learning/habits.py, exam.py).
export type ReviewState = {
  due: number;
  skills: { code: string; name: string; subject: Subject }[];
  can_start: boolean;
  done_today: boolean;
  questions: number;
  stars: number;
};
export type RoundRun = { run: string; items: Item[]; stars?: number; need?: number; minutes?: number; note?: string };
export type MistakeEntry = {
  id: string;
  skill: string;
  name: string;
  subject: Subject;
  times: number;
  streak: number;
  need: number;
  ready: boolean;
  ready_at: string;
  fixed_at: string | null;
  examples: { prompt: string; kind: string; answer: string | null; solution: Solution }[];
};
export type MistakeBook = {
  open: MistakeEntry[];
  ready: number;
  fixed: MistakeEntry[];
  fixed_week: number;
  need: number;
  stars: number;
};
export type ShopSlot = "hat" | "glasses" | "pet" | "thing" | "bg";
export type ShopItem = { id: string; slot: ShopSlot; emoji: string; name: string; price: number };
export type Wear = Partial<Record<ShopSlot, ShopItem>>;
export type Shop = {
  fun: boolean;
  stars: number;
  balance: number;
  wear: Wear;
  slots: ShopSlot[];
  items: (ShopItem & { owned: boolean; worn: boolean })[];
};
export type Goal = { id: string; title: string; target: number; have: number; created_at: string; done_at: string | null };
export type GoalHistory = { title: string; target: number; done_at: string | null; given_at: string | null };
export type Reminders = { on: boolean; time: string };
export type ExamWeek = {
  n: number;
  start: string;
  end: string;
  current: boolean;
  kind: "learn" | "mixed" | "final";
  title: string;
  skills: { code: string; name: string; level: Level }[];
  mocks: number;
};
export type ExamPlan = {
  exam: Exam;
  grade: number;
  subject: Subject;
  subjects: Subject[];
  scope: { grades: number[]; total: number; strong: number; learning: number; weak: number; new: number };
  skills: { code: string; name: string; grade: number; level: Level }[];
  weeks: ExamWeek[];
  mock: { questions: number; minutes: number; stars: number; note: string };
  mocks: { day: string; score: number; right: number; total: number }[];
};
export type Boss = { emoji: string; name: string; won: boolean };
export type Stage = {
  code: string;
  n: number;
  name: string;
  island: string;
  skills: { code: string; name: string; level: Level }[];
  strong: number;
  started: number;
  total: number;
  percent: number;
  boss: Boss;
  status: "done" | "current" | "open" | "upcoming";
};
export type FunMap = { subject: Subject; fun: boolean; grade: number; stages: Stage[]; exam: Exam | null };
export type BossRun = {
  run: string;
  boss: Boss & { hp: number; lives: number; stars: number };
  stage: { code: string; name: string };
  items: Item[];
};
export type SpeedRun = { run: string; seconds: number; best: number; items: Item[] };
export type RunResult =
  | { kind: "speed"; score: number; best: number; new_best: boolean; reward: Reward | null }
  | { kind: "boss"; won: boolean; hits: number; hp: number; reward: Reward | null }
  | { kind: "review"; hits: number; total: number; reward: Reward | null }
  | { kind: "mistakes"; hits: number; total: number; fixed: string[]; reward: null }
  | { kind: "mock"; score: number; right: number; total: number; best: number; reward: Reward | null };
export type CardPair = { front: string; back: string; grade?: number };
export type MiniGame = "word_match" | "flip_cards" | "math_race" | "formula_cards";
export type ChallengeNotice = {
  /** challenge: a homework set with a parent's challenge; goal: the parent's star goal reached */
  kind: "challenge" | "goal";
  id: string;
  profile_id: string;
  name: string;
  title: string;
  challenge: string;
  done_at: string;
};

// Giải đấu tuần (backend app/learning/league.py): only nicknames, a parent turns it on.
export type Tier = { n: number; code: string; emoji: string; name: string };
export type LeagueResult = {
  week: string;
  rank: number;
  size: number;
  points: number;
  tier_before: Tier;
  tier_after: Tier;
  stars: number;
  mode: "rank" | "self";
};
export type League = {
  on: boolean;
  fun: boolean;
  grade: number;
  week: string;
  starts_at: string;
  closes_at: string;
  closed: boolean;
  rules: {
    daily_cap: number;
    group_size: number;
    prizes: Record<string, number>;
    close_hour: number;
    min_real: number;
    beat_stars: number;
    promote_days: number;
  };
  tiers: Tier[];
  bracket?: string;
  small?: boolean;
  real?: number;
  last_week_points?: number | null;
  me?: {
    name: string;
    emoji: string;
    tier: Tier;
    rank: number;
    points: number;
    days: number;
    size: number;
    top_percent: number;
  };
  board?: {
    rank: number;
    name: string;
    emoji: string;
    tier: string;
    points: number;
    me: boolean;
    kind: "real" | "bot" | "past";
  }[];
  last?: LeagueResult | null;
};
export type ChildLeague = { on: boolean; name: string; emoji: string; tier: Tier; points?: number; last?: LeagueResult | null };

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

// Errors after the retries, sent with the next call that gets through (weekly chat review).
const pendingErrors: object[] = [];

function queueError(where: string, code: string, attempts: number) {
  if (pendingErrors.length >= 20) pendingErrors.shift();
  pendingErrors.push({
    platform: "web",
    app_version: process.env.NEXT_PUBLIC_BUILD ?? null,
    where: where.replace(/[0-9a-f]{32}/g, ":id").slice(0, 64),
    code,
    attempts,
    happened_at: new Date().toISOString(),
  });
}

function flushErrors() {
  if (!pendingErrors.length) return;
  const batch = pendingErrors.splice(0);
  fetch("/api/v1/client-errors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(batch),
    credentials: "same-origin",
  }).catch(() => pendingErrors.unshift(...batch.slice(0, 20 - pendingErrors.length)));
}

/** Up to 3 tries, 0.5 s then 1.5 s apart, when the request never reached the API: the network
 * dropped (fetch throws a TypeError) or the gateway could not reach it (502/504). */
async function fetchRetry(where: string, url: string, init: RequestInit): Promise<Response> {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, init);
      if ((res.status === 502 || res.status === 504) && i < 3) throw new ApiError(res.status, `http_${res.status}`);
      if (res.status === 502 || res.status === 504) {
        queueError(where, `http_${res.status}`, i);
        throw new ApiError(0, "server_unreachable");
      }
      if (!url.endsWith("/client-errors")) flushErrors();
      return res;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") throw e;
      if (e instanceof ApiError && e.code === "server_unreachable") throw e;
      if (i >= 3) {
        queueError(where, e instanceof ApiError ? e.code : "network", i);
        throw new ApiError(0, e instanceof ApiError ? "server_unreachable" : "network");
      }
      await new Promise((r) => setTimeout(r, i === 1 ? 500 : 1500));
    }
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetchRetry(`${init.method ?? "GET"} ${path}`, `/api/v1${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!res.ok) {
    let code = `http_${res.status}`;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") code = body.detail;
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, code);
  }
  return (await res.json()) as T;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  me: () => request<Me>("/me"),
  requestLink: (email: string) =>
    post<{ sent: boolean; expires_in_minutes: number; dev_link?: string }>("/auth/magic-link", { email }),
  verify: (token: string) => post<Me>("/auth/verify", { token }),
  logout: () => post<{ ok: boolean }>("/auth/logout"),
  createProfile: (body: { display_name: string; birth_year: number; grade: number | null; book_series: BookSeries }) =>
    post<Profile>("/profiles", body),
  updateProfile: (
    id: string,
    body: {
      display_name: string;
      birth_year: number;
      grade: number | null;
      book_series: BookSeries;
      fun_effects?: boolean;
    },
  ) =>
    request<Profile>(`/profiles/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  /** Soft delete: the profile leaves the list; the server keeps its data. */
  deleteProfile: (id: string) => request<{ ok: boolean }>(`/profiles/${id}`, { method: "DELETE" }),
  activateProfile: (id: string) => post<Profile>(`/profiles/${id}/activate`),
  deactivateProfile: () => post<{ ok: boolean }>("/profiles/deactivate"),
  budget: () => request<Budget>("/budget"),
  rewards: () => request<Album>("/rewards"),
  /** Recent chats, newest first, CHAT_PAGE at a time; `before` = the last one's updated_at. */
  conversations: (before?: string) =>
    request<Conversation[]>(before ? `/conversations?before=${encodeURIComponent(before)}` : "/conversations"),
  deleteConversation: (id: string) => request<{ ok: boolean }>(`/conversations/${id}`, { method: "DELETE" }),
  conversation: (id: string) => request<Conversation & { messages: ChatMessage[] }>(`/conversations/${id}`),
  createConversation: (subject: Subject) => post<Conversation>("/conversations", { subject }),
  reportWrong: (messageId: string) => post<{ ok: boolean }>(`/messages/${messageId}/report`),
  // practice and homework (SymPy-graded, no AI turns)
  skills: (subject: Subject = "math") =>
    request<{ subject: Subject; skills: SkillInfo[] }>(`/learning/skills?subject=${subject}`),
  nextItem: (skill?: string | null, subject: Subject = "math") =>
    post<Item & { reason: PickReason }>("/practice/next", { skill: skill ?? null, subject }),
  answer: (itemId: string, body: { answer: string; steps?: string[]; homework_id?: string | null; time_ms?: number }) =>
    post<AttemptResult>(`/items/${itemId}/attempts`, body),
  askTutor: (itemId: string) => post<Conversation>(`/items/${itemId}/ask`),
  reportItem: (itemId: string) => post<{ ok: boolean }>(`/items/${itemId}/report`),
  homework: () => request<HomeworkSummary[]>("/homework"),
  browseHomework: (p: { view: HomeworkView; q?: string; offset?: number; limit?: number }) =>
    request<HomeworkPage>(
      `/homework/browse?${new URLSearchParams({ view: p.view, q: p.q ?? "", offset: String(p.offset ?? 0), limit: String(p.limit ?? 20) })}`,
    ),
  homeworkDetail: (id: string) => request<HomeworkDetail>(`/homework/${id}`),
  deleteHomework: (id: string) => request<{ ok: boolean }>(`/homework/${id}`, { method: "DELETE" }),
  createHomework: (body: HomeworkIn) => post<HomeworkDetail>("/homework", body),
  book: (subject: Subject = "math") => request<Book>(`/learning/chapters?subject=${subject}`),
  /** "Trên lớp đang học chương…"; null goes back to the school calendar. */
  setChapter: (chapter: string | null, subject: Subject = "math") =>
    post<Book>("/learning/position", { subject, chapter }),
  progress: (subject: Subject = "math") => request<Progress>(`/learning/progress?subject=${subject}`),
  today: () => request<{ returning: boolean; suggestions: TodaySuggestion[] }>("/learning/today"),
  // Ngữ văn writing practice: feedback costs one AI turn, never counts toward mastery
  writingTasks: (allGrades = false) =>
    request<{ grade: number; tasks: WritingTask[] }>(`/writing/tasks${allGrades ? "?all_grades=true" : ""}`),
  submitWriting: (body: { task_id: string; text: string; parent_id?: string | null }) =>
    post<Writing & { text: string; budget: Budget }>("/writing", body),
  writings: (taskId: string) => request<Writing[]>(`/writing?task_id=${encodeURIComponent(taskId)}`),
  writing: (id: string) => request<Writing & { text: string }>(`/writing/${id}`),
  reportWriting: (id: string) => post<{ ok: boolean }>(`/writing/${id}/report`),
  // parent area (no learner active on this device)
  childProgress: (profileId: string, subject: Subject = "math") =>
    request<Progress>(`/parent/profiles/${profileId}/progress?subject=${subject}`),
  childReport: (profileId: string, days = 7, subject: Subject = "math") =>
    request<Report>(`/parent/profiles/${profileId}/report?days=${days}&subject=${subject}`),
  childNotes: (profileId: string) => request<TutorNote[]>(`/parent/profiles/${profileId}/notes`),
  deleteChildNote: (profileId: string, index: number) =>
    request<TutorNote[]>(`/parent/profiles/${profileId}/notes/${index}`, { method: "DELETE" }),
  parentBook: (profileId: string, subject: Subject = "math") =>
    request<Book>(`/parent/profiles/${profileId}/chapters?subject=${subject}`),
  childHomework: (profileId: string) => request<HomeworkSummary[]>(`/parent/profiles/${profileId}/homework`),
  deleteChildHomework: (profileId: string, id: string) =>
    request<{ ok: boolean }>(`/parent/profiles/${profileId}/homework/${id}`, { method: "DELETE" }),
  assignHomework: (profileId: string, body: HomeworkIn) =>
    post<HomeworkSummary & { profile_id: string }>(`/parent/profiles/${profileId}/homework`, body),
  league: () => request<League>("/league"),
  leagueSeen: (week: string) => post<{ ok: boolean }>("/league/seen", { week }),
  childLeague: (profileId: string) => request<ChildLeague>(`/parent/profiles/${profileId}/league`),
  setChildLeague: (profileId: string, on: boolean, newNick = false) =>
    request<ChildLeague>(`/parent/profiles/${profileId}/league`, {
      method: "PUT",
      body: JSON.stringify({ on, new_nick: newNick }),
    }),
  // games
  funToday: () => request<FunToday>("/fun/today"),
  funClaim: (what: "quests" | "chest") => post<{ reward: Reward; today: FunToday }>("/fun/claim", { what }),
  funMap: (subject: Subject) => request<FunMap>(`/fun/map?subject=${subject}`),
  startBoss: (subject: Subject, stage: string) => post<BossRun>("/fun/boss", { subject, stage }),
  startSpeed: (subject: Subject) => post<SpeedRun>("/fun/speed", { subject }),
  finishRun: (run: string) => post<RunResult>(`/fun/runs/${run}/finish`),
  played: (game: MiniGame, score: number) =>
    post<{ new_best: boolean; best: number; reward: Reward | null }>("/fun/played", { game, score }),
  cards: (kind: "words" | "formulas", subject: Subject = "math", n = 8) =>
    request<{ kind: string; topic?: string; pairs: CardPair[] }>(`/fun/cards?kind=${kind}&subject=${subject}&n=${n}`),
  interests: () => request<{ all: Interest[]; mine: Interest[]; max: number }>("/fun/interests"),
  setInterests: (ids: string[]) =>
    request<{ mine: Interest[] }>("/fun/interests", { method: "PUT", body: JSON.stringify({ interests: ids }) }),
  childInterests: (profileId: string) =>
    request<{ all: Interest[]; mine: Interest[]; max: number }>(`/parent/profiles/${profileId}/interests`),
  setChildInterests: (profileId: string, ids: string[]) =>
    request<{ mine: Interest[] }>(`/parent/profiles/${profileId}/interests`, {
      method: "PUT",
      body: JSON.stringify({ interests: ids }),
    }),
  challenges: () => request<ChallengeNotice[]>("/parent/challenges"),
  challengeSeen: (id: string) => post<{ ok: boolean }>(`/parent/challenges/${id}/seen`),
  // coming back every day
  review: () => request<ReviewState>("/review"),
  startReview: () => post<RoundRun>("/review/start"),
  mistakes: () => request<MistakeBook>("/mistakes"),
  startMistakes: (mistake?: string) => post<RoundRun>("/mistakes/start", { mistake: mistake ?? null }),
  childMistakes: (profileId: string) => request<MistakeBook>(`/parent/profiles/${profileId}/mistakes`),
  shop: () => request<Shop>("/shop"),
  buy: (item: string) => post<Shop>("/shop/buy", { item }),
  wear: (slot: ShopSlot, item: string | null) => post<Shop>("/shop/wear", { slot, item }),
  goal: () => request<{ goal: Goal | null; fun: boolean }>("/goal"),
  childGoal: (profileId: string) =>
    request<{ goal: Goal | null; history: GoalHistory[]; min: number; max: number }>(`/parent/profiles/${profileId}/goal`),
  setChildGoal: (profileId: string, title: string, target: number) =>
    request<{ goal: Goal | null; history: GoalHistory[] }>(`/parent/profiles/${profileId}/goal`, {
      method: "PUT",
      body: JSON.stringify({ title, target }),
    }),
  childGoalGiven: (profileId: string) =>
    post<{ goal: null; history: GoalHistory[] }>(`/parent/profiles/${profileId}/goal/given`),
  deleteChildGoal: (profileId: string) =>
    request<{ goal: null; history: GoalHistory[] }>(`/parent/profiles/${profileId}/goal`, { method: "DELETE" }),
  childReminders: (profileId: string) => request<Reminders>(`/parent/profiles/${profileId}/reminders`),
  setChildReminders: (profileId: string, on: boolean, time: string) =>
    request<Reminders>(`/parent/profiles/${profileId}/reminders`, { method: "PUT", body: JSON.stringify({ on, time }) }),
  examPlan: (subject: Subject) => request<ExamPlan>(`/exam/plan?subject=${subject}`),
  startMock: (subject: Subject) => post<RoundRun>("/exam/mock", { subject }),
  weeklyEmail: () => request<{ on: boolean; email: string }>("/me/weekly-email"),
  setWeeklyEmail: (on: boolean) =>
    request<{ on: boolean; email: string }>("/me/weekly-email", { method: "PUT", body: JSON.stringify({ on }) }),
  adminOverview: () =>
    request<{
      families: number;
      learners: number;
      users: number;
      today: { day: string; ai_turns: number; cost_vnd: number };
      reported_wrong: number;
    }>("/admin/overview"),
};

/** Send a learner message and read the tutor's reply as Server-Sent Events. */
export function streamMessage(
  conversationId: string,
  text: string,
  onEvent: (e: StreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  return streamEvents(`/conversations/${conversationId}/messages`, { text }, onEvent, signal);
}

/** The tutor's first message in a new session (same events). Nothing arrives when the session
 *  already has messages or no AI turns are left. */
export function streamOpening(conversationId: string, onEvent: (e: StreamEvent) => void): Promise<void> {
  return streamEvents(`/conversations/${conversationId}/start`, null, onEvent);
}

async function streamEvents(
  path: string,
  body: object | null,
  onEvent: (e: StreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetchRetry(`chat ${path}`, `/api/v1${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
    signal,
  });
  if (res.status === 204) return;
  if (!res.ok || !res.body) {
    let code = `http_${res.status}`;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") code = body.detail;
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, code);
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let sep: number;
    while ((sep = buffer.indexOf("\n\n")) >= 0) {
      const chunk = buffer.slice(0, sep);
      buffer = buffer.slice(sep + 2);
      for (const line of chunk.split("\n")) {
        if (line.startsWith("data: ")) onEvent(JSON.parse(line.slice(6)) as StreamEvent);
      }
    }
  }
}

export const SUBJECTS: { id: Subject; name: string; hint: string; color: string; bg: string; icon: string }[] = [
  { id: "math", name: "Toán", hint: "Đại số, hình học, giải tích", color: "#4F46E5", bg: "#EEF2FF", icon: "∑" },
  { id: "physics", name: "Vật lí", hint: "Chuyển động, điện, sóng", color: "#0E7490", bg: "#ECFEFF", icon: "⚡" },
  { id: "chemistry", name: "Hóa học", hint: "Phương trình, mol, cấu tạo", color: "#15803D", bg: "#F0FDF4", icon: "⚗" },
  { id: "english", name: "Tiếng Anh", hint: "Ngữ pháp, từ vựng, viết", color: "#C2410C", bg: "#FFF7ED", icon: "Aa" },
  { id: "literature", name: "Ngữ văn", hint: "Đọc hiểu, viết, nghị luận", color: "#BE123C", bg: "#FFF1F2", icon: "✎" },
  { id: "programming", name: "Lập trình", hint: "Python cơ bản", color: "#7C3AED", bg: "#F5F3FF", icon: "</>" },
];

export const REASON_TEXT: Record<PickReason, string> = {
  weak: "Luyện chỗ còn yếu",
  current: "Bài đang học",
  review: "Ôn lại cho nhớ lâu",
};

export const LEVEL_STYLE: Record<Level, { name: string; color: string; bg: string }> = {
  new: { name: "Chưa học", color: "#8a879b", bg: "#f1f0f5" },
  weak: { name: "Cần luyện", color: "#b42318", bg: "#fee4e2" },
  learning: { name: "Đang tiến bộ", color: "#92400e", bg: "#fef3c7" },
  strong: { name: "Vững", color: "#15803d", bg: "#dcfce7" },
};

export type SubjectInfo = (typeof SUBJECTS)[number];

/** A subject as this learner sees it: in primary school literature is "Tiếng Việt". */
export function subjectById(id: Subject, learner?: Profile | null): SubjectInfo {
  const s = SUBJECTS.find((x) => x.id === id)!;
  if (learner?.school_level !== "primary") return s;
  if (id === "literature") return { ...s, name: "Tiếng Việt", hint: "Đọc, viết, chính tả" };
  if (id === "math") return { ...s, hint: "Số, phép tính, hình học" };
  return s;
}

/** The subjects the learner's grade studies: no physics or chemistry in primary school. */
export const subjectsFor = (learner?: Profile | null): SubjectInfo[] =>
  SUBJECTS.filter((s) => !learner?.subjects || learner.subjects.includes(s.id)).map((s) => subjectById(s.id, learner));

/** Subjects with a practice pack (questions graded by the backend). Chat works for all of them. */
export const PRACTICE_SUBJECTS: Subject[] = ["math", "physics", "chemistry", "literature", "english"];

export const practiceSubjectsFor = (learner?: Profile | null): Subject[] =>
  PRACTICE_SUBJECTS.filter((id) => !learner?.subjects || learner.subjects.includes(id));

export const ERROR_TEXT: Record<string, string> = {
  not_logged_in: "Bạn cần đăng nhập lại.",
  session_expired: "Phiên đăng nhập đã hết hạn. Đăng nhập lại nhé.",
  link_used_or_invalid: "Liên kết này không dùng được nữa (đã dùng hoặc không đúng).",
  link_expired: "Liên kết đã quá 15 phút. Gửi liên kết mới nhé.",
  too_many_links: "Bạn đã yêu cầu quá nhiều liên kết. Thử lại sau ít phút.",
  out_of_ai_turns: "Hôm nay đã hết lượt hỏi Học cùng. Bạn vẫn luyện tập được; lượt mới mở lúc 6:00 sáng.",
  plan_inactive: "Gói học đang tạm dừng. Nhờ phụ huynh mở lại nhé.",
  ai_unavailable: "Học cùng đang bận một chút. Bạn thử gửi lại nhé.",
  network: "Mạng đang chập chờn: Học cùng đã thử gửi 3 lần mà chưa được. Kiểm tra mạng rồi gửi lại nhé.",
  server_unreachable: "Chưa kết nối được tới Học cùng (máy chủ đang khởi động lại). Đợi vài giây rồi gửi lại nhé.",
  timeout: "Máy chủ trả lời lâu quá. Bạn gửi lại nhé.",
  too_many_profiles: "Một gia đình có tối đa 6 hồ sơ.",
  generator_busy: "Máy đang tạo câu hỏi hơi lâu. Bạn thử lại nhé.",
  item_hidden: "Câu này đã được báo sai và đang chờ kiểm tra. Mình chuyển sang câu khác nhé.",
  item_not_found: "Không tìm thấy câu hỏi này.",
  homework_not_found: "Không tìm thấy bài tập này.",
  parent_homework: "Bài này do phụ huynh giao nên chỉ phụ huynh xoá được.",
  homework_item_not_found: "Câu này không thuộc bài tập đang làm.",
  skill_not_found: "Không tìm thấy kỹ năng này.",
  subject_not_ready: "Môn này chưa có phần luyện tập. Hiện có Toán, Vật lí, Hóa học và Ngữ văn.",
  parent_area_only: "Phần này dành cho phụ huynh. Bấm «Đổi người học» để về khu phụ huynh.",
  profile_not_found: "Không tìm thấy hồ sơ này.",
  writing_too_short: "Bài còn ngắn quá để nhận xét. Bạn viết thêm rồi gửi lại nhé (chưa tốn lượt nào).",
  writing_unchanged: "Bài sửa chưa có gì khác bản trước. Bạn sửa theo gợi ý rồi gửi lại nhé.",
  writing_task_not_found: "Không tìm thấy đề viết này.",
  writing_task_mismatch: "Bản sửa phải cùng đề với bản trước.",
  writing_not_found: "Không tìm thấy bài viết này.",
};

export const errorText = (e: unknown) =>
  e instanceof ApiError ? (ERROR_TEXT[e.code] ?? "Có lỗi xảy ra. Bạn thử lại nhé.") : "Không kết nối được. Kiểm tra mạng nhé.";
