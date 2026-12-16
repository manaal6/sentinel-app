export type Role = "owner" | "viewer";

export type EventResult = "KNOWN" | "UNKNOWN" | "NOFACE";

export type AuthResult = {
  access_token: string;
  refresh_token: string;
  role: Role;
  email: string;
};

export type Session = AuthResult & {};

export type User = {
  id: number;
  email: string;
  role: Role;
  is_active: boolean;
  created_at: string;
};

export type DeviceStatus = {
  device_id: string;
  online: boolean;
  armed: boolean;
  firmware: string | null;
  rssi: number | null;
  free_heap: number | null;
  uptime_s: number | null;
  last_seen: string | null;
  enrolled_count: number;
  local_ip: string | null;
};

export type EventItem = {
  id: number;
  device_id: string;
  result: EventResult;
  name: string | null;
  confidence: number | null;
  latency_ms: number | null;
  expected_label: string | null;
  photo_path: string | null;
  created_at: string;
};

export type EventStatsRow = {
  date: string;
  known: number;
  unknown: number;
  noface: number;
  total: number;
};

export type Face = {
  id: number;
  name: string;
  image_path: string | null;
  created_by: string | null;
  created_at: string;
};

export type TestResultRow = {
  id: number;
  created_at: string;
  result: string;
  name: string | null;
  expected_label: string | null;
  correct: boolean | null;
  latency_ms: number | null;
};

export type TestResultsSummary = {
  total: number;
  labelled: number;
  correct: number;
  accuracy: number;
  false_accepts: number;
  false_rejects: number;
  avg_latency_ms: number;
  rows: TestResultRow[];
};

export type CommandName = "ARM" | "DISARM" | "SILENCE" | "CLEAR" | "SNAP";

export type WsEvent = {
  type: "event";
  event: {
    id: number;
    result: EventItem["result"];
    name: string | null;
    created_at: string;
  };
};

export type WsHeartbeat = {
  type: "heartbeat";
  device_id: string;
  online: boolean;
  armed: boolean;
  rssi: number | null;
  free_heap: number | null;
  uptime_s: number | null;
};

export type WsMessage = WsEvent | WsHeartbeat | { type: string };
