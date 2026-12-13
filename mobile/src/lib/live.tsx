import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { wsUrl } from "./api";
import { isRecent } from "./format";
import { getSession } from "./session";
import type { WsMessage } from "./types";

type Alarm = { name: string | null; at: string } | null;

type LiveValue = {
  connected: boolean;
  alarm: Alarm;
  clearAlarm: () => void;
};

const LiveContext = createContext<LiveValue>({
  connected: false,
  alarm: null,
  clearAlarm: () => {},
});

const ALARM_WINDOW_MS = 60_000;

export function LiveProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const [alarm, setAlarm] = useState<Alarm>(null);
  const alarmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearAlarm = useCallback(() => {
    setAlarm(null);
    if (alarmTimer.current) clearTimeout(alarmTimer.current);
    alarmTimer.current = null;
  }, []);

  useEffect(() => {
    const session = getSession();
    if (!session) return;

    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let delay = 2000;
    let closed = false;

    const connect = () => {
      if (closed) return;
      socket = new WebSocket(wsUrl(session.access_token));

      socket.onopen = () => {
        setConnected(true);
        delay = 2000;
      };

      socket.onmessage = (message) => {
        try {
          const data = JSON.parse(String(message.data)) as WsMessage;
          if (data.type === "event") {
            void queryClient.invalidateQueries({ queryKey: ["events"] });
            void queryClient.invalidateQueries({ queryKey: ["device"] });
            void queryClient.invalidateQueries({ queryKey: ["stats"] });
            void queryClient.invalidateQueries({ queryKey: ["test-results"] });
            const event = (data as { event?: { result?: string; name?: string | null; created_at?: string } }).event;
            if (event?.result === "UNKNOWN" && event.created_at && isRecent(event.created_at, ALARM_WINDOW_MS)) {
              setAlarm({ name: event.name ?? null, at: event.created_at });
              if (alarmTimer.current) clearTimeout(alarmTimer.current);
              alarmTimer.current = setTimeout(() => setAlarm(null), ALARM_WINDOW_MS);
            }
          } else if (data.type === "heartbeat") {
            void queryClient.invalidateQueries({ queryKey: ["device"] });
          } else if (data.type === "faces_changed") {
            void queryClient.invalidateQueries({ queryKey: ["faces"] });
            void queryClient.invalidateQueries({ queryKey: ["device"] });
          }
        } catch {
          // ignore malformed frames
        }
      };

      socket.onclose = () => {
        setConnected(false);
        if (closed) return;
        reconnectTimer = setTimeout(connect, delay);
        delay = Math.min(delay * 1.6, 15000);
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    connect();

    return () => {
      closed = true;
      setConnected(false);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (alarmTimer.current) clearTimeout(alarmTimer.current);
      socket?.close();
    };
  }, [queryClient]);

  const value = useMemo<LiveValue>(
    () => ({ connected, alarm, clearAlarm }),
    [connected, alarm, clearAlarm],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function useLive(): LiveValue {
  return useContext(LiveContext);
}
