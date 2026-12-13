import { Link, Route, Routes, useLocation } from "react-router-dom";
import { AdminLayout, Sidebar, type SidebarItem } from "@nepchat/components";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { PlatformConfigPage } from "./features/platform-config/PlatformConfigPage";

const NAV_ITEMS: SidebarItem[] = [
  { href: "/", label: "Dashboard" },
  { href: "/usage-limit", label: "Usage limit" },
  { href: "/reports", label: "Reports" },
  { href: "/users", label: "Users" },
  { href: "/payments", label: "Payments" },
  { href: "/audit-log", label: "Audit log" },
];

export function App() {
  const location = useLocation();

  return (
    <AdminLayout
      brand="NepChat Admin"
      sidebar={
        <Sidebar
          items={NAV_ITEMS}
          activeHref={location.pathname}
          renderLink={({ item, isActive, className }) => (
            <Link
              key={item.href}
              to={item.href}
              className={className}
              aria-current={isActive ? "page" : undefined}
            >
              {item.label}
            </Link>
          )}
        />
      }
    >
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/usage-limit" element={<PlatformConfigPage />} />
      </Routes>
    </AdminLayout>
  );
}
