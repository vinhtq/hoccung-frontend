"use client";

import { useCallback, useEffect, useState } from "react";
import { PRACTICE_SUBJECTS, type Profile, practiceSubjectsFor, type Subject, subjectById } from "@/lib/api";
import { cn } from "@/lib/cn";

const KEY = "hc-subject";

/** The practice subject: ?subject= in the URL, else the last one picked on this device, else maths.
 *  `ready` turns true once it is read (the first render can't see localStorage). A subject the
 *  learner's grade does not study (physics for a grade-2 child) falls back to maths. */
export function usePracticeSubject(learner?: Profile | null) {
  const [subject, setSubjectState] = useState<Subject>("math");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("subject") as Subject | null;
    const saved = localStorage.getItem(KEY) as Subject | null;
    const pick = [fromUrl, saved].find((s): s is Subject => !!s && PRACTICE_SUBJECTS.includes(s));
    if (pick) {
      setSubjectState(pick);
      localStorage.setItem(KEY, pick); // a link to a subject also makes it the one to come back to
    }
    setReady(true);
  }, []);

  const allowed = practiceSubjectsFor(learner);
  const effective = allowed.includes(subject) ? subject : (allowed[0] ?? "math");

  const setSubject = useCallback((s: Subject) => {
    setSubjectState(s);
    localStorage.setItem(KEY, s);
    const url = new URL(window.location.href);
    url.searchParams.set("subject", s);
    url.searchParams.delete("skill");
    window.history.replaceState(null, "", url);
  }, []);

  return { subject: effective, setSubject, ready };
}

export function SubjectTabs({
  value,
  onChange,
  learner,
  className,
}: {
  value: Subject;
  onChange: (s: Subject) => void;
  learner?: Profile | null;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label="Môn học" className={cn("flex gap-2", className)}>
      {practiceSubjectsFor(learner).map((id) => {
        const s = subjectById(id, learner);
        const on = id === value;
        return (
          <button
            key={id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(id)}
            className={cn(
              "flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition-colors",
              on ? "border-transparent" : "border-line bg-white text-sub hover:text-ink",
            )}
            style={on ? { background: s.bg, color: s.color } : undefined}
          >
            <span aria-hidden>{s.icon}</span>
            {s.name}
          </button>
        );
      })}
    </div>
  );
}
