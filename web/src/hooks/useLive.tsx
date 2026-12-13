import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { api, socketUrl } from "../lib/api";
import { parseUtc } from "../lib/format";
import type { EventResult } from "../lib/types";
import { useAuth } from "./useAuth";

export interface AlarmState {
  label: string;
  at: string;
  eventId: number;
}

export interface HeartbeatState {
  device_id: string;
  armed: boolean;
  rssi: number | null;
  free_heap: number | null;
  uptime_s: number | null;
}

interface LiveContextValue {
  connected: boolean;
  alarm: AlarmState | null;
  heartbeat: HeartbeatState | null;
  silence: () => Promise<void>;
  clearAlarm: () => void;
}

interface LiveEventMessage {
  type: "event";
  event: {
    id: number;
    device_id: string;
    result: EventResult;
    name: string | null;
    confidence: number | null;
    latency_ms: number | null;
    created_at: string;
    photo_url: string;
  };
}

interface HeartbeatMessage extends Partial<HeartbeatState> {
  type: "heartbeat";
}

type ServerMessage = LiveEventMessage | HeartbeatMessage | { type: string };

const LiveContext = createContext<LiveContextValue | null>(null);

export function LiveProvider({ children }: { children: ReactNode }) {
  const { auth } = useAuth();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const [alarm, setAlarm] = useState<AlarmState | null>(null);
  const [heartbeat, setHeartbeat] = useState<HeartbeatState | null>(null);
  const token = auth?.access_token;

  useEffect(() => {
    if (!token) {
      setConnected(false);
      return;
    }

    let closedByUs = false;
    let retries = 0;
    let socket: WebSocket | null = null;
    let retryTimer: number | undefined;

    const handle = (message: ServerMessage) => {
      if (message.type === "event") {
        const event = (message as LiveEventMessage).event;
        void queryClient.invalidateQueries({ queryKey: ["events"] });
        void queryClient.invalidateQueries({ queryKey: ["test-results"] });
        void queryClient.invalidateQueries({ queryKey: ["device"] });
        if (event.result === "UNKNOWN") {
          setAlarm({
            label: event.name ?? "Unknown face",
            at: event.created_at,
            eventId: event.id,
          });
        }
      } else if (message.type === "heartbeat") {
        const beat = message as HeartbeatMessage;
        setHeartbeat({
          device_id: beat.device_id ?? "",
          armed: Boolean(beat.armed),
          rssi: beat.rssi ?? null,
          free_heap: beat.free_heap ?? null,
          uptime_s: beat.uptime_s ?? null,
        });
        void queryClient.invalidateQueries({ queryKey: ["device"] });
      } else if (message.type === "faces_changed") {
        void queryClient.invalidateQueries({ queryKey: ["faces"] });
        void queryClient.invalidateQueries({ queryKey: ["device"] });
      }
    };

    const connect = () => {
      socket = new WebSocket(socketUrl(token));

      socket.onopen = () => {
        retries = 0;
        setConnected(true);
      };

      socket.onmessage = (raw) => {
        try {
          handle(JSON.parse(String(raw.data)) as ServerMessage);
        } catch {
          // ignore malformed frames
        }
      };

      socket.onclose = () => {
        setConnected(false);
        if (!closedByUs) {
          const delay = Math.min(1000 * 2 ** retries, 15000);
          retries += 1;
          retryTimer = window.setTimeout(connect, delay);
        }
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    connect();

    return () => {
      closedByUs = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      socket?.close();
      setConnected(false);
    };
  }, [token, queryClient]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api
      .events({ result: "UNKNOWN", limit: 1 })
      .then((rows) => {
        if (cancelled) return;
        const latest = rows[0];
        if (!latest) return;
        const ageSeconds = (Date.now() - parseUtc(latest.created_at).getTime()) / 1000;
        if (ageSeconds <= 60) {
          setAlarm({
            label: latest.name ?? "Unknown face",
            at: latest.created_at,
            eventId: latest.id,
          });
        }
      })
      .catch(() => {
        // non-fatal
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!alarm) return;
    const timer = window.setTimeout(() => setAlarm(null), 60_000);
    return () => window.clearTimeout(timer);
  }, [alarm]);

  const silence = useCallback(async () => {
    await api.command("SILENCE");
    setAlarm(null);
    void queryClient.invalidateQueries({ queryKey: ["device"] });
  }, [queryClient]);

  const clearAlarm = useCallback(() => setAlarm(null), []);

  const value = useMemo<LiveContextValue>(
    () => ({ connected, alarm, heartbeat, silence, clearAlarm }),
    [connected, alarm, heartbeat, silence, clearAlarm],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function useLive(): LiveContextValue {
  const context = useContext(LiveContext);
  if (!context) throw new Error("useLive must be used inside LiveProvider");
  return context;
}
