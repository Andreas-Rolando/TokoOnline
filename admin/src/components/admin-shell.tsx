"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { NAV_DEFS, moduleAllowedForRole } from "@/lib/nav";
import { moduleIdFromPath } from "@/lib/module-from-path";
import { useRole } from "@/lib/role-context";
import { cn } from "./ui";

const ROLE_LABEL: Record<string, string> = { owner: "Owner", manager: "Manager", staff: "Staff" };

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { role, session, logout } = useRole();
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/login";
  const currentModule = moduleIdFromPath(pathname);
  const allowed = moduleAllowedForRole(currentModule, role);

  useEffect(() => {
    if (isLoginPage) return;
    if (!session) {
      router.replace("/login");
      return;
    }
    if (!allowed) router.replace("/");
  }, [isLoginPage, session, allowed, router]);

  if (isLoginPage) return <>{children}</>;
  if (!session) return null;

  const nav = NAV_DEFS.filter((n) => n.roles.includes(role));

  return (
    <div className="flex min-h-screen bg-bg text-text">
      <aside className="w-[250px] flex-shrink-0 border-r border-divider p-[18px] pt-7 flex flex-col gap-7 sticky top-0 h-screen overflow-auto">
        <div>
          <div className="font-heading font-semibold text-[22px] tracking-[0.01em]">Kalya &amp; Co.</div>
          <div className="text-xs text-muted mt-0.5">Admin Panel</div>
        </div>

        <div>
          <div className="text-[11px] uppercase tracking-[0.06em] text-muted mb-2">Masuk sebagai</div>
          <div className="text-sm font-medium truncate">{session.email}</div>
          <div className="text-xs text-muted">{ROLE_LABEL[role] ?? role}</div>
          <button className="btn btn-secondary btn-block mt-2.5" onClick={() => void logout()}>
            Keluar
          </button>
        </div>

        <nav className="flex flex-col gap-0.5">
          {nav.map((item) => {
            const active = item.id === currentModule;
            const Icon = item.icon;
            return (
              <Link key={item.id} href={item.href} className={cn("navbtn", active && "active")}>
                <Icon />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto pt-4 border-t border-divider text-xs text-muted">
          Rp bergantung status PKP: <strong className="text-text">Non-PKP</strong>
        </div>
      </aside>

      <main className="flex-1 min-w-0 px-11 pt-8 pb-16 max-w-[1400px]">
        {allowed ? children : null}
      </main>
    </div>
  );
}
