"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { RewardLayer } from "@/components/fun/reward-layer";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { api, type Profile } from "@/lib/api";
import { cn } from "@/lib/cn";

const TABS = [
  { href: "/hoc", label: "Hỏi bài" },
  { href: "/luyen-tap", label: "Luyện tập" },
  { href: "/bai-tap", label: "Bài tập" },
  { href: "/tien-do", label: "Tiến độ" },
];

/** The learner's top bar: the four learner areas, who is learning, and "Đổi người học". */
export function LearnerHeader({ profile, children }: { profile: Profile; children?: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const fun = profile.fun_effects ?? profile.school_level === "primary";
  const tabs = [...TABS, { href: "/vui-choi", label: fun ? "Vui chơi 🎈" : "Thử thách" }];
  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-white px-5">
      <Logo className="h-8" />
      <nav className="ml-2 flex gap-1">
        {tabs.map((t) => {
          const active = path === t.href || path.startsWith(`${t.href}/`);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={cn(
                "rounded-full px-3.5 py-2 text-sm font-semibold text-sub hover:bg-violet-50 hover:text-violet",
                active && "bg-violet-50 text-violet",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      <div className="flex-1" />
      {children}
      <RewardLayer initialStars={profile.stars ?? 0} fun={profile.fun_effects ?? profile.school_level === "primary"} />
      <span className="hidden text-sm font-semibold lg:inline">{profile.display_name}</span>
      <Button
        variant="secondary"
        size="sm"
        onClick={async () => {
          await api.deactivateProfile();
          router.push("/phu-huynh");
        }}
      >
        Đổi người học
      </Button>
    </header>
  );
}
