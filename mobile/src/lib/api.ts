import { clearStoredSession, getSession, persistSession } from "./session";
import { Platform } from "react-native";
import type {
  AuthResult,
  CommandName,
  DeviceStatus,
  EventItem,
  EventStatsRow,
  Face,
  Session,
  TestResultsSummary,
  User,
} from "./types";

export const API_BASE = (
  process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:8000"
).replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let onUnauthorized: (() => void) | null = null;
let refreshing: Promise<Session | null> | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();
    if (typeof body?.detail === "string") return body.detail;
    if (Array.isArray(body?.detail)) return "The request was rejected.";
  } catch {
    // fall through
  }
  return `Request failed (${response.status})`;
}

async function refreshSession(): Promise<Session | null> {
  const session = getSession();
  if (!session?.refresh_token) return null;

  const response = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  if (!response.ok) return null;

  const data = (await response.json()) as { access_token: string };
  const next: Session = {
    ...session,
    access_token: data.access_token,
    refresh_token: session.refresh_token,
  };
  await persistSession(next);
  return next;
}

async function fetchWithAuth(path: string, init: RequestInit, retry = true): Promise<Response> {
  const session = getSession();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (session?.access_token) headers.set("Authorization", `Bearer ${session.access_token}`);

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });

  if (response.status === 401 && retry && getSession()) {
    refreshing = refreshing ?? refreshSession();
    const next = await refreshing;
    refreshing = null;
    if (next) return fetchWithAuth(path, init, false);
    await clearStoredSession();
    onUnauthorized?.();
  }
  return response;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetchWithAuth(path, init);
  if (!response.ok) throw new ApiError(await errorMessage(response), response.status);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function jsonBody(body: unknown): RequestInit {
  return {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export const api = {
  async login(email: string, password: string): Promise<AuthResult> {
    const response = await fetch(`${API_BASE}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) throw new ApiError(await errorMessage(response), response.status);
    return (await response.json()) as AuthResult;
  },

  me: () => request<User>("/api/v1/auth/me"),
  device: () => request<DeviceStatus>("/api/v1/device/status"),
  stats: (days = 7) => request<EventStatsRow[]>(`/api/v1/events/stats?days=${days}`),
  events: (limit = 30, offset = 0, result?: string) => {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (result) params.set("result", result);
    return request<EventItem[]>(`/api/v1/events?${params.toString()}`);
  },
  event: (id: number) => request<EventItem>(`/api/v1/events/${id}`),
  labelEvent: (id: number, expected_label: string | null) =>
    request<EventItem>(`/api/v1/events/${id}`, {
      method: "PATCH",
      ...jsonBody({ expected_label }),
    }),
  deleteEvent: (id: number) =>
    request<void>(`/api/v1/events/${id}`, { method: "DELETE" }),
  sendCommand: (command: CommandName) =>
    request<{ id: number; command: string; status: string }>("/api/v1/device/commands", {
      method: "POST",
      ...jsonBody({ command }),
    }),

  faces: () => request<Face[]>("/api/v1/faces"),
  uploadFace: async (name: string, uri: string, mimeType: string): Promise<{ id: number; name: string }> => {
    let file: string | Blob;
    if (Platform.OS === "web") {
      const response = await fetch(uri);
      if (!response.ok) throw new ApiError("Could not read the selected photo.", response.status);
      const blob = await response.blob();
      file = new File([blob], mimeType.includes("png") ? "face.png" : "face.jpg", {
        type: blob.type || mimeType,
      });
    } else {
      file = {
        uri,
        name: mimeType.includes("png") ? "face.png" : "face.jpg",
        type: mimeType,
      } as unknown as Blob;
    }
    const form = new FormData();
    form.append("name", name);
    form.append("file", file);
    return request<{ id: number; name: string }>("/api/v1/faces/upload", { method: "POST", body: form });
  },
  deleteFace: (id: number) =>
    request<void>(`/api/v1/faces/${id}`, { method: "DELETE" }),
  clearFaces: () => request<void>("/api/v1/faces", { method: "DELETE" }),

  testResults: (limit = 200) =>
    request<TestResultsSummary>(`/api/v1/test-results?limit=${limit}`),
};

export function authImageHeaders(): Record<string, string> {
  const token = getSession()?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function photoUrl(eventId: number): string {
  return `${API_BASE}/api/v1/events/${eventId}/photo`;
}

export function facePhotoUrl(faceId: number): string {
  return `${API_BASE}/api/v1/faces/${faceId}/photo`;
}

export function wsUrl(token: string): string {
  return `${API_BASE.replace(/^http/, "ws")}/ws?token=${encodeURIComponent(token)}`;
}
