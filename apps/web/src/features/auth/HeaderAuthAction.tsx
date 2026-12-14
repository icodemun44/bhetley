"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, User, UserRound } from "lucide-react";
import { ParticipantKind } from "@nepchat/types";
import {
  buttonVariants,
  cn,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  IconButton,
} from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";
import { ME_QUERY_KEY, useMe } from "./useMe";

export function HeaderAuthAction() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const meQuery = useMe();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  async function handleLogout(): Promise<void> {
    setIsMenuOpen(false);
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
    <>
      <IconButton
        icon={<User size={18} />}
        label="Account"
        onClick={() => setIsMenuOpen(true)}
        className="rounded-full"
      />
      <Dialog open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserRound size={18} className="text-primary" />
              {meQuery.data.user?.nickname ?? "Account"}
            </DialogTitle>
          </DialogHeader>
          <nav className="flex flex-col gap-1">
            <Link
              href="/account"
              onClick={() => setIsMenuOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <UserRound size={16} aria-hidden="true" />
              Profile
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive-surface"
            >
              <LogOut size={16} aria-hidden="true" />
              Sign out
            </button>
          </nav>
        </DialogContent>
      </Dialog>
    </>
  );
}
