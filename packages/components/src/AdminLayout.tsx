import type { ReactNode } from "react";
import { HeaderBar } from "./HeaderBar.js";

export interface AdminLayoutProps {
  brand: ReactNode;
  headerActions?: ReactNode;
  sidebar: ReactNode;
  children: ReactNode;
}

export function AdminLayout({ brand, headerActions, sidebar, children }: AdminLayoutProps) {
  return (
    <div className="admin-layout">
      <HeaderBar brand={brand} actions={headerActions} />
      <div className="admin-layout__body">
        {sidebar}
        <main className="admin-layout__content">{children}</main>
      </div>
    </div>
  );
}
