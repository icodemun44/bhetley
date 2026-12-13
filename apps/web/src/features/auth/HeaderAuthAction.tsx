"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import type { MeResult } from "@nepchat/client";
import { ParticipantKind } from "@nepchat/types";
import { buttonVariants, cn, IconButton } from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";

const GUEST_ME_RESULT: MeResult = { kind: ParticipantKind.Guest, user: null };

export function HeaderAuthAction() {
  const router = useRouter();
  const [me, setMe] = useState<MeResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiClient.auth
      .me()
      .then((result) => {
        if (!cancelled) setMe(result);
      })
      .catch(() => {
        if (!cancelled) setMe(GUEST_ME_RESULT);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLogout(): Promise<void> {
    await apiClient.auth.logout().catch(() => undefined);
    setMe(GUEST_ME_RESULT);
    router.refresh();
  }

  if (me === null) return null;

  if (me.kind === ParticipantKind.Guest) {
    return (
      <Link href="/login" className={cn(buttonVariants({ size: "sm" }), "rounded-full")}>
        Sign in
      </Link>
    );
  }

  return (
    <span className="flex items-center gap-2 rounded-full bg-muted py-1 pl-3 pr-1">
      <span className="text-sm font-medium text-foreground">{me.user?.nickname ?? "Account"}</span>
      <IconButton
        icon={<LogOut size={16} />}
        label="Sign out"
        size="sm"
        onClick={() => void handleLogout()}
      />
    </span>
  );
}
