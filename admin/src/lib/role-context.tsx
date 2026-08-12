"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "./types";

export type AdminSession = { id: number; email: string; role: Role };

type RoleContextValue = {
  role: Role;
  session: AdminSession | null;
  logout: () => Promise<void>;
};

const RoleContext = createContext<RoleContextValue | null>(null);

// Role sekarang datang dari sesi terautentikasi (JWT httpOnly, lihat
// /api/auth/login), bukan toggle client-side — lihat PRD_1.md §7.2.
export function RoleProvider({
  children,
  initialSession,
}: {
  children: ReactNode;
  initialSession: AdminSession | null;
}) {
  const router = useRouter();
  // Deliberately NOT useState(initialSession) — the RootLayout server component re-runs
  // getSession() on every navigation/router.refresh(), but this client component instance
  // stays mounted across client-side navigations (App Router patches props in place, it
  // doesn't remount). useState's initializer only reads its argument on first mount, so a
  // fresh initialSession prop after login would be silently ignored and the app would keep
  // bouncing back to /login. Just use the prop directly — it already reflects the latest
  // server-verified session on every render.
  const session = initialSession;

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }, [router]);

  const value: RoleContextValue = {
    role: session?.role ?? "staff",
    session,
    logout,
  };

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error("useRole must be used within a RoleProvider");
  return ctx;
}
