"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { MeResult } from "@nepchat/client";
import { apiClient } from "@/lib/api-client";

export function AuthStatusBanner() {
  const [me, setMe] = useState<MeResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    void apiClient.auth.me().then((result) => {
      if (!cancelled) setMe(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!me || me.kind === "GUEST") {
    return (
      <p className="page-shell__notice">
        Browsing as a guest. <Link href="/login">Sign in</Link> to follow people and send messages.
      </p>
    );
  }

  return (
    <p className="page-shell__notice">
      Signed in{me.user?.nickname ? ` as ${me.user.nickname}` : ""}.
    </p>
  );
}
