const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function parseUtc(iso: string): Date {
  const hasZone = /Z$|[+-]\d{2}:?\d{2}$/.test(iso);
  return new Date(hasZone ? iso : `${iso}Z`);
}

function pktParts(iso: string) {
  const date = new Date(parseUtc(iso).getTime() + 5 * 60 * 60 * 1000);
  return {
    day: String(date.getUTCDate()).padStart(2, "0"),
    month: MONTHS[date.getUTCMonth()],
    hours: String(date.getUTCHours()).padStart(2, "0"),
    minutes: String(date.getUTCMinutes()).padStart(2, "0"),
  };
}

export function formatPkt(iso: string): string {
  const p = pktParts(iso);
  return `${p.day} ${p.month}, ${p.hours}:${p.minutes} PKT`;
}

export function formatPktShort(iso: string): string {
  const p = pktParts(iso);
  return `${p.day} ${p.month} ${p.hours}:${p.minutes}`;
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - parseUtc(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatUptime(seconds: number | null): string {
  if (seconds === null || seconds < 0) return "-";
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function formatHeap(bytes: number | null): string {
  if (bytes === null) return "-";
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function isRecent(iso: string, withinMs: number): boolean {
  return Date.now() - parseUtc(iso).getTime() <= withinMs;
}
