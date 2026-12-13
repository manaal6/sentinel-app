import clsx from "clsx";
import {
  Activity,
  FlaskConical,
  Gauge,
  LogOut,
  Moon,
  ScanFace,
  Sun,
  Users,
  type LucideIcon,
} from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";

import { useAuth } from "../hooks/useAuth";
import { useLive } from "../hooks/useLive";
import { useTheme } from "../lib/theme";
import { AlarmBanner } from "./AlarmBanner";
import { RolePill } from "./ui";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  ownerOnly?: boolean;
}

const NAV: NavItem[] = [
  { to: "/", label: "Overview", icon: Gauge, end: true },
  { to: "/events", label: "Events", icon: Activity },
  { to: "/faces", label: "Faces", icon: ScanFace },
  { to: "/test-results", label: "Accuracy", icon: FlaskConical },
  { to: "/users", label: "Team", icon: Users, ownerOnly: true },
];

function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#0F1B2D" />
      <path
        d="M16 5.5l8 3.2v6.6c0 5.2-3.4 9.1-8 11.2-4.6-2.1-8-6-8-11.2V8.7l8-3.2z"
        fill="none"
        stroke="#19C3B1"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M12.4 16.2l2.5 2.5 4.7-5"
        fill="none"
        stroke="#19C3B1"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LiveDot({ connected }: { connected: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-muted">
      <span
        aria-hidden="true"
        className={clsx("h-2 w-2 rounded-full", connected ? "bg-ok" : "bg-warn")}
      />
      {connected ? "Live" : "Reconnecting"}
    </span>
  );
}

function ThemeButton({ compact = false }: { compact?: boolean }) {
  const { theme, toggle } = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className={clsx(
        "flex items-center gap-2 rounded-md text-sm font-medium text-muted transition-colors hover:bg-raised hover:text-text",
        compact ? "h-11 w-11 justify-center" : "min-h-11 w-full px-3",
      )}
    >
      {theme === "dark" ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
      {compact ? null : <span>{theme === "dark" ? "Light theme" : "Dark theme"}</span>}
    </button>
  );
}

function navLinkClass({ isActive }: { isActive: boolean }, compact = false): string {
  return clsx(
    "flex items-center gap-3 rounded-md border text-sm font-medium transition-colors",
    compact ? "min-h-14 flex-col justify-center gap-1 px-1 text-[11px]" : "min-h-11 px-3",
    isActive
      ? "border-teal-500/25 bg-teal-500/10 text-teal-600 dark:text-teal-500"
      : "border-transparent text-muted hover:bg-raised hover:text-text",
  );
}

export function AppShell() {
  const { auth, isOwner, logout } = useAuth();
  const { connected, alarm } = useLive();

  const items = NAV.filter((item) => !item.ownerOnly || isOwner);

  return (
    <div className="min-h-screen bg-bg">
      <AlarmBanner />

      <aside
        className={clsx(
          "fixed left-0 z-40 hidden w-60 flex-col border-r border-line bg-surface lg:flex",
          alarm ? "top-[52px] h-[calc(100vh-52px)]" : "inset-y-0",
        )}
      >
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <BrandMark className="h-8 w-8" />
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight">Sentinel</p>
            <p className="mono text-subtle">Security console</p>
          </div>
        </div>

        <nav aria-label="Primary" className="flex-1 space-y-1 px-3 py-4">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={(state) => navLinkClass(state)}>
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-line px-3 py-4">
          <div className="px-3 py-1">
            <LiveDot connected={connected} />
          </div>
          <ThemeButton />
          <div className="flex items-center gap-2 rounded-md px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-text">{auth?.email}</p>
              <div className="mt-1">{auth ? <RolePill role={auth.role} /> : null}</div>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-text"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <div className={clsx("lg:pl-60", alarm && "pt-[52px]")}>
        <header
          className={clsx(
            "sticky z-30 flex items-center justify-between gap-3 border-b border-line bg-bg px-4 py-1.5 backdrop-blur lg:hidden",
            alarm ? "top-[52px]" : "top-0",
          )}
        >
          <div className="flex items-center gap-2">
            <BrandMark className="h-7 w-7" />
            <span className="text-sm font-semibold tracking-tight">Sentinel</span>
          </div>
          <div className="flex items-center gap-1">
            <LiveDot connected={connected} />
            <ThemeButton compact />
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-11 w-11 items-center justify-center rounded-md text-muted hover:bg-raised hover:text-text"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 pb-28 sm:px-6 lg:pb-10">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-surface lg:hidden"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={(state) => navLinkClass(state, true)}>
            <Icon className="h-5 w-5" aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
