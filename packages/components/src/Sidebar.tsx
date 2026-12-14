import { useState, type ReactNode } from "react";

export interface SidebarItem {
  href: string;
  label: string;
  children?: SidebarItem[];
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

const sidebarChildLinkClassName =
  "rounded-md py-1.5 pr-3 pl-7 text-sm text-muted-foreground no-underline hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-foreground";

function containsActiveChild(item: SidebarItem, activeHref: string): boolean {
  return item.children?.some((child) => child.href === activeHref) ?? false;
}

function SidebarGroup({
  item,
  activeHref,
  renderLink,
}: {
  item: SidebarItem;
  activeHref: string;
  renderLink: SidebarProps["renderLink"];
}) {
  const [isExpanded, setIsExpanded] = useState(() => containsActiveChild(item, activeHref));

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        {item.label}
        <svg
          width={14}
          height={14}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={isExpanded ? "rotate-180 transition-transform" : "transition-transform"}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {isExpanded && (
        <div className="flex flex-col gap-0.5">
          {item.children?.map((child) =>
            renderLink({
              item: child,
              isActive: child.href === activeHref,
              className: sidebarChildLinkClassName,
            }),
          )}
        </div>
      )}
    </div>
  );
}

export function Sidebar({ items, activeHref, renderLink, ariaLabel = "Main" }: SidebarProps) {
  return (
    <nav
      className="flex min-w-52 flex-col gap-1 border-r border-border bg-card p-4 md:flex-col md:overflow-visible md:border-b-0 max-md:flex-row max-md:overflow-x-auto max-md:border-b max-md:border-r-0"
      aria-label={ariaLabel}
    >
      {items.map((item) =>
        item.children && item.children.length > 0 ? (
          <SidebarGroup
            key={item.href}
            item={item}
            activeHref={activeHref}
            renderLink={renderLink}
          />
        ) : (
          renderLink({
            item,
            isActive: item.href === activeHref,
            className: sidebarLinkClassName,
          })
        ),
      )}
    </nav>
  );
}
