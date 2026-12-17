"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useMe } from "@/lib/use-me";

// The app's front door: learners go back to their session, everyone else to the parent area.
export default function Home() {
  const { me } = useMe();
  const router = useRouter();
  useEffect(() => {
    if (me) router.replace(me.active_profile_id ? "/hoc" : "/phu-huynh");
  }, [me, router]);
  return (
    <main className="grid min-h-dvh place-items-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-violet-100 border-t-violet" />
    </main>
  );
}
