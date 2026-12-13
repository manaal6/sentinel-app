# Sentinel web console

React + TypeScript + Vite front end for the Sentinel backend. It covers sign-in,
the live dashboard, event review and labelling, face enrollment, accuracy
reporting, and account management.

## Requirements

- Node 20 or newer (tested on Node 24).
- The backend running locally on `http://127.0.0.1:8000`.

## Setup

```powershell
cd web
npm install
Copy-Item .env.example .env
npm run dev
```

Vite serves on `http://localhost:5173` and proxies `/api` and `/ws` to the
backend, so no CORS setup is needed in development.

`web/.env` is optional in development. For a deployed build set:

| Variable | Meaning |
| --- | --- |
| `VITE_API_BASE` | Backend origin, e.g. `https://sentinel.example.com`. Empty means same origin. |

The WebSocket URL is derived from `VITE_API_BASE` (or the page origin): `http` →
`ws`, `https` → `wss`, path `/ws`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with HMR and backend proxy. |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm run build` | Typecheck, then production bundle to `dist/`. |
| `npm run preview` | Serve the built bundle locally. |

## Signing in

Seeded accounts (change the passwords after first login):

| Email | Role |
| --- | --- |
| `owner@example.com` | owner |
| `viewer@example.com` | viewer |

Passwords come from `SEED_OWNER_PASSWORD` / `SEED_VIEWER_PASSWORD` in
`backend/.env`. Owners can control the device, enroll and delete faces, label
events, and manage accounts. Viewers are read-only.

Sessions use a short-lived access token plus a refresh token in
`localStorage["sentinel.auth"]`. A 401 triggers one single-flight refresh; a
failed refresh signs the user out.

## What each screen does

- **Login** – email and password against `POST /api/v1/auth/login`.
- **Dashboard** – device status and heartbeat health, arm/disarm/silence, the
  live activity feed, and a 7-day summary. Updates over WebSocket with polling
  as a fallback.
- **Events** – infinite-ish paginated history with result, name, and date
  filters. Open an event to view the capture, set the expected outcome
  (`KNOWN` / `UNKNOWN` / `NOFACE`), or delete it. CSV export mirrors the API.
- **Faces** – enrolled encodings with authenticated thumbnails. Owners can
  upload, delete, or clear enrollments.
- **Accuracy** – match accuracy over the newest labelled events, false accepts
  and rejects, and a verdict table. CSV export available.
- **Team** – owner-only account list, role changes, creation, and
  deactivate/reactivate.

## Design system

Tokens and rules live in `../design/DESIGN.md`. In short: navy surfaces, teal
accent, status colours for ok/warn/alarm/offline, Inter with tabular numbers,
4/8px spacing, 44px touch targets, and light and dark themes as first-class.
Status is always icon **and** label, never colour alone.

Theme choice is stored in `localStorage["sentinel.theme"]`; an inline script in
`index.html` applies it before first paint to avoid a flash. The header toggle
switches between light and dark and follows the OS preference until the user
picks one.

## Layout

```text
web/
  index.html            theme bootstrap, fonts, root mount
  src/
    main.tsx            providers: query client, auth, router
    App.tsx             routes and role guards
    index.css           CSS variables, base layer, component classes
    lib/
      api.ts            fetch wrapper, token refresh, all endpoints
      types.ts          shared API types
      format.ts         PKT dates, relative time, CSV download
      theme.ts          theme read/apply/toggle
      errors.ts         human-readable error text
    hooks/
      useAuth.tsx       session, login, logout, role helpers
      useLive.tsx       WebSocket, device/event queries, alarm banner state
    components/         shell, alarm banner, authenticated images, dialogs, UI kit
    pages/              Login, Dashboard, Events, Faces, TestResults, Users
```

## Notes and limits

- Times are stored in UTC and shown in Pakistan time (UTC+05:00), formatted
  `PKT`.
- Photos are never public. Images load through authenticated endpoints
  (`/events/{id}/photo`, `/faces/{id}/photo`) via an object URL, because a plain
  `<img src>` cannot carry the bearer token.
- The alarm banner reflects an `UNKNOWN` capture from the last 60 seconds (the
  device auto-stops at 60s) and can be silenced by an owner.
- Face recognition runs in the backend. The ESP32-CAM only captures frames; see
  `../docs/decision-face-recognition.md`.
- No component library is used deliberately: components are small, local, and
  styled with the project tokens to keep the console coherent.
