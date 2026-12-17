"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { api, type Me } from "@/lib/api";

export function AppHeader({ me, children }: { me: Me; children?: React.ReactNode }) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-4 px-6">
        <Link href="/phu-huynh">
          <Logo className="h-8" />
        </Link>
        <div className="flex-1" />
        {children}
        {me.user.role === "admin" && (
          <Link href="/admin" className="text-sm font-semibold text-violet">
            Quản lý
          </Link>
        )}
        <span className="hidden text-sm text-sub sm:inline">{me.user.email}</span>
        <Button
          variant="secondary"
          size="sm"
          onClick={async () => {
            await api.logout().catch(() => undefined);
            router.replace("/dang-nhap");
          }}
        >
          Đăng xuất
        </Button>
      </div>
    </header>
  );
}
