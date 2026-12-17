"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useMe } from "@/lib/use-me";

/** The active learner on this device; sends the visitor to the parent area when there is none. */
export function useLearner() {
  const { me } = useMe();
  const router = useRouter();
  useEffect(() => {
    if (me && !me.active_profile_id) router.replace("/phu-huynh");
  }, [me, router]);
  const profile = me?.profiles.find((p) => p.id === me.active_profile_id) ?? null;
  return { me, profile };
}
