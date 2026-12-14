"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Coins, History, Sparkles, Users, Video } from "lucide-react";
import { ParticipantKind } from "@bhetly/types";
import { HeaderBar } from "@bhetly/components";
import { Logo } from "@bhetly/design-system";
import { useMe } from "@/features/auth/useMe";
import { HeaderAuthAction } from "@/features/auth/HeaderAuthAction";
import { ThemeToggle } from "@/features/theme/ThemeToggle";
import { CoinBalanceBadge } from "@/features/coins/CoinBalanceBadge";
import { NavLink } from "./NavLink";
import { HeaderQuestAction } from "./HeaderQuestAction";

const SCROLL_CONTRACT_THRESHOLD_PX = 24;

export function SiteHeader() {
  const [isScrolled, setIsScrolled] = useState(false);
  const meQuery = useMe();
  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;

  useEffect(() => {
    const handleScroll = (): void => {
      setIsScrolled(window.scrollY > SCROLL_CONTRACT_THRESHOLD_PX);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <HeaderBar
      variant={isScrolled ? "floating" : "flush"}
      sticky
      brand={
        <Link href="/" aria-label="Bhetly home">
          <Logo size={42} />
        </Link>
      }
      nav={
        <>
          <NavLink href="/chat" icon={<Video size={15} />} label="Chat" emphasis />
          {isSignedIn && (
            <>
              <NavLink href="/connections" icon={<Users size={15} />} label="Connections" />
              <NavLink href="/history" icon={<History size={15} />} label="History" />
              <NavLink href="/coins" icon={<Coins size={15} />} label="Coins" />
            </>
          )}
          <NavLink href="/pricing" icon={<Sparkles size={15} />} label="Pricing" />
        </>
      }
      actions={
        <span className="flex items-center gap-3">
          <ThemeToggle />
          <CoinBalanceBadge />
          {isSignedIn && <HeaderQuestAction />}
          <HeaderAuthAction />
        </span>
      }
    />
  );
}
