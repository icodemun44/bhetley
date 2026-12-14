import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { UserRole } from "@bhetly/types";
import { AdminLayout, Sidebar, type SidebarItem } from "@bhetly/components";
import { Logo } from "@bhetly/design-system";
import { ThemeToggle } from "./features/theme/ThemeToggle";
import { AnalyticsPage } from "./features/analytics/AnalyticsPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { PlatformConfigPage } from "./features/platform-config/PlatformConfigPage";
import { SponsorPage } from "./features/sponsor/SponsorPage";
import { ReportsPage } from "./features/reports/ReportsPage";
import { UsersPage } from "./features/users/UsersPage";
import { PaymentsPage } from "./features/payments/PaymentsPage";
import { GrantsPage } from "./features/grants/GrantsPage";
import { QuestSeasonsSection } from "./features/quests/QuestSeasonsSection";
import { QuestTemplatesSection } from "./features/quests/QuestTemplatesSection";
import { ConversationPromptsSection } from "./features/quests/ConversationPromptsSection";
import { BadgeDefinitionsSection } from "./features/quests/BadgeDefinitionsSection";
import { AuditLogPage } from "./features/audit-log/AuditLogPage";
import { ModerationLogPage } from "./features/moderation/ModerationLogPage";
import { TeamPage } from "./features/team/TeamPage";
import { useAdminIdentity } from "./features/auth/AdminIdentity";

const BASE_NAV_ITEMS: SidebarItem[] = [
  { href: "/", label: "Dashboard" },
  { href: "/analytics", label: "Analytics" },
  { href: "/usage-limit", label: "Usage limit" },
  { href: "/sponsor", label: "Sponsor" },
  { href: "/reports", label: "Reports" },
  { href: "/users", label: "Users" },
  { href: "/payments", label: "Payments" },
  { href: "/grants", label: "Grants" },
  {
    href: "/quests",
    label: "Quests",
    children: [
      { href: "/quests/seasons", label: "Seasons" },
      { href: "/quests/templates", label: "Templates" },
      { href: "/quests/prompts", label: "Prompts" },
      { href: "/quests/badges", label: "Badges" },
    ],
  },
  { href: "/moderation", label: "Moderation" },
  { href: "/audit-log", label: "Audit log" },
];

const TEAM_NAV_ITEM: SidebarItem = { href: "/team", label: "Team" };

export function App() {
  const location = useLocation();
  const identity = useAdminIdentity();
  const navItems =
    identity.role === UserRole.SuperAdmin ? [...BASE_NAV_ITEMS, TEAM_NAV_ITEM] : BASE_NAV_ITEMS;

  return (
    <AdminLayout
      brand={
        <span className="flex items-center gap-2">
          <Logo showWordmark={false} size={24} />
          <span className="font-display text-lg font-normal tracking-tight text-foreground">
            Admin
          </span>
        </span>
      }
      headerActions={<ThemeToggle />}
      sidebar={
        <Sidebar
          items={navItems}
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
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/usage-limit" element={<PlatformConfigPage />} />
        <Route path="/sponsor" element={<SponsorPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/grants" element={<GrantsPage />} />
        <Route path="/quests" element={<Navigate to="/quests/seasons" replace />} />
        <Route path="/quests/seasons" element={<QuestSeasonsSection />} />
        <Route path="/quests/templates" element={<QuestTemplatesSection />} />
        <Route path="/quests/prompts" element={<ConversationPromptsSection />} />
        <Route path="/quests/badges" element={<BadgeDefinitionsSection />} />
        <Route path="/moderation" element={<ModerationLogPage />} />
        <Route path="/audit-log" element={<AuditLogPage />} />
        {identity.role === UserRole.SuperAdmin && <Route path="/team" element={<TeamPage />} />}
      </Routes>
    </AdminLayout>
  );
}
