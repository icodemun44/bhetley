import type { ReactNode } from "react";

export interface HeaderBarProps {
  brand: ReactNode;
  actions?: ReactNode;
}

export function HeaderBar({ brand, actions }: HeaderBarProps) {
  return (
    <header className="app-header">
      <div className="app-header__brand">{brand}</div>
      {actions !== undefined && <div className="app-header__actions">{actions}</div>}
    </header>
  );
}
