import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  BellOff,
  Camera,
  CheckCircle2,
  RefreshCw,
  ScanFace,
  Shield,
  ShieldAlert,
  ShieldOff,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { ConfirmDialog } from "../components/ConfirmDialog";
import {
  ArmedPill,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  OnlinePill,
  PageHeader,
  ResultPill,
  Skeleton,
} from "../components/ui";
import { useAuth } from "../hooks/useAuth";
import { useLive } from "../hooks/useLive";
import { api } from "../lib/api";
import { errorText } from "../lib/errors";
import {
  formatHeap,
  formatPkt,
  formatPktShort,
  formatUptime,
  relativeTime,
} from "../lib/format";
import type { CommandName, EventStatsRow, HealthPoint } from "../lib/types";

const weekday = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi",
  weekday: "short",
});

function errMessage(error: unknown): string {
  return errorText(error);
}

function Metric({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="label">{label}</p>
      <p className={mono ? "mono mt-1 text-text" : "num mt-1 text-sm font-medium text-text"}>
        {value}
      </p>
    </div>
  );
}

function CountLink({
  to,
  label,
  value,
  icon: Icon,
  className,
}: {
  to: string;
  label: string;
  value: number;
  icon: LucideIcon;
  className: string;
}) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-md border border-line px-3 py-2.5 transition-colors hover:bg-raised"
    >
      <span className={`flex h-9 w-9 items-center justify-center rounded-md border ${className}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="num block text-lg font-semibold leading-tight">{value}</span>
        <span className="block truncate text-xs text-muted">{label}</span>
      </span>
    </Link>
  );
}

function RssiSpark({ points }: { points: HealthPoint[] }) {
  const values = points.map((point) => point.rssi).filter((value): value is number => value !== null);
  if (values.length < 2) {
    return <p className="text-sm text-muted">Waiting for heartbeats from the device.</p>;
  }
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = Math.max(1, high - low);
  const width = 240;
  const height = 56;
  const pad = 4;
  const step = (width - pad * 2) / (values.length - 1);
  const polyline = values
    .map((value, index) => `${pad + index * step},${pad + ((high - value) / span) * (height - pad * 2)}`)
    .join(" ");
  const latest = values[values.length - 1];

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-14 w-full"
        role="img"
        aria-label={`RSSI over ${values.length} heartbeats, between ${low} and ${high} dBm`}
      >
        <line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke="var(--line)" />
        <polyline
          points={polyline}
          fill="none"
          stroke="#19C3B1"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="mt-2 flex justify-between text-xs text-muted">
        <span className="num">min {low} dBm</span>
        <span className="num">now {latest} dBm</span>
        <span className="num">max {high} dBm</span>
      </div>
    </div>
  );
}

function TrendBars({ rows }: { rows: EventStatsRow[] }) {
  const maxTotal = Math.max(1, ...rows.map((row) => row.total));
  const summary = rows
    .map((row) => `${weekday.format(new Date(`${row.date}T00:00:00Z`))}: ${row.known} known, ${row.unknown} unknown, ${row.noface} no face`)
    .join("; ");

  const totalAll = rows.reduce((sum, row) => sum + row.total, 0);
  return (
    <div>
      <div className="relative">
        {totalAll === 0 ? (
          <p className="absolute inset-x-0 top-10 text-center text-sm text-subtle">
            No verifications in the last 7 days.
          </p>
        ) : null}
        <div
          className="flex h-40 items-end gap-2"
          role="img"
          aria-label={`Last seven days of verifications. ${summary}`}
        >
        {rows.map((row) => {
          const heightPct = row.total > 0 ? (row.total / maxTotal) * 100 : 0;
          return (
            <div key={row.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <div
                className="flex w-full max-w-9 flex-col-reverse overflow-hidden rounded-sm"
                style={{ height: `${heightPct}%`, minHeight: row.total > 0 ? 3 : 1 }}
                title={`${row.date}: ${row.known} known, ${row.unknown} unknown, ${row.noface} no face`}
              >
                {row.known > 0 ? (
                  <div className="w-full bg-ok" style={{ height: `${(row.known / row.total) * 100}%` }} />
                ) : null}
                {row.noface > 0 ? (
                  <div
                    className="w-full bg-warn"
                    style={{ height: `${(row.noface / row.total) * 100}%` }}
                  />
                ) : null}
                {row.unknown > 0 ? (
                  <div
                    className="w-full bg-alarm"
                    style={{ height: `${(row.unknown / row.total) * 100}%` }}
                  />
                ) : null}
                {row.total === 0 ? <div className="w-full bg-line" /> : null}
              </div>
              <span className="text-[10px] text-subtle">
                {weekday.format(new Date(`${row.date}T00:00:00Z`))}
              </span>
            </div>
          );
        })}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-ok" aria-hidden="true" /> Known
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-alarm" aria-hidden="true" /> Unknown
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-warn" aria-hidden="true" /> No face
        </span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { isOwner } = useAuth();
  const { heartbeat } = useLive();
  const queryClient = useQueryClient();

  const statusQuery = useQuery({
    queryKey: ["device", "status"],
    queryFn: api.deviceStatus,
    refetchInterval: 15_000,
  });
  const statsQuery = useQuery({
    queryKey: ["events", "stats", 7],
    queryFn: () => api.eventStats(7),
  });
  const recentQuery = useQuery({
    queryKey: ["events", "recent"],
    queryFn: () => api.events({ limit: 8 }),
  });
  const healthQuery = useQuery({
    queryKey: ["device", "health", 24],
    queryFn: () => api.deviceHealth(24),
    refetchInterval: 60_000,
  });

  const [busyCommand, setBusyCommand] = useState<CommandName | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearBusy, setClearBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const status = statusQuery.data;
  const stats = statsQuery.data ?? [];
  const today = stats.length > 0 ? stats[stats.length - 1] : undefined;
  const health = healthQuery.data ?? [];
  const latestHeap = [...health].reverse().find((point) => point.free_heap !== null)?.free_heap ?? status?.free_heap ?? null;

  const refreshAll = () => {
    void statusQuery.refetch();
    void statsQuery.refetch();
    void recentQuery.refetch();
    void healthQuery.refetch();
  };

  const sendCommand = async (command: CommandName) => {
    setBusyCommand(command);
    setNotice(null);
    try {
      await api.command(command);
      setNotice({
        tone: "ok",
        text: `${command} queued. The ESP32-CAM delivers it on its next poll.`,
      });
      void queryClient.invalidateQueries({ queryKey: ["device"] });
    } catch (error) {
      setNotice({ tone: "error", text: errMessage(error) });
    } finally {
      setBusyCommand(null);
    }
  };

  const clearEnrollments = async () => {
    setClearBusy(true);
    try {
      await api.clearFaces();
      setClearOpen(false);
      setNotice({ tone: "ok", text: "All face enrollments removed." });
      void queryClient.invalidateQueries({ queryKey: ["faces"] });
      void queryClient.invalidateQueries({ queryKey: ["device"] });
    } catch (error) {
      setNotice({ tone: "error", text: errMessage(error) });
    } finally {
      setClearBusy(false);
    }
  };

  const deviceError = statusQuery.isError ? errMessage(statusQuery.error) : null;
  const cameraUrl = status?.local_ip ? `http://${status.local_ip}/` : null;
  const canEmbedStream =
    typeof window !== "undefined" && window.location.protocol === "http:";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Overview"
        description="Live unit state, verification counts, and the newest events. Alarm logic stays on the STM32; recognition runs on the backend."
        actions={
          <Button
            variant="secondary"
            icon={RefreshCw}
            loading={statusQuery.isFetching || statsQuery.isFetching}
            onClick={refreshAll}
          >
            Refresh
          </Button>
        }
      />

      {notice ? (
        <p
          role="status"
          className={
            notice.tone === "ok"
              ? "flex items-start gap-2 rounded-md border border-ok/30 bg-ok/10 px-3 py-2 text-sm text-ok"
              : "flex items-start gap-2 rounded-md border border-alarm/30 bg-alarm/10 px-3 py-2 text-sm text-alarm"
          }
        >
          {notice.tone === "error" ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          {notice.text}
        </p>
      ) : null}

      <Card>
        <CardHeader
          title="Live camera"
          hint={status?.local_ip ? `Camera at ${status.local_ip}` : "Camera address not reported yet"}
          action={
            cameraUrl ? (
              <a
                href={cameraUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-semibold text-teal-600 hover:underline dark:text-teal-500"
              >
                Open camera page
              </a>
            ) : null
          }
        />
        <div className="p-5">
          {cameraUrl ? (
            canEmbedStream ? (
              <img
                src={`${cameraUrl}stream`}
                alt="Live camera stream"
                className="w-full rounded-md border border-line bg-black"
              />
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted">
                  The camera streams on your local Wi-Fi at{" "}
                  <span className="mono text-text">{status?.local_ip}</span>. Browsers block an
                  HTTP stream inside this HTTPS console, so use the camera page to watch live and
                  adjust brightness, contrast, and saturation.
                </p>
                <a
                  href={cameraUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center justify-center rounded-md bg-teal-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
                >
                  Watch live camera
                </a>
              </div>
            )
          ) : (
            <p className="text-sm text-muted">
              The camera reports its address with every heartbeat (30 s). If it never appears, the
              ESP32 needs the updated firmware.
            </p>
          )}
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Device"
            hint={status ? `Unit ${status.device_id}` : "Reading device state"}
            action={
              status ? (
                <div className="flex flex-wrap gap-2">
                  <OnlinePill online={status.online} />
                  <ArmedPill armed={status.armed} />
                </div>
              ) : null
            }
          />

          {statusQuery.isLoading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-10 w-2/3" />
            </div>
          ) : deviceError ? (
            <ErrorState message={deviceError} onRetry={() => void statusQuery.refetch()} />
          ) : status ? (
            <div className="p-5">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                <Metric label="Last signal" value={status.rssi === null ? "—" : `${status.rssi} dBm`} mono />
                <Metric label="Free heap" value={formatHeap(latestHeap)} mono />
                <Metric label="Uptime" value={formatUptime(status.uptime_s)} />
                <Metric label="Firmware" value={status.firmware ?? "—"} mono />
                <Metric label="Enrolled faces" value={String(status.enrolled_count)} />
                <Metric
                  label="Last heartbeat"
                  value={status.last_seen ? relativeTime(status.last_seen) : "Never"}
                />
              </div>
              <p className="mono mt-4 text-subtle">
                {status.last_seen ? formatPkt(status.last_seen) : "No heartbeat recorded yet"}
                {heartbeat?.device_id ? ` · live: ${heartbeat.device_id}` : ""}
              </p>

              <div className="mt-5 border-t border-line pt-4">
                <p className="label mb-2">Device control</p>
                {isOwner ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      icon={Shield}
                      loading={busyCommand === "ARM"}
                      disabled={busyCommand !== null}
                      onClick={() => void sendCommand("ARM")}
                    >
                      Arm
                    </Button>
                    <Button
                      icon={ShieldOff}
                      loading={busyCommand === "DISARM"}
                      disabled={busyCommand !== null}
                      onClick={() => void sendCommand("DISARM")}
                    >
                      Disarm
                    </Button>
                    <Button
                      icon={Camera}
                      loading={busyCommand === "SNAP"}
                      disabled={busyCommand !== null}
                      onClick={() => void sendCommand("SNAP")}
                    >
                      Capture now
                    </Button>
                    <Button
                      icon={BellOff}
                      loading={busyCommand === "SILENCE"}
                      disabled={busyCommand !== null}
                      onClick={() => void sendCommand("SILENCE")}
                    >
                      Silence
                    </Button>
                    <Button
                      icon={Trash2}
                      disabled={busyCommand !== null || status.enrolled_count === 0}
                      onClick={() => setClearOpen(true)}
                    >
                      Clear enrollments
                    </Button>
                  </div>
                ) : (
                  <p className="text-sm text-muted">
                    Viewer account: device control is read-only. Ask an owner to arm, disarm, or
                    silence.
                  </p>
                )}
              </div>
            </div>
          ) : null}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Today" hint="Verification outcomes for the latest day" />
            <div className="grid gap-2.5 p-4 sm:grid-cols-3">
              <CountLink
                to="/events?result=KNOWN"
                label="Known"
                value={today?.known ?? 0}
                icon={CheckCircle2}
                className="border-ok/30 bg-ok/10 text-ok"
              />
              <CountLink
                to="/events?result=UNKNOWN"
                label="Unknown"
                value={today?.unknown ?? 0}
                icon={ShieldAlert}
                className="border-alarm/30 bg-alarm/10 text-alarm"
              />
              <CountLink
                to="/events?result=NOFACE"
                label="No face"
                value={today?.noface ?? 0}
                icon={ScanFace}
                className="border-warn/30 bg-warn/10 text-warn"
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Radio & memory" hint="Heartbeats over the last 24 hours" />
            <div className="p-5">
              {healthQuery.isLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : healthQuery.isError ? (
                <ErrorState message={errMessage(healthQuery.error)} onRetry={() => void healthQuery.refetch()} />
              ) : (
                <RssiSpark points={health} />
              )}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="7-day activity" hint="Known, unknown, and no-face verifications" />
          <div className="p-5">
            {statsQuery.isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : statsQuery.isError ? (
              <ErrorState message={errMessage(statsQuery.error)} onRetry={() => void statsQuery.refetch()} />
            ) : (
              <TrendBars rows={stats} />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Recent events"
            hint="Newest verifications"
            action={
              <Link to="/events" className="text-sm font-semibold text-teal-600 hover:underline dark:text-teal-500">
                View all
              </Link>
            }
          />
          {recentQuery.isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : recentQuery.isError ? (
            <ErrorState message={errMessage(recentQuery.error)} onRetry={() => void recentQuery.refetch()} />
          ) : recentQuery.data && recentQuery.data.length > 0 ? (
            <ul className="divide-y divide-line">
              {recentQuery.data.map((event) => (
                <li key={event.id}>
                  <Link
                    to={`/events?event=${event.id}`}
                    className="flex min-h-14 items-center gap-3 px-5 py-2 transition-colors hover:bg-raised"
                  >
                    <ResultPill result={event.result} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {event.name ??
                          (event.result === "UNKNOWN"
                            ? "Unknown person"
                            : event.result === "NOFACE"
                              ? "No face in frame"
                              : "Recognized")}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {formatPktShort(event.created_at)}
                        {event.latency_ms !== null ? ` · ${event.latency_ms} ms` : ""}
                      </p>
                    </div>
                    <span className="flex items-center gap-1 text-xs text-subtle">
                      <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                      {relativeTime(event.created_at)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Activity}
              title="No events yet"
              description="Events appear when a face check is triggered from device control. Show a face to the camera to test the unit."
            />
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={clearOpen}
        title="Clear all enrollments?"
        description="This removes every stored face encoding and saved image. Known people will be treated as unknown until you enroll them again."
        confirmLabel="Clear enrollments"
        loading={clearBusy}
        onConfirm={() => void clearEnrollments()}
        onClose={() => setClearOpen(false)}
      />
    </div>
  );
}
