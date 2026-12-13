import type { ReactNode } from "react";
import { SkipLink } from "@nepchat/design-system";
import { HeaderBar } from "./HeaderBar.js";

export interface AdminLayoutProps {
  brand: ReactNode;
  headerActions?: ReactNode;
  sidebar: ReactNode;
  children: ReactNode;
}

export function AdminLayout({ brand, headerActions, sidebar, children }: AdminLayoutProps) {
  return (
    <div className="grid min-h-screen grid-rows-[auto_1fr] bg-background">
      <SkipLink />
      <HeaderBar brand={brand} actions={headerActions} />
      <div className="grid min-h-0 grid-cols-[auto_1fr] max-md:grid-cols-1">
        {sidebar}
        <main id="main-content" className="overflow-y-auto p-5">
          {children}
        </main>
      </div>
    </div>
  );
}
