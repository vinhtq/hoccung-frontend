"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Card, Input, Label, Notice } from "@/components/ui/card";
import { api, type BookSeries, type ChallengeNotice, errorText, type Profile } from "@/lib/api";
import { useMe } from "@/lib/use-me";

const AVATAR_BG = ["#F3E8FF", "#E0F2FE", "#DCFCE7", "#FEF3C7", "#FFE4E6", "#EDE9FE"];

function daysLeft(iso: string | null) {
  if (!iso) return null;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

// Phụ huynh · Tổng quan (first cut): trial banner, "Ai đang học?", add, edit or delete a child profile.
export default function ParentHome() {
  const { me, reload } = useMe();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!me) return <div className="min-h-dvh" />;
  const trialDays = me.family.status === "trial" ? daysLeft(me.family.trial_ends_at) : null;

  async function startLearning(p: Profile) {
    setBusy(p.id);
    try {
      await api.activateProfile(p.id);
      router.push("/hoc");
    } catch (e) {
      setError(errorText(e));
      setBusy(null);
    }
  }

  return (
    <div className="min-h-dvh">
      <AppHeader me={me} />
      <main className="mx-auto max-w-[1200px] px-6 py-8">
        {trialDays !== null && (
          <Notice tone={trialDays <= 2 ? "warn" : "info"} className="mb-6">
            {trialDays > 0
              ? `Dùng thử miễn phí: còn ${trialDays} ngày. Không tự động trừ tiền khi hết hạn.`
              : "Dùng thử đã kết thúc. Chọn gói để các con luyện tập tiếp."}
          </Notice>
        )}

        <ChallengeNotices />
        <WeeklyEmail />

        <h1 className="text-[28px] font-extrabold">Ai đang học?</h1>
        <p className="mt-1 text-sub">Chọn hồ sơ để vào học trên máy này.</p>
        {error && (
          <Notice tone="bad" className="mt-4">
            {error}
          </Notice>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {me.profiles.map((p, i) => (
            <Card key={p.id} className="relative flex flex-col items-center p-6 text-center">
              <button
                onClick={() => setEditing(p)}
                className="absolute right-3 top-3 rounded-lg px-2 py-1 text-sm font-semibold text-sub hover:bg-violet/10 hover:text-violet"
                aria-label={`Sửa hồ sơ ${p.display_name}`}
              >
                ✎ Sửa
              </button>
              <div
                className="grid h-20 w-20 place-items-center rounded-full text-3xl font-extrabold text-violet"
                style={{ background: AVATAR_BG[i % AVATAR_BG.length] }}
              >
                {p.display_name.slice(0, 1).toUpperCase()}
              </div>
              <div className="mt-3 text-lg font-bold">{p.display_name}</div>
              <div className="text-sm text-sub">
                {p.age} tuổi{p.grade ? ` · lớp ${p.grade}` : ""}
                {p.kids_mode ? " · giao diện bé" : ""}
              </div>
              <Button className="mt-4 w-full" onClick={() => startLearning(p)} disabled={busy !== null}>
                {busy === p.id ? "Đang mở…" : "Vào học"}
              </Button>
              <Link href={`/phu-huynh/bao-cao/${p.id}`} className="mt-3 text-sm font-semibold text-violet">
                Báo cáo &amp; giao bài
              </Link>
            </Card>
          ))}
          <button
            onClick={() => setAdding(true)}
            className="grid min-h-[220px] place-items-center rounded-[20px] border-2 border-dashed border-line bg-white/50 text-sub hover:border-violet hover:text-violet"
          >
            <span className="text-center">
              <span className="block text-4xl">＋</span>
              <span className="font-semibold">Thêm hồ sơ của con</span>
            </span>
          </button>
        </div>

        {adding && <ProfileForm onDone={() => (setAdding(false), void reload())} onCancel={() => setAdding(false)} />}
        {editing && (
          <ProfileForm
            existing={editing}
            onDone={() => (setEditing(null), void reload())}
            onCancel={() => setEditing(null)}
          />
        )}
      </main>
    </div>
  );
}

/** Creates a profile, or with `existing` edits it and offers the (soft) delete. */
function ProfileForm({
  existing,
  onDone,
  onCancel,
}: {
  existing?: Profile;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(existing?.display_name ?? "");
  const [year, setYear] = useState(existing ? String(existing.birth_year) : "");
  const [grade, setGrade] = useState(existing?.grade ? String(existing.grade) : "");
  // One textbook series for everyone (Kết nối tri thức, the most used); no longer asked (23/12/2026).
  const series: BookSeries = "kntt";
  const [fun, setFun] = useState(existing?.fun_effects ?? true);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const thisYear = new Date().getFullYear();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const birth = Number(year);
    if (!birth || thisYear - birth < 6) {
      setError("Học cùng dành cho các bạn từ 6 tuổi.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = {
        display_name: name.trim(),
        birth_year: birth,
        grade: grade ? Number(grade) : null,
        book_series: series,
      };
      // Sent only when changed: left alone, it follows the grade (on for lớp 1–5).
      if (existing) await api.updateProfile(existing.id, fun !== existing.fun_effects ? { ...body, fun_effects: fun } : body);
      else await api.createProfile(body);
      onDone();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing) return;
    setBusy(true);
    setError(null);
    try {
      await api.deleteProfile(existing.id);
      onDone();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-ink/40 p-6" onClick={onCancel}>
      <Card className="w-full max-w-[480px] p-8" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-extrabold">{existing ? "Sửa hồ sơ" : "Hồ sơ của con"}</h2>
        <p className="mt-1 text-sm text-sub">Con không cần email hay mật khẩu. Phụ huynh quản lý hồ sơ này.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <Label htmlFor="name">Tên gọi</Label>
            <Input id="name" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Minh" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="year">Năm sinh</Label>
              <Input
                id="year"
                required
                inputMode="numeric"
                value={year}
                onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="2014"
              />
            </div>
            <div>
              <Label htmlFor="grade">Lớp (không bắt buộc)</Label>
              <select
                id="grade"
                className="h-11 w-full rounded-xl border border-line bg-white px-3 text-[15px]"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
              >
                <option value="">Chưa chọn</option>
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    Lớp {i + 1}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {existing && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 accent-violet-600"
                checked={fun}
                onChange={(e) => setFun(e.target.checked)}
              />
              <span>
                <span className="block text-sm font-semibold">Hiệu ứng vui khi trả lời đúng</span>
                <span className="block text-xs text-sub">
                  Sao ⭐, pháo giấy, tiếng «ting» và sticker sưu tập. Mặc định bật cho lớp 1–5.
                </span>
              </span>
            </label>
          )}
          {error && <Notice tone="bad">{error}</Notice>}
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={onCancel}>
              Hủy
            </Button>
            <Button type="submit" className="flex-1" disabled={busy}>
              {busy ? "Đang lưu…" : existing ? "Lưu" : "Tạo hồ sơ"}
            </Button>
          </div>
          {existing && !confirming && (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="w-full pt-2 text-sm font-semibold text-red-600 hover:underline"
            >
              Xoá hồ sơ
            </button>
          )}
          {existing && confirming && (
            <Notice tone="bad">
              <p>
                Xoá hồ sơ của {existing.display_name}? Hồ sơ sẽ không còn trong danh sách và con không vào học
                bằng hồ sơ này được nữa. Nếu cần lấy lại, phụ huynh liên hệ Học cùng.
              </p>
              <div className="mt-3 flex gap-3">
                <Button type="button" variant="secondary" className="flex-1" onClick={() => setConfirming(false)}>
                  Không xoá
                </Button>
                <Button type="button" className="flex-1 bg-red-600" onClick={remove} disabled={busy}>
                  {busy ? "Đang xoá…" : "Xoá"}
                </Button>
              </div>
            </Notice>
          )}
        </form>
      </Card>
    </div>
  );
}

/** Challenges the children finished (a parent's reward on a homework set): shown until dismissed. */
function WeeklyEmail() {
  const [state, setState] = useState<{ on: boolean; email: string } | null>(null);
  useEffect(() => {
    api.weeklyEmail().then(setState, () => {});
  }, []);
  if (!state) return null;
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-line">
      <span aria-hidden>✉️</span>
      <span className="flex-1">
        {state.on
          ? `Mỗi tối Chủ nhật, Học cùng gửi tóm tắt tuần học của con đến ${state.email}.`
          : "Email tóm tắt tuần học của con đang tắt."}
      </span>
      <button
        type="button"
        onClick={async () => setState(await api.setWeeklyEmail(!state.on))}
        className="font-bold text-violet hover:underline"
      >
        {state.on ? "Tắt email" : "Bật email hằng tuần"}
      </button>
    </div>
  );
}

function ChallengeNotices() {
  const [list, setList] = useState<ChallengeNotice[]>([]);
  useEffect(() => {
    api.challenges().then(setList, () => {});
  }, []);
  if (!list.length) return null;
  return (
    <div className="mb-6 space-y-2">
      {list.map((c) => (
        <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200">
          <span className="text-2xl" aria-hidden>
            {c.kind === "goal" ? "🎯" : "🏆"}
          </span>
          <div className="min-w-0 flex-1 text-sm">
            {c.kind === "goal" ? (
              <>
                <b>{c.name}</b> đã đủ sao cho mục tiêu: <b>{c.title}</b> ({c.challenge})
              </>
            ) : (
              <>
                <b>{c.name}</b> đã làm xong «{c.title}». Phần thưởng đã hứa: <b>{c.challenge}</b>
              </>
            )}
            <span className="text-sub"> · {new Date(c.done_at).toLocaleString("vi-VN")}</span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              if (c.kind === "goal") await api.childGoalGiven(c.profile_id);
              else await api.challengeSeen(c.id);
              setList((l) => l.filter((x) => x.id !== c.id));
            }}
          >
            {c.kind === "goal" ? "🎁 Đã trao thưởng" : "Đã biết"}
          </Button>
        </div>
      ))}
    </div>
  );
}
