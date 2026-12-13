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

export function Sidebar({ items, activeHref, renderLink, ariaLabel = "Main" }: SidebarProps) {
  return (
    <nav className="app-sidebar" aria-label={ariaLabel}>
      {items.map((item) =>
        renderLink({
          item,
          isActive: item.href === activeHref,
          className: "app-sidebar__link",
        }),
      )}
    </nav>
  );
}
