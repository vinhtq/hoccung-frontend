"use client";

import { useState } from "react";
import { type Level, LEVEL_STYLE, type Progress, REASON_TEXT, type SkillProgress } from "@/lib/api";
import { cn } from "@/lib/cn";

const LEVELS: Level[] = ["strong", "learning", "weak", "new"];

/** Level counts as one stacked bar with a legend. */
export function LevelBar({ levels }: { levels: Progress["levels"] }) {
  const total = LEVELS.reduce((n, l) => n + levels[l], 0) || 1;
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-bg">
        {LEVELS.map((l) => (
          <div
            key={l}
            style={{ width: `${(levels[l] / total) * 100}%`, background: l === "new" ? "#e4e1ec" : LEVEL_STYLE[l].color }}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-sub">
        {LEVELS.map((l) => (
          <span key={l}>
            <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full" style={{ background: LEVEL_STYLE[l].color }} />
            {LEVEL_STYLE[l].name}: <b className="text-ink">{levels[l]}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/** "What next": one weak, one current and one review skill. */
export function NextSteps({
  steps,
  onPick,
  stacked,
}: {
  steps: Progress["next_steps"];
  onPick?: (skill: string) => void;
  stacked?: boolean;
}) {
  if (steps.length === 0) return null;
  return (
    <div className={cn("grid gap-3", !stacked && "sm:grid-cols-3")}>
      {steps.map((s) => (
        <button
          key={`${s.reason}-${s.skill}`}
          disabled={!onPick}
          onClick={() => onPick?.(s.skill)}
          className="rounded-2xl border border-line bg-white p-4 text-left enabled:hover:border-violet"
        >
          <div className="text-xs font-bold text-violet">{REASON_TEXT[s.reason]}</div>
          <div className="mt-1 font-bold">{s.name}</div>
        </button>
      ))}
    </div>
  );
}

/**
 * A subject's skill map, one row per grade, the learner's grade first. Each skill is a tile
 * coloured by level; tap it for its prerequisites. Folded until asked for: grades above the
 * learner's, and lower grades more than two below that the learner hasn't practised.
 */
export function SkillMap({
  progress,
  onPick,
  pickLabel = "Luyện kỹ năng này",
}: {
  progress: Progress;
  onPick?: (skill: string) => void;
  pickLabel?: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<SkillProgress | null>(null);
  const byCode = new Map(progress.skills.map((s) => [s.code, s]));
  const grades = [...new Set(progress.skills.map((s) => s.grade))].sort((a, b) => b - a);
  const practised = new Set(progress.skills.filter((s) => s.level !== "new").map((s) => s.grade));
  const near = grades.filter((g) => g <= progress.grade && (g >= progress.grade - 2 || practised.has(g)));
  // A subject that starts above the learner's grade (physics from lớp 6): show its first grade.
  const visible = showAll ? grades : near.length ? near : grades.slice(-1);

  return (
    <div className="space-y-5">
      {visible.map((g) => (
        <section key={g}>
          <h3 className={cn("mb-2 text-xs font-bold tracking-wide uppercase", g === progress.grade ? "text-violet" : "text-sub")}>
            Lớp {g}
            {g === progress.grade && " · lớp hiện tại"}
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {progress.skills
              .filter((s) => s.grade === g)
              .map((s) => {
                const st = LEVEL_STYLE[s.level];
                return (
                  <button
                    key={s.code}
                    onClick={() => setOpen(open?.code === s.code ? null : s)}
                    className={cn(
                      "rounded-xl border-l-4 bg-white px-3 py-2.5 text-left text-sm transition hover:shadow-sm",
                      open?.code === s.code && "ring-2 ring-violet/30",
                    )}
                    style={{ borderLeftColor: st.color }}
                  >
                    <div className="font-semibold">{s.name}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs">
                      <span className="font-bold" style={{ color: st.color }}>
                        {st.name}
                      </span>
                      {s.attempts > 0 && (
                        <span className="text-sub">
                          · đúng {s.correct}/{s.attempts}
                        </span>
                      )}
                    </div>
                    {open?.code === s.code && (
                      <div className="mt-2 border-t border-line pt-2 text-xs text-sub">
                        {s.prereqs.length > 0 ? (
                          <>
                            Cần biết trước:{" "}
                            {s.prereqs.map((p, i) => {
                              const ps = byCode.get(p);
                              return (
                                <span key={p}>
                                  {i > 0 && ", "}
                                  <span style={{ color: ps ? LEVEL_STYLE[ps.level].color : undefined }}>
                                    {ps?.name ?? p}
                                  </span>
                                </span>
                              );
                            })}
                          </>
                        ) : (
                          "Kỹ năng nền, không cần học trước gì."
                        )}
                        {s.due_at && <div className="mt-1">Ôn lại: {new Date(s.due_at).toLocaleDateString("vi-VN")}</div>}
                        {onPick && (
                          <span
                            role="link"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPick(s.code);
                            }}
                            className="mt-2 inline-block font-bold text-violet"
                          >
                            {pickLabel} →
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
          </div>
        </section>
      ))}
      {(visible.length < grades.length || showAll) && (
        <button onClick={() => setShowAll((v) => !v)} className="text-sm font-semibold text-violet">
          {showAll ? "Thu gọn" : `Xem tất cả ${grades.length} lớp`}
        </button>
      )}
    </div>
  );
}
