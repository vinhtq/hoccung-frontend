"use client";

import { useEffect, useState } from "react";
import { AppHeader } from "@/components/app-header";
import { Card, Notice } from "@/components/ui/card";
import { api, errorText } from "@/lib/api";
import { useMe } from "@/lib/use-me";

type Overview = Awaited<ReturnType<typeof api.adminOverview>>;

// Admin · Tổng quan (first cut). The backend checks the admin role on every /v1/admin route.
export default function AdminPage() {
  const { me } = useMe();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (me?.user.role === "admin") api.adminOverview().then(setData).catch((e) => setError(errorText(e)));
  }, [me]);

  if (!me) return <div className="min-h-dvh" />;
  return (
    <div className="min-h-dvh">
      <AppHeader me={me} />
      <main className="mx-auto max-w-[1200px] px-6 py-8">
        <h1 className="text-[28px] font-extrabold">Quản lý · Tổng quan</h1>
        {me.user.role !== "admin" && (
          <Notice tone="bad" className="mt-4">
            Trang này chỉ dành cho quản trị viên.
          </Notice>
        )}
        {error && (
          <Notice tone="bad" className="mt-4">
            {error}
          </Notice>
        )}
        {data && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Stat label="Gia đình" value={data.families} />
            <Stat label="Học sinh" value={data.learners} />
            <Stat label={`Lượt AI hôm nay (${data.today.day})`} value={data.today.ai_turns} />
            <Stat label="Chi phí AI hôm nay" value={`${data.today.cost_vnd.toLocaleString("vi-VN")}đ`} />
            <Stat label="Câu trả lời bị báo sai" value={data.reported_wrong} />
          </div>
        )}
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <Card className="p-5">
      <div className="text-sm text-sub">{label}</div>
      <div className="mt-2 text-3xl font-extrabold">{value}</div>
    </Card>
  );
}
