# Học cùng — web app

Next.js 15 app (tablet first) for hoccung.com: login, "Ai đang học?" profile picker, the tutor chat with maths (KaTeX) and graphs, and a small admin page.

## Run locally

Requires [bun](https://bun.sh) and the backend running on port 8000 (see `hoccung-backend`).

```bash
bun install
cp .env.example .env.local    # HOCCUNG_API_URL, default http://localhost:8000
bun run dev                   # http://localhost:3000
```

The app calls `/api/v1/*` on its own origin; Next rewrites that to the backend, so cookies stay same-origin and SSE streams are not buffered.

In dev the login page shows the magic link directly (the backend returns it), so no email is needed.

## Build

```bash
bun run build && bun run start
```

Output is `standalone`, ready for a Docker image.

## Routes

| Route | Screen |
|---|---|
| `/dang-nhap` | Login by email link |
| `/xac-thuc` | Verifies the link |
| `/phu-huynh` | Trial banner, profiles, add a learner |
| `/phu-huynh/bao-cao/[id]` | Child's weekly report (7/30 days), skill map, assign homework |
| `/hoc` | Subjects, recent sessions, chat, AI-turn meter; `?c=<id>` opens a chat (used by "Hỏi gia sư") |
| `/luyen-tap` | Practice, one question at a time, maths keyboard, wrong-step marking; `?skill=<code>` for one skill |
| `/bai-tap` | Homework list, make a new set |
| `/bai-tap/[id]` | Homework: question grid and player (answer shown only once solved) |
| `/tien-do` | Level counts, what to practise next, skill map by grade |
| `/admin` | Overview (admin emails only) |

## Notes

- Never use `npx`; run tools from `node_modules/.bin` or through `bun run`.
- Visual blocks in AI replies are fenced as ` ```visual ` JSON. Only `graph` exists now (`src/components/visuals/graph.tsx`); expressions go through a safe parser (`src/lib/expr.ts`), never `eval`.
- Phone layouts are on hold; design for tablet first.
