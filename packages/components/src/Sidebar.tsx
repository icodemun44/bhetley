import type { ReactNode } from "react";

export interface SidebarItem {
  href: string;
  label: string;
}

export interface SidebarLinkRenderProps {
  item: SidebarItem;
  isActive: boolean;
  className: string;
}

export interface SidebarProps {
  items: SidebarItem[];
  activeHref: string;
  renderLink: (props: SidebarLinkRenderProps) => ReactNode;
  ariaLabel?: string;
}

const sidebarLinkClassName =
  "rounded-md px-3 py-2 text-sm text-muted-foreground no-underline hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-foreground";

export function Sidebar({ items, activeHref, renderLink, ariaLabel = "Main" }: SidebarProps) {
  return (
    <nav
      className="flex min-w-52 flex-col gap-1 border-r border-border bg-card p-4 md:flex-col md:overflow-visible md:border-b-0 max-md:flex-row max-md:overflow-x-auto max-md:border-b max-md:border-r-0"
      aria-label={ariaLabel}
    >
      {items.map((item) =>
        renderLink({
          item,
          isActive: item.href === activeHref,
          className: sidebarLinkClassName,
        }),
      )}
    </nav>
  );
}
