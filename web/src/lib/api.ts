import type {
  AuthTokens,
  Command,
  CommandName,
  DeviceStatus,
  EventItem,
  EventResult,
  EventStatsRow,
  EventsQuery,
  Face,
  HealthPoint,
  Role,
  TestResultsSummary,
  User,
} from "./types";

const BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/$/, "");
const STORAGE_KEY = "sentinel.auth";

export interface StoredAuth {
  access_token: string;
  refresh_token: string;
  role: Role;
  email: string;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function loadAuth(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuth>;
    if (!parsed.access_token || !parsed.refresh_token) return null;
    return parsed as StoredAuth;
  } catch {
    return null;
  }
}

export function saveAuth(auth: StoredAuth): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
}

export function clearAuth(): void {
  localStorage.removeItem(STORAGE_KEY);
}

let refreshFlight: Promise<string> | null = null;

function broadcastUnauthorized(): void {
  clearAuth();
  window.dispatchEvent(new Event("sentinel:unauthorized"));
}

async function refreshAccessToken(refreshToken: string): Promise<string> {
  const res = await fetch(`${BASE}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (!res.ok) throw new ApiError(res.status, "Session expired");
  const data = (await res.json()) as { access_token: string };
  const current = loadAuth();
  if (current) saveAuth({ ...current, access_token: data.access_token });
  return data.access_token;
}

function errorMessage(body: unknown, fallback: string): string {
  if (typeof body === "object" && body !== null && "detail" in body) {
    const detail = (body as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: string };
      if (first?.msg) return first.msg;
    }
  }
  return fallback;
}

async function raw(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const auth = loadAuth();
  const headers = new Headers(init.headers);
  if (auth) headers.set("Authorization", `Bearer ${auth.access_token}`);
  const isForm = init.body instanceof FormData;
  if (init.body && !isForm && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${BASE}${path}`, { ...init, headers });

  if (res.status === 401 && retry && auth?.refresh_token) {
    try {
      refreshFlight ??= refreshAccessToken(auth.refresh_token).finally(() => {
        refreshFlight = null;
      });
      await refreshFlight;
      return raw(path, init, false);
    } catch {
      broadcastUnauthorized();
      throw new ApiError(401, "Session expired, sign in again");
    }
  }

  if (res.status === 401 && retry) {
    broadcastUnauthorized();
    throw new ApiError(401, "Session expired, sign in again");
  }

  return res;
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await raw(path, init);
  if (!res.ok) {
    let message = res.statusText || "Request failed";
    try {
      message = errorMessage(await res.json(), message);
    } catch {
      // non-JSON error body
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

async function requestBlob(path: string): Promise<Blob> {
  const res = await raw(path);
  if (!res.ok) throw new ApiError(res.status, res.statusText || "Request failed");
  return res.blob();
}

function qs(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function socketUrl(token: string): string {
  const url = new URL(BASE || window.location.origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/ws";
  url.search = "";
  url.searchParams.set("token", token);
  return url.toString();
}

export const api = {
  login: (email: string, password: string) =>
    requestJson<AuthTokens>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  me: () => requestJson<User>("/api/v1/auth/me"),

  deviceStatus: () => requestJson<DeviceStatus>("/api/v1/device/status"),

  deviceHealth: (hours = 24) =>
    requestJson<HealthPoint[]>(`/api/v1/device/health?hours=${hours}`),

  command: (command: CommandName) =>
    requestJson<Command>("/api/v1/device/commands", {
      method: "POST",
      body: JSON.stringify({ command }),
    }),

  commandLog: (limit = 20) =>
    requestJson<Command[]>(`/api/v1/device/command-log?limit=${limit}`),

  events: (params: EventsQuery = {}) => requestJson<EventItem[]>(`/api/v1/events${qs({ ...params })}`),

  event: (id: number) => requestJson<EventItem>(`/api/v1/events/${id}`),

  eventStats: (days = 7) => requestJson<EventStatsRow[]>(`/api/v1/events/stats?days=${days}`),

  labelEvent: (id: number, expected: EventResult | null) =>
    requestJson<EventItem>(`/api/v1/events/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ expected_label: expected }),
    }),

  deleteEvent: (id: number) =>
    requestJson<void>(`/api/v1/events/${id}`, { method: "DELETE" }),

  eventPhoto: (id: number) => requestBlob(`/api/v1/events/${id}/photo`),

  eventsCsv: (params: EventsQuery = {}) => requestBlob(`/api/v1/events/export.csv${qs({ ...params })}`),

  faces: () => requestJson<Face[]>("/api/v1/faces"),

  facePhoto: (id: number) => requestBlob(`/api/v1/faces/${id}/photo`),

  uploadFace: (name: string, file: File) => {
    const form = new FormData();
    form.set("name", name);
    form.set("file", file);
    return requestJson<{ name: string; id: number }>("/api/v1/faces/upload", {
      method: "POST",
      body: form,
    });
  },

  deleteFace: (id: number) => requestJson<void>(`/api/v1/faces/${id}`, { method: "DELETE" }),

  clearFaces: () => requestJson<void>("/api/v1/faces", { method: "DELETE" }),

  testResults: (limit = 500) =>
    requestJson<TestResultsSummary>(`/api/v1/test-results?limit=${limit}`),

  testResultsCsv: () => requestBlob("/api/v1/test-results/export.csv"),

  users: () => requestJson<User[]>("/api/v1/users"),

  createUser: (email: string, password: string, role: Role) =>
    requestJson<User>("/api/v1/users", {
      method: "POST",
      body: JSON.stringify({ email, password, role }),
    }),

  updateUser: (
    id: number,
    patch: { password?: string; role?: Role; is_active?: boolean },
  ) =>
    requestJson<User>(`/api/v1/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
};
