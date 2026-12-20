"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api, errorText } from "@/lib/api";

// Opened from the email link. Screen 09 · state 2 when the link is expired or already used.
// A link asked for in the iPad/Android app (`&app=1`) opens the app instead: a link works once, so
// the browser must not use it first. Later, Apple universal links open the app straight away.
function Verify() {
  const params = useSearchParams();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [inBrowser, setInBrowser] = useState(false);
  const once = useRef(false);
  const token = params.get("token");
  const forApp = params.get("app") === "1" && !inBrowser;
  const appLink = `hoccung://xac-thuc?token=${encodeURIComponent(token ?? "")}`;

  useEffect(() => {
    if (forApp && token) window.location.href = appLink;
  }, [forApp, token, appLink]);

  useEffect(() => {
    if (forApp || once.current) return;
    once.current = true;
    if (!token) {
      setError("Liên kết không đúng.");
      return;
    }
    api
      .verify(token)
      .then(() => router.replace("/phu-huynh"))
      .catch((e) => setError(errorText(e)));
  }, [forApp, token, router]);

  if (forApp && token) {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <Card className="w-full max-w-[440px] p-10 text-center">
          <img src="/mascot/avatar.png" alt="" width={72} height={72} className="mx-auto h-[72px] w-[72px]" />
          <h1 className="mt-5 text-xl font-extrabold">Mở ứng dụng Học cùng để đăng nhập</h1>
          <p className="mt-2 text-sub">Liên kết này được gửi từ ứng dụng trên máy tính bảng.</p>
          <a href={appLink}>
            <Button className="mt-6 w-full">Mở ứng dụng Học cùng</Button>
          </a>
          <button onClick={() => setInBrowser(true)} className="mt-4 text-sm font-semibold text-sub hover:text-ink">
            Đăng nhập trên trình duyệt này
          </button>
        </Card>
      </main>
    );
  }

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <Card className="w-full max-w-[440px] p-10 text-center">
        {error ? (
          <>
            <div className="mx-auto grid h-[72px] w-[72px] place-items-center rounded-full bg-warn-bg text-3xl">⌛</div>
            <h1 className="mt-5 text-xl font-extrabold">Liên kết này không dùng được nữa</h1>
            <p className="mt-2 text-sub">{error}</p>
            <p className="mt-1 text-sm text-sub">Để bảo vệ tài khoản, mỗi liên kết chỉ dùng một lần.</p>
            <Link href="/dang-nhap">
              <Button className="mt-6 w-full">Gửi liên kết mới</Button>
            </Link>
          </>
        ) : (
          <>
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-violet-100 border-t-violet" />
            <p className="mt-5 font-semibold">Đang đăng nhập…</p>
          </>
        )}
      </Card>
    </main>
  );
}

export default function VerifyPage() {
  return (
    <Suspense>
      <Verify />
    </Suspense>
  );
}
