import clsx from "clsx";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Send,
  Shield,
  ShieldAlert,
  ShieldOff,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import type { CommandName, EventResult, Role } from "../lib/types";

type Variant = "primary" | "secondary" | "danger" | "ghost";
type Size = "md" | "sm";

const variants: Record<Variant, string> = {
  primary: "bg-teal-500 text-navy-900 hover:bg-teal-600",
  secondary: "border border-line bg-transparent text-text hover:bg-raised",
  danger: "bg-alarm text-white hover:brightness-95",
  ghost: "bg-transparent text-muted hover:bg-raised hover:text-text",
};

const sizes: Record<Size, string> = {
  md: "min-h-11 px-4 text-sm",
  sm: "min-h-9 px-3 text-xs",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: LucideIcon;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  icon: Icon,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : Icon ? (
        <Icon className="h-4 w-4" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}

export function Card({
  children,
  className,
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
}) {
  return <Tag className={clsx("rounded-md border border-line bg-surface", className)}>{children}</Tag>;
}

export function CardHeader({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div>
        <h2 className="text-[1.185rem] font-semibold leading-tight">{title}</h2>
        {hint ? <p className="mt-1 text-sm text-muted">{hint}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="mt-1 max-w-[68ch] text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

type Tone = "ok" | "warn" | "alarm" | "offline" | "teal";

const tones: Record<Tone, string> = {
  ok: "border-ok/30 bg-ok/10 text-ok",
  warn: "border-warn/30 bg-warn/10 text-warn",
  alarm: "border-alarm/30 bg-alarm/10 text-alarm",
  offline: "border-line bg-raised text-muted",
  teal: "border-teal-500/30 bg-teal-500/10 text-teal-600 dark:text-teal-500",
};

export function Pill({
  tone,
  icon: Icon,
  children,
}: {
  tone: Tone;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold",
        tones[tone],
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {children}
    </span>
  );
}

export function ResultPill({ result }: { result: EventResult }) {
  if (result === "KNOWN") {
    return (
      <Pill tone="ok" icon={CheckCircle2}>
        Known
      </Pill>
    );
  }
  if (result === "UNKNOWN") {
    return (
      <Pill tone="alarm" icon={ShieldAlert}>
        Unknown
      </Pill>
    );
  }
  return (
    <Pill tone="warn" icon={AlertTriangle}>
      No face
    </Pill>
  );
}

export function OnlinePill({ online }: { online: boolean }) {
  return online ? (
    <Pill tone="ok" icon={Wifi}>
      Online
    </Pill>
  ) : (
    <Pill tone="offline" icon={WifiOff}>
      Offline
    </Pill>
  );
}

export function ArmedPill({ armed }: { armed: boolean }) {
  return armed ? (
    <Pill tone="teal" icon={Shield}>
      Armed
    </Pill>
  ) : (
    <Pill tone="offline" icon={ShieldOff}>
      Disarmed
    </Pill>
  );
}

export function RolePill({ role }: { role: Role }) {
  return role === "owner" ? (
    <Pill tone="teal" icon={Shield}>
      Owner
    </Pill>
  ) : (
    <Pill tone="offline" icon={ShieldOff}>
      Viewer
    </Pill>
  );
}

export function CommandPill({ status }: { status: string }) {
  if (status === "acked") {
    return (
      <Pill tone="ok" icon={Check}>
        Acked
      </Pill>
    );
  }
  if (status === "dispatched") {
    return (
      <Pill tone="teal" icon={Send}>
        Dispatched
      </Pill>
    );
  }
  return (
    <Pill tone="warn" icon={Clock}>
      Pending
    </Pill>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={clsx("animate-pulse rounded bg-raised", className)} />;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-raised">
        <Icon className="h-5 w-5 text-muted" aria-hidden="true" />
      </div>
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mx-auto mt-1 max-w-[48ch] text-sm text-muted">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <AlertTriangle className="h-6 w-6 text-warn" aria-hidden="true" />
      <p className="max-w-[52ch] text-sm text-muted">{message}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export const commandLabels: Record<CommandName, string> = {
  ARM: "Arm",
  DISARM: "Disarm",
  SILENCE: "Silence",
  CLEAR: "Clear faces",
  SNAP: "Capture now",
};
