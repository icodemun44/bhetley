"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@nepchat/design-system";

export interface NavLinkProps {
  href: string;
  icon: ReactNode;
  label: string;
  emphasis?: boolean;
}

export function NavLink({ href, icon, label, emphasis = false }: NavLinkProps) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-colors",
        isActive
          ? "bg-accent font-semibold text-accent-foreground"
          : emphasis
            ? "bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
            : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {icon}
      {label}
    </Link>
  );
}
