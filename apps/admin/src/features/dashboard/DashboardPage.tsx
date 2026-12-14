import { Link } from "react-router-dom";
import { Clock, FileWarning, Flag, ScrollText, ShieldAlert, Users, Wallet } from "lucide-react";

const QUICK_LINKS = [
  {
    href: "/reports",
    label: "Reports",
    description: "Review filed reports and take action.",
    icon: Flag,
  },
  {
    href: "/users",
    label: "Users",
    description: "Look up accounts and manage status.",
    icon: Users,
  },
  {
    href: "/payments",
    label: "Payments",
    description: "Trace subscription and payment activity.",
    icon: Wallet,
  },
  {
    href: "/moderation",
    label: "Moderation",
    description: "Automated moderation events and flags.",
    icon: ShieldAlert,
  },
  {
    href: "/usage-limit",
    label: "Usage limit",
    description: "Adjust free daily chat time and the sponsor banner.",
    icon: Clock,
  },
  {
    href: "/audit-log",
    label: "Audit log",
    description: "Every admin action, in order.",
    icon: ScrollText,
  },
];

export function DashboardPage() {
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">
          Dashboard
        </h1>
        <p className="text-muted-foreground">Trust, safety, and platform controls for Bhetly.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {QUICK_LINKS.map(({ href, label, description, icon: Icon }) => (
          <Link
            key={href}
            to={href}
            className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/40"
          >
            <Icon size={22} strokeWidth={1.75} className="text-primary" />
            <span className="font-semibold text-foreground">{label}</span>
            <span className="text-sm text-muted-foreground">{description}</span>
          </Link>
        ))}
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-card p-4">
        <FileWarning
          size={18}
          strokeWidth={1.75}
          className="mt-0.5 shrink-0 text-muted-foreground"
        />
        <p className="text-sm text-muted-foreground">
          This section will grow into a real overview (open reports, pending moderation flags,
          recent signups) as those aggregate queries are added. For now it just routes to each tool.
        </p>
      </div>
    </section>
  );
}
