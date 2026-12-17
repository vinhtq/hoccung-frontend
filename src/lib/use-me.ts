"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError, api, type Me } from "@/lib/api";

/** Loads the session; sends the visitor to /dang-nhap when there is none. */
export function useMe() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<unknown>(null);

  const reload = useCallback(async () => {
    try {
      setMe(await api.me());
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) router.replace("/dang-nhap");
      else setError(e);
    }
  }, [router]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { me, error, reload };
}
