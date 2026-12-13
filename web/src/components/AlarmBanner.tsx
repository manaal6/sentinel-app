import { ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "../hooks/useAuth";
import { useLive } from "../hooks/useLive";
import { formatPktTime, parseUtc } from "../lib/format";

export function AlarmBanner() {
  const { alarm, silence } = useLive();
  const { isOwner } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(60);

  useEffect(() => {
    if (!alarm) return;
    const tick = () => {
      const age = (Date.now() - parseUtc(alarm.at).getTime()) / 1000;
      setRemaining(Math.max(0, Math.ceil(60 - age)));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [alarm]);

  if (!alarm) return null;

  const handleSilence = async () => {
    setBusy(true);
    setError(null);
    try {
      await silence();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not silence");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="animate-banner-in fixed inset-x-0 top-0 z-50 flex min-h-[52px] items-center gap-3 bg-alarm px-4 py-2 text-white lg:px-6"
    >
      <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          Alarm active — {alarm.label}
          <span className="hidden font-normal text-white/80 sm:inline">
            {" "}
            · {formatPktTime(alarm.at)} · auto-silences in {remaining}s
          </span>
        </p>
        {error ? <p className="truncate text-xs text-white/90">{error}</p> : null}
      </div>
      {isOwner ? (
        <button
          type="button"
          onClick={handleSilence}
          disabled={busy}
          className="min-h-9 shrink-0 rounded-md border border-white/40 bg-white/15 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/25 disabled:opacity-60"
        >
          {busy ? "Silencing…" : "Silence"}
        </button>
      ) : (
        <span className="hidden shrink-0 text-xs text-white/80 sm:inline">Owner can silence</span>
      )}
    </div>
  );
}
