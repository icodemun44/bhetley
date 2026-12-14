"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { ParticipantKind } from "@nepchat/types";
import { buttonVariants, cn, IconButton } from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";
import { ME_QUERY_KEY, useMe } from "./useMe";

export function HeaderAuthAction() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const meQuery = useMe();

  async function handleLogout(): Promise<void> {
    await apiClient.auth.logout().catch(() => undefined);
    await queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    router.refresh();
  }

  if (meQuery.data === undefined) return null;

  if (meQuery.data.kind === ParticipantKind.Guest) {
    return (
      <Link href="/login" className={cn(buttonVariants({ size: "sm" }), "rounded-full")}>
        Sign in
      </Link>
    );
  }

  return (
    <span className="flex items-center gap-2 rounded-full bg-muted py-1 pr-1 pl-1 sm:pl-3">
      <Link
        href="/account"
        className="hidden max-w-28 truncate text-sm font-medium text-foreground hover:underline sm:inline"
      >
        {meQuery.data.user?.nickname ?? "Account"}
      </Link>
      <IconButton
        icon={<LogOut size={16} />}
        label="Sign out"
        size="sm"
        onClick={() => void handleLogout()}
      />
    </span>
  );
}
