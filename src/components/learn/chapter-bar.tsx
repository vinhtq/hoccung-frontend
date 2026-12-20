"use client";

import { BookOpen } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { api, type Book, errorText, type Subject } from "@/lib/api";
import { cn } from "@/lib/cn";

// "Trên lớp đang học": the chapter and lesson of the learner's textbook this week, and a way to
// say where the class really is. Practice and suggestions start from that lesson.
export function ChapterBar({ subject, onPractise }: { subject: Subject; onPractise: (skill: string) => void }) {
  const [book, setBook] = useState<Book | null>(null);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBook(null);
    api.book(subject).then(setBook, () => setBook(null)); // no book data: the bar stays hidden
  }, [subject]);

  if (!book || book.chapters.length === 0) return null;
  const chapter = book.chapters.find((c) => c.code === book.current?.chapter);
  const lesson = chapter?.lessons.find((l) => l.n === book.current?.lesson);
  const skill = lesson?.skills[0];

  async function pick(code: string | null) {
    try {
      setBook(await api.setChapter(code, subject));
      setPicking(false);
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <div className="mb-6 rounded-[20px] border border-line bg-violet-50 px-5 py-4">
      <div className="flex flex-wrap items-center gap-4">
        <BookOpen className="h-7 w-7 shrink-0 text-violet" />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-sub">
            Trên lớp đang học · {book.series_name} · lớp {book.grade}
          </div>
          <div className="truncate font-extrabold">
            {chapter ? `Chương ${chapter.n}. ${chapter.name}` : "Chưa bắt đầu năm học"}
          </div>
          {lesson && (
            <div className="truncate text-sm">
              Bài {lesson.n}. {lesson.name}
            </div>
          )}
        </div>
        {skill && (
          <Button size="sm" variant="secondary" onClick={() => onPractise(skill.code)}>
            Luyện bài này
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => setPicking((v) => !v)}>
          Đổi chương
        </Button>
      </div>
      {picking && (
        <div className="mt-4 border-t border-line pt-4">
          <p className="mb-2 text-sm text-sub">
            Học cùng tự tính theo lịch năm học (tuần {book.week}). Nếu lớp học nhanh hay chậm hơn, chọn đúng chương con
            đang học trên lớp.
          </p>
          <div className="grid gap-1 sm:grid-cols-2">
            {book.chapters.map((c) => (
              <button
                key={c.code}
                onClick={() => pick(c.code)}
                className={cn(
                  "rounded-xl px-3 py-2 text-left text-sm hover:bg-white",
                  c.code === book.current?.chapter && "bg-white font-bold",
                  c.status === "upcoming" && "text-sub",
                )}
              >
                {c.status === "done" ? "✓ " : c.status === "current" ? "● " : "○ "}
                Chương {c.n}. {c.name}
              </button>
            ))}
          </div>
          {book.picked && (
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => pick(null)}>
              Theo lịch năm học
            </Button>
          )}
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
