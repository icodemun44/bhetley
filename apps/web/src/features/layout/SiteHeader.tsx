import Link from "next/link";
import { Coins, History, MessageCircleHeart, Sparkles, Users, Video } from "lucide-react";
import { HeaderBar } from "@nepchat/components";
import { HeaderAuthAction } from "@/features/auth/HeaderAuthAction";
import { LanguageToggle } from "@/features/i18n/LanguageToggle";
import { ThemeToggle } from "@/features/theme/ThemeToggle";
import { CoinBalanceBadge } from "@/features/coins/CoinBalanceBadge";
import { NavLink } from "./NavLink";

export function SiteHeader() {
  return (
    <HeaderBar
      variant="floating"
      brand={
        <Link
          href="/"
          className="font-display flex items-center gap-2 font-bold text-foreground hover:text-primary"
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <MessageCircleHeart size={18} />
          </span>
          Bhetley
        </Link>
      }
      nav={
        <>
          <NavLink href="/chat" icon={<Video size={15} />} label="Chat" />
          <NavLink href="/connections" icon={<Users size={15} />} label="Connections" />
          <NavLink href="/history" icon={<History size={15} />} label="History" />
          <NavLink href="/coins" icon={<Coins size={15} />} label="Coins" />
          <NavLink href="/pricing" icon={<Sparkles size={15} />} label="Pricing" />
        </>
      }
      actions={
        <span className="flex items-center gap-3">
          <ThemeToggle />
          <LanguageToggle />
          <CoinBalanceBadge />
          <HeaderAuthAction />
        </span>
      }
    />
  );
}
