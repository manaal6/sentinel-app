export type Role = "owner" | "viewer";

export type EventResult = "KNOWN" | "UNKNOWN" | "NOFACE";

export type CommandName = "ARM" | "DISARM" | "SILENCE" | "CLEAR" | "SNAP";

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  role: Role;
  email: string;
}

export interface User {
  id: number;
  email: string;
  role: Role;
  is_active: boolean;
  created_at: string;
}

export interface EventItem {
  id: number;
  device_id: string;
  result: EventResult;
  name: string | null;
  confidence: number | null;
  latency_ms: number | null;
  expected_label: EventResult | null;
  photo_path: string | null;
  created_at: string;
}

export interface EventStatsRow {
  date: string;
  known: number;
  unknown: number;
  noface: number;
  total: number;
}

export interface Face {
  id: number;
  name: string;
  image_path: string | null;
  created_by: string | null;
  created_at: string;
}

export interface DeviceStatus {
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
}

export interface HealthPoint {
  created_at: string;
  rssi: number | null;
  free_heap: number | null;
  uptime_s: number | null;
}

export interface Command {
  id: number;
  device_id: string;
  command: string;
  status: string;
  created_at: string;
  acked_at: string | null;
}

export interface TestResultRow {
  id: number;
  created_at: string;
  result: EventResult;
  name: string | null;
  expected_label: string | null;
  correct: boolean | null;
  latency_ms: number | null;
}

export interface TestResultsSummary {
  total: number;
  labelled: number;
  correct: number;
  accuracy: number;
  false_accepts: number;
  false_rejects: number;
  avg_latency_ms: number;
  rows: TestResultRow[];
}

export interface EventsQuery {
  result?: EventResult | "";
  name?: string;
  device_id?: string;
  limit?: number;
  offset?: number;
}
