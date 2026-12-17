"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api, errorText } from "@/lib/api";

// Opened from the email link. Screen 09 · state 2 when the link is expired or already used.
function Verify() {
  const params = useSearchParams();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const once = useRef(false);

  useEffect(() => {
    if (once.current) return;
    once.current = true;
    const token = params.get("token");
    if (!token) {
      setError("Liên kết không đúng.");
      return;
    }
    api
      .verify(token)
      .then(() => router.replace("/phu-huynh"))
      .catch((e) => setError(errorText(e)));
  }, [params, router]);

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
