# Sentinel — AI Face-Verified Smart Security System

Sentinel is a standalone, low-cost security device for homes, hostels and small shops.
It detects motion, captures a photo on an ESP32-CAM, verifies the person's face on a
FastAPI backend, and raises a local alarm on an STM32F103 for unknown people — a green
LED for a known face, a red LED and buzzer for an unknown face. A React web console and
a React Native (Expo) mobile app show live state and events, and let the owner arm,
disarm, silence and enrol faces.

Course project — **Embedded Systems Architecture (ESA)**, The University of Lahore.
Author: **Manaal Pervaiz (BSES A)** · 30 December 2026.

## Live links

| Resource | Link |
| --- | --- |
| Web console | https://sentinel-m6-console.onrender.com |
| Backend API (Swagger docs) | https://sentinel-m6-api.onrender.com/docs |
| Demonstration video (YouTube) | https://www.youtube.com/watch?v=wzs7NoccWAk |
| Demonstration video (2 min 35 s, 1080p) | [docs/media/sentinel_showcase_v7_1080p.mp4](docs/media/sentinel_showcase_v7_1080p.mp4) |
| Demonstration video (Google Drive) | https://drive.google.com/file/d/128uY5Tb18bFyWadcQ_2DB3FUpZjMZoSX/view |
| Project report (PDF) | [docs/report/Sentinel_Project_Report.pdf](docs/report/Sentinel_Project_Report.pdf) |
| Project report (DOCX) | [docs/report/Sentinel_Project_Report.docx](docs/report/Sentinel_Project_Report.docx) |

The Render free tier sleeps when idle, so the first request may take 20–30 s.

## How it works

```
ESP32-CAM  ──HTTPS POST JPEG──▶  FastAPI backend  ──REST + WebSocket──▶  Web console
(motion +        /api/v1/device/recognize   (face engine, events,           Mobile app
 capture)  ◀──result: KNOWN / UNKNOWN /      faces, users, devices)
                 NOFACE + latency
    │  UART 115200
    ▼
STM32F103  ──▶  red LED / green LED / buzzer   (offline alarm state machine)
```

- **ESP32-CAM (AI Thinker, OV3660)** — frame-difference motion detection, JPEG capture,
  HTTPS client, UART relay. Classic ESP32 cannot run reliable on-device face recognition.
- **STM32F103C8T6** — main controller; deterministic alarm FSM that keeps working with
  no network. Known: green LED 5 s. Unknown: red LED + buzzer, auto-stop 5 s.
  No face: short feedback. Silent 15 s timeout returns to ARMED.
- **Backend** — FastAPI, SQLAlchemy + PostgreSQL, dlib 128-d face encodings with
  multi-variant enrolment, tolerance 0.53 and margin gate 0.03, JWT users, per-device
  key, WebSocket, FCM push, audit log.
- **Web** — React 18 + TypeScript + Vite + Tailwind console (Dashboard, Events, Faces).
- **Mobile** — React Native 0.88 + Expo SDK 58 Android app (Overview, Events, Faces,
  Accuracy, Account).

## Repository map

| Path | Contents |
| --- | --- |
| `backend/` | FastAPI application (`app/`, Dockerfile for Render) |
| `web/` | React + TypeScript web console |
| `mobile/` | React Native + Expo mobile app |
| `docs/report/` | ESA project report (PDF and DOCX) |
| `docs/media/` | Demonstration video |
| `render.yaml` | Render blueprint (API + PostgreSQL) |

Design and operation notes — protocol, wiring, face-recognition decision and runbook —
live in the main project repository under `docs/`.

## Hardware

STM32F103C8T6 Blue Pill, ESP32-CAM (AI Thinker, OV3660), active buzzer via NPN
(1 kΩ base, PB0), red LED (PB11), green LED (PB1), 330 Ω resistors, single 5 V rail
with 470 µF across the rail near the camera, ST-Link V2, 3D-printed enclosure.
UART: PA9 → ESP32 GPIO13, PA10 ← ESP32 GPIO14, 115200 8N1, ASCII lines.

## Test data

Live backend, 13–30 December 2026: **475** face checks — 92 KNOWN (Manaal 81,
Anayah 8, Ali 3), 133 UNKNOWN, 250 NOFACE. Average latency ≈ 1.35 s; average known
confidence 54.2 %.

## Credentials

No secrets are stored in this repository. Configure `DATABASE_URL`, `JWT_SECRET`,
`DEVICE_KEY` and FCM settings through the Render dashboard or `.env` files (ignored).
