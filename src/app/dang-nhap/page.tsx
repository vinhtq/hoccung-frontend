"use client";

import { useState } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Card, Input, Label, Notice } from "@/components/ui/card";
import { api, errorText } from "@/lib/api";

// Screen 01 · Đăng nhập / Đăng ký (Penpot "App · Đăng ký & Onboarding"), and 09 · link sent.
export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api.requestLink(email.trim());
      setSentTo(email.trim());
      setDevLink(r.dev_link ?? null);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-[620px_1fr]">
      <section className="bg-brand relative hidden flex-col justify-between p-16 text-white lg:flex">
        <Logo white className="h-12 w-fit" />
        <div>
          <h1 className="text-5xl leading-[1.12] font-extrabold">
            Người bạn học AI,
            <br />
            không bịa đáp án.
          </h1>
          <ul className="mt-8 space-y-3 text-[17px] font-semibold text-white/95">
            <li>✓ Mọi câu trả lời kèm nguồn hoặc được kiểm tra bằng công cụ</li>
            <li>✓ Bài tập vừa sức, báo cáo cho phụ huynh mỗi tuần</li>
            <li>✓ Toán, Lý, Hoá, Tiếng Anh, Ngữ văn, Lập trình</li>
          </ul>
        </div>
        <p className="text-sm font-semibold text-white/80">Dùng thử 7 ngày miễn phí · không cần thẻ</p>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-[520px]">
          <Logo className="mb-8 h-10 lg:hidden" />
          {sentTo ? (
            <Card className="p-10 text-center">
              <div className="mx-auto grid h-[72px] w-[72px] place-items-center rounded-full bg-violet-100 text-3xl text-violet">
                ✉
              </div>
              <h2 className="mt-5 text-2xl font-extrabold">Kiểm tra email của bạn</h2>
              <p className="mt-2 text-sub">
                Đã gửi liên kết đăng nhập tới
                <br />
                <b className="text-ink">{sentTo}</b>
              </p>
              <ul className="mt-6 space-y-1 rounded-xl bg-bg p-4 text-left text-sm text-sub">
                <li>• Liên kết dùng được 1 lần, trong 15 phút</li>
                <li>• Không thấy? Xem thư mục Spam / Quảng cáo</li>
                <li>• Mở trên chính máy này để vào luôn</li>
              </ul>
              {devLink && (
                <Notice tone="warn" className="mt-4 text-left">
                  Chế độ phát triển:{" "}
                  <a className="underline" href={devLink.replace(/^https?:\/\/[^/]+/, "")}>
                    mở liên kết đăng nhập
                  </a>
                </Notice>
              )}
              <Button variant="secondary" className="mt-6 w-full" onClick={() => send()} disabled={busy}>
                Gửi lại
              </Button>
              <button className="mt-4 text-sm font-semibold text-violet" onClick={() => setSentTo(null)}>
                Sai email? Nhập lại
              </button>
            </Card>
          ) : (
            <Card className="p-10">
              <h2 className="text-[28px] font-extrabold">Chào mừng đến Học cùng 👋</h2>
              <p className="mt-2 text-[15px] text-sub">
                Phụ huynh tạo tài khoản trước, sau đó thêm hồ sơ cho con. Học sinh từ 16 tuổi có thể tự đăng ký.
              </p>
              <Button variant="secondary" className="mt-7 w-full" disabled title="Sắp có">
                <span className="font-bold text-[#4285F4]">G</span> Tiếp tục với Google (sắp có)
              </Button>
              <div className="my-5 flex items-center gap-3 text-sm text-sub">
                <span className="h-px flex-1 bg-line" />
                hoặc
                <span className="h-px flex-1 bg-line" />
              </div>
              <form onSubmit={send}>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="ten@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {error && (
                  <Notice tone="bad" className="mt-3">
                    {error}
                  </Notice>
                )}
                <Button type="submit" className="mt-6 w-full" disabled={busy || !email}>
                  {busy ? "Đang gửi…" : "Gửi liên kết đăng nhập"}
                </Button>
              </form>
              <p className="mt-3 text-center text-[13px] text-sub">
                Chúng tôi gửi một liên kết vào email, không cần mật khẩu.
              </p>
              <hr className="my-6 border-line" />
              <p className="text-xs leading-relaxed text-sub">
                Khi tiếp tục, bạn đồng ý với Điều khoản sử dụng và Chính sách quyền riêng tư. Học cùng là trang web
                luyện học: con tự luyện tập với sự hỗ trợ của AI.
              </p>
            </Card>
          )}
        </div>
      </section>
    </main>
  );
}
