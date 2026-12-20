import type { Role } from "@prisma/client";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { logoutAction } from "@/app/actions/session";
import { LanguageSwitch } from "@/components/language-switch";
import { Button } from "@/components/ui/button";
import { can, type Permission } from "@/lib/permissions";

const links: { href: string; key: string; permission: Permission }[] = [
  { href: "/incidents", key: "incidents", permission: "incidents.read" },
  { href: "/actions-list", key: "actions", permission: "incidents.read" },
  { href: "/indicators", key: "runCharts", permission: "indicators.read" },
  { href: "/scorecards", key: "scorecards", permission: "reports.read" },
  { href: "/reports", key: "reports", permission: "reports.read" },
  { href: "/poster", key: "poster", permission: "poster.print" },
  { href: "/admin/departments", key: "departments", permission: "departments.manage" },
  { href: "/admin/incident-types", key: "incidentTypes", permission: "incidentTypes.manage" },
  { href: "/admin/indicators", key: "indicators", permission: "indicators.manage" },
  { href: "/admin/users", key: "users", permission: "users.manage" },
  { href: "/admin/audit", key: "audit", permission: "audit.read" },
];

export async function AppHeader({ user }: { user: { name: string; role: Role } }) {
  const [app, nav, roles] = await Promise.all([
    getTranslations("app"),
    getTranslations("nav"),
    getTranslations("roles"),
  ]);

  return (
    <header className="border-b print:hidden">
      <div className="mx-auto max-w-3xl space-y-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/dashboard" className="text-lg font-semibold text-primary">
            {app("name")}
          </Link>
          <div className="flex gap-2">
            <LanguageSwitch />
            <form action={logoutAction}>
              <Button type="submit" variant="outline" size="sm">
                {nav("signOut")}
              </Button>
            </form>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {user.name} · {roles(user.role)}
        </p>
        <nav className="flex flex-wrap gap-4 text-sm font-medium">
          <Link href="/report" className="py-1 text-primary underline">
            {nav("report")}
          </Link>
          {links
            .filter((link) => can(user.role, link.permission))
            .map((link) => (
              <Link key={link.href} href={link.href} className="py-1 text-primary underline">
                {nav(link.key)}
              </Link>
            ))}
        </nav>
      </div>
    </header>
  );
}
