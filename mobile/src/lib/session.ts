import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import type { Session } from "./types";

const KEY = "sentinel.mobile.session";

let current: Session | null = null;

export function getSession(): Session | null {
  return current;
}

export function getAccessToken(): string | null {
  return current?.access_token ?? null;
}

export function setSession(session: Session | null) {
  current = session;
}

export async function loadStoredSession(): Promise<Session | null> {
  try {
    let raw: string | null = null;
    if (Platform.OS === "web") {
      raw = localStorage.getItem(KEY);
    } else {
      raw = await SecureStore.getItemAsync(KEY);
    }
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Session;
    if (!parsed.access_token || !parsed.refresh_token) return null;
    current = parsed;
    return parsed;
  } catch {
    return null;
  }
}

export async function persistSession(session: Session): Promise<void> {
  current = session;
  const raw = JSON.stringify(session);
  if (Platform.OS === "web") {
    localStorage.setItem(KEY, raw);
  } else {
    await SecureStore.setItemAsync(KEY, raw);
  }
}

export async function clearStoredSession(): Promise<void> {
  current = null;
  if (Platform.OS === "web") {
    localStorage.removeItem(KEY);
  } else {
    await SecureStore.deleteItemAsync(KEY);
  }
}
