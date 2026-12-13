# Sentinel mobile

Companion console for the Sentinel device: live device state, events with
captured frames, face enrollment, accuracy reporting, and owner commands.

Built with **React Native + Expo** (SDK 58, React 19, TypeScript), React
Navigation (tabs + native stack), TanStack Query, Expo SecureStore, and Expo
Image Picker. It is a thin client: face matching runs on the backend.

Web support: `react-native-web` + `react-dom` are installed, so the same app
runs in a browser (`npm run web`). On web, session tokens are stored in
`localStorage`, and protected photo URLs are fetched with the bearer token
and shown from blob URLs.

## Prerequisites

- Node 20+ and npm
- The backend running and reachable from the phone or emulator
- Expo Go on a phone, or an Android emulator / iOS simulator

## Configure the API URL

```powershell
Copy-Item .env.example .env
```

`EXPO_PUBLIC_API_URL` is the backend as the *device* sees it:

| Target | Value |
| --- | --- |
| Android emulator | `http://10.0.2.2:8000` |
| iOS simulator | `http://localhost:8000` |
| Physical phone (same Wi-Fi) | `http://<computer-LAN-IP>:8000` |

For a physical phone, start the backend on all interfaces
(`python -m uvicorn app.main:app --host 0.0.0.0 --port 8000`), allow Python
through Windows Firewall on the private network, and use the computer's LAN IP.

## Run

```powershell
npm install
npm start
```

Then press `a` for an Android emulator, `i` for the iOS simulator, or scan the
QR code with Expo Go. Sign in with the seeded account (`owner@example.com` /
`changeme123`) or a viewer (`viewer@example.com` / `viewer1234`). Change the
seeded passwords before any real use.

## Verify without a device

```powershell
npm run typecheck        # tsc --noEmit
npm run export:android   # Metro bundle check, no device needed
```

Both commands pass on this machine. A native APK has not been built here.

## Web preview (no emulator needed)

The app also exports for web, which is the fastest way to exercise it in a
browser on this machine:

```powershell
npm run export:web
```

Serve the output and open the `index.html` in a browser:

```powershell
Copy-Item dist-web -Recurse /s .  # or use any static server
```

Notes for web:

- Session tokens are kept in `localStorage` (see `src/lib/session.ts`).
- Protected photo URLs are fetched with the bearer token via
  `src/components/AuthImage.tsx`; on web they are converted to blob URLs.
- HTTP is fine for the backend in local development; production needs HTTPS.

## What it does

- **Overview** — online / armed state, telemetry (RSSI, heap, uptime, enrolled
  count), arm / disarm / silence for owners, an alarm banner when an unknown
  face arrives over the WebSocket, accuracy snapshot, and the latest events.
- **Events** — paged history with result filters and name search; tap a row for
  the captured frame, confidence, latency, and device details.
- **Event detail** — owners set the expected outcome (feeds the accuracy
  report) and delete the event and photo.
- **Faces** — enrolled gallery with photos; owners enroll from the photo library
  and remove samples or clear the gallery.
- **Accuracy** — accuracy, correct / labelled, false accepts and rejects, average
  decision time, and the latest labelled checks.
- **Account** — role, server URL, appearance, and sign out.

Viewers get read-only screens; owner actions are hidden and enforced by the
backend.

## How it talks to the backend

- Bearer tokens are stored in `expo-secure-store` (not AsyncStorage).
- A 401 triggers a single-flight refresh; if the refresh fails the app signs out.
- Photos are protected, so captured and enrolled images are fetched with an
  `Authorization` header (see `src/components/AuthImage.tsx`).
- The WebSocket (`/ws?token=…`) invalidates queries on new events and raises the
  in-app alarm for an `UNKNOWN` result; it reconnects with backoff.
- Event times are displayed in PKT (UTC+05:00), matching the web console.

## Structure

```
App.tsx                 providers + auth gate
src/navigation.tsx      bottom tabs + EventDetail stack
src/theme.ts            light/dark tokens (mirrors design/DESIGN.md)
src/lib/                types, formatting, session, API client, auth, live socket
src/components/         UI primitives and authenticated images
src/screens/            Login, Overview, Events, EventDetail, Faces, Accuracy, Account
```

## Notes

- HTTP is fine in development / Expo Go. A production release needs HTTPS (or an
  explicit Android network-security config); don't ship cleartext to the
  internet.
- Navigation uses React Navigation rather than Expo Router so the signed-out
  gate and the event detail stack stay in one typed root component.
- Native folders (`android/`, `ios/`) are generated, not committed. For a
  release build use EAS (`npx eas-cli build`) or `npx expo run:android`.
