<div align="center">

<img src="apps/web/public/favicon.svg" width="72" height="72" alt="Meetly logo" />

# Meetly

**Production-grade, browser-based video meetings, built with WebRTC, NestJS and React.**

A polished, Meet-style conferencing experience: instant meeting links, a pre-join lobby with device checks, adaptive video grid,
screen sharing, chat, reactions, hand raise and host controls. It runs on one `docker compose up`.

[![CI](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=githubactions&logoColor=white)](.github/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-%E2%89%A522-339933?logo=nodedotjs&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Playwright](https://img.shields.io/badge/tested_with-Playwright-2EAD33?logo=playwright&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)

</div>

---

## Screenshots

| Home                                            | Lobby (device check)                                       |
| ----------------------------------------------- | ---------------------------------------------------------- |
| ![Home](docs/screenshots/home.png)              | ![Lobby](docs/screenshots/lobby.png)                       |
| **In call: grid + chat**                        | **Screen share: spotlight + filmstrip**                    |
| ![Grid](docs/screenshots/meeting-grid-chat.png) | ![Presentation](docs/screenshots/meeting-presentation.png) |

> Captured from the Docker deployment with Chromium's synthetic camera (the green test pattern), driven by Playwright.

## Table of contents

- [Screenshots](#screenshots)
- [Highlights](#highlights)
- [Quick start (Docker)](#quick-start-docker)
- [Local development](#local-development)
- [Architecture](#architecture)
- [Monorepo layout](#monorepo-layout)
- [Frontend: atomic design](#frontend-atomic-design)
- [WebRTC design](#webrtc-design)
- [Signaling protocol](#signaling-protocol)
- [REST API](#rest-api)
- [Configuration](#configuration)
- [Testing](#testing)
- [Deployment & operations](#deployment--operations)
- [AWS with Terraform (and the AWS Emulator)](#aws-with-terraform-and-the-aws-emulator)
- [Security](#security)
- [Accessibility](#accessibility)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Troubleshooting](#troubleshooting)
- [Scaling & roadmap](#scaling--roadmap)
- [Scripts reference](#scripts-reference)
- [Contributing](#contributing)
- [License](#license)

---

## Highlights

| Area              | What you get                                                                                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Meetings**      | One-click instant meetings or links for later · human-friendly codes (`abc-defg-hij`) · join by code, dash-less code or full link                                                                      |
| **Lobby**         | Live camera preview · mic level meter · mic/camera toggles · microphone / speaker / camera pickers · remembered name & device choices · live "who's here"                                              |
| **In call**       | Adaptive 16:9 grid · 1:1 layout with floating self-view · spotlight + filmstrip · pin any tile · active-speaker highlight · auto/tiled/spotlight layouts · full screen                                 |
| **Media**         | Mic mute (instant) · camera off (releases the hardware light) · screen sharing as a separate presentation stream · hot-swap devices mid-call · speaker selection (`setSinkId`)                         |
| **Collaboration** | In-call chat with history for late joiners, unread badges and toasts · emoji reactions · raise hand (ordered queue)                                                                                    |
| **Host controls** | First participant is host · mute others · remove participants · automatic host hand-over                                                                                                               |
| **Resilience**    | Perfect-negotiation WebRTC (glare-free renegotiation) · ICE restart on failure · Socket.IO auto-reconnect with rejoin · per-peer bitrate budgeting                                                     |
| **Production**    | Validated env config · Helmet · rate limiting · payload validation on every socket event · Swagger docs · health checks · non-root, read-only containers · CSP                                         |
| **Cloud**         | Terraform for AWS (VPC, ALB with WebSockets, ECS Fargate, ECR, CloudWatch, Secrets Manager) · deployable and verified end to end on the local [AWS Emulator](#aws-with-terraform-and-the-aws-emulator) |
| **Quality**       | 120 automated tests: Jest (API + real Socket.IO e2e), Vitest (UI units), Playwright (real multi-browser WebRTC, a11y, mobile)                                                                          |

> **Naming & branding:** Meetly is an original product. The UI follows the familiar conventions of modern video-meeting
> apps (dark stage, round controls, side panels) but uses its own name, logo, copy and illustration.

---

## Quick start (Docker)

**Prerequisites:** Docker Desktop / Docker Engine 24+ with Compose v2.

```bash
cp .env.example .env          # optional: every variable has a sensible default
docker compose up -d --build --wait
```

Open **http://localhost:8080**, click **New meeting → Start an instant meeting**, then open the same link in a second
browser window (or another device on your network, see [HTTPS note](#troubleshooting)) to join.

| URL                              | Purpose                      |
| -------------------------------- | ---------------------------- |
| http://localhost:8080            | Web app                      |
| http://localhost:8080/api/docs   | Swagger UI (OpenAPI)         |
| http://localhost:8080/api/health | API health probe             |
| http://localhost:8080/healthz    | Gateway (nginx) health probe |

```bash
docker compose ps             # both services should be "healthy"
docker compose logs -f api    # follow signaling logs
docker compose down           # stop everything
```

Need a TURN relay (participants behind symmetric NAT / corporate firewalls)? See [TURN](#turn-relay).

---

## Local development

**Prerequisites:** Node.js ≥ 22 (see `.nvmrc`), pnpm ≥ 10 (`npm i -g pnpm`).

```bash
pnpm install
pnpm dev
```

`pnpm dev` builds the shared package, then runs in parallel:

| Process                    | URL                   | Notes                                                                     |
| -------------------------- | --------------------- | ------------------------------------------------------------------------- |
| API (`nest start --watch`) | http://localhost:3000 | REST under `/api`, Socket.IO under `/socket.io`                           |
| Web (`vite`)               | http://localhost:5173 | proxies `/api` and `/socket.io` to the API (same-origin, like production) |
| Shared (`tsup --watch`)    | —                     | rebuilds contracts on change                                              |

Set `PORT=5174 pnpm --filter @meetly/web dev` to move the dev server, or `API_URL=http://host:port` to proxy elsewhere.

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser A
    UA[React SPA] -- getUserMedia --> MA[(Camera / Mic)]
  end
  subgraph Browser B
    UB[React SPA]
  end
  subgraph Docker host
    NG[nginx gateway :8080<br/>static SPA + reverse proxy]
    API[NestJS API :3000<br/>REST + Socket.IO gateway]
    TURN[(coturn — optional)]
  end
  UA -- HTTPS / WSS --> NG
  UB -- HTTPS / WSS --> NG
  NG -- /api, /socket.io --> API
  UA <-. SRTP media (P2P, DTLS-encrypted) .-> UB
  UA -. relay fallback .- TURN -. relay fallback .- UB
```

- **Media never touches the server.** Audio, video and screen share flow peer-to-peer over DTLS-SRTP.
- **The API is the source of truth for presence.** It owns participant lists, the host role and chat history, and it
  relays SDP/ICE between peers in the same meeting only.
- **Single origin.** nginx serves the SPA and proxies `/api` + `/socket.io`. In development Vite does the same, so there
  is no CORS in either environment.

### Join sequence

```mermaid
sequenceDiagram
  participant B as Bob (newcomer)
  participant S as Signaling (NestJS)
  participant A as Alice (in call)
  B->>S: room:join {code, name, media}
  S-->>A: participant:joined (Bob)
  S-->>B: ack {self, participants:[Alice], messages}
  Note over B: Newcomer initiates to everyone present
  B->>S: signal {to: Alice, offer}
  S-->>A: signal {from: Bob, offer}
  A->>S: signal {to: Bob, answer}
  S-->>B: signal {from: Alice, answer}
  B-)A: ICE candidates (trickled, both ways via S)
  A--)B: Media (P2P)
```

---

## Monorepo layout

```
meetly/
├── apps/
│   ├── api/                      # NestJS 11 — REST + Socket.IO signaling
│   │   ├── src/
│   │   │   ├── config/           # env validation (class-validator), typed AppConfig, /api/config
│   │   │   ├── common/           # payload validation helper, configured Socket.IO adapter
│   │   │   ├── health/           # /api/health
│   │   │   ├── meetings/         # Room aggregate, MeetingsService (lifecycle, TTL sweep), REST controller
│   │   │   ├── signaling/        # SignalingGateway + DTOs (join, signal, chat, reactions, host controls)
│   │   │   ├── bootstrap.ts      # app factory (helmet, CORS, prefix, swagger) — reused by e2e tests
│   │   │   └── main.ts
│   │   ├── test/                 # supertest + socket.io-client end-to-end suite
│   │   └── Dockerfile
│   └── web/                      # React 19 + Vite + Tailwind CSS v4
│       ├── src/
│       │   ├── components/
│       │   │   ├── atoms/        # Button, IconButton, Avatar, Input, Select, Tooltip, Badge, Spinner, Logo, VideoElement
│       │   │   ├── molecules/    # ControlButton, Menu, Dialog, MeetingCodeForm, ChatMessageItem, ParticipantRow, …
│       │   │   ├── organisms/    # VideoTile, VideoStage, ControlBar, ChatPanel, ParticipantsPanel, PreviewCard, …
│       │   │   └── templates/    # LandingTemplate, MeetingTemplate, MessageTemplate
│       │   ├── pages/            # HomePage, MeetingPage (lobby → call → left), NotFoundPage
│       │   ├── lib/              # MeetingClient, webrtc/PeerManager, media/devices, api, layout, …
│       │   ├── store/            # zustand stores: media, meeting, toasts
│       │   ├── hooks/            # useAudioLevel, useTrackLive, useKeyboardShortcuts, …
│       │   └── styles/           # Tailwind v4 theme tokens + animations
│       ├── nginx/                # production gateway config + security headers
│       └── Dockerfile
├── packages/
│   └── shared/                   # @meetly/shared — event names, DTO types, limits, meeting-code utils (ESM + CJS)
├── e2e/                          # Playwright suite (real WebRTC with fake media devices)
├── infra/
│   ├── terraform/                # AWS: network, ECR, ALB, ECS Fargate modules + environments/*.tfvars
│   ├── emulator/                 # AWS Emulator image (signature-verified), compose file, env.sh
│   └── scripts/                  # tf-emulator.sh, push-images.sh, verify-emulator.sh
├── docker-compose.yml
├── .github/workflows/ci.yml
└── README.md
```

**Why a shared package?** The socket event names, payload types and validation limits are imported by the server,
the browser and the tests. A protocol change is then a compile error everywhere, not a runtime surprise.

---

## Frontend: atomic design

| Layer         | Responsibility                                                  | Examples                                                                                        |
| ------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| **Atoms**     | Stateless, style-only primitives. No business logic, no stores. | `Button`, `IconButton`, `Avatar`, `Input`, `Tooltip`, `VideoElement`                            |
| **Molecules** | Small compositions of atoms with local UI state only.           | `ControlButton` (icon + tooltip + state), `Menu`, `Dialog`, `MeetingCodeForm`, `ParticipantRow` |
| **Organisms** | Feature sections; may read stores and call the `MeetingClient`. | `VideoTile`, `VideoStage`, `ControlBar`, `ChatPanel`, `PreviewCard`                             |
| **Templates** | Page skeletons with slots, no data.                             | `MeetingTemplate` (stage, panel, controls, overlay)                                             |
| **Pages**     | Routing, data loading, lifecycle orchestration.                 | `MeetingPage` (lobby → joining → in-call → left / removed)                                      |

**State management.** Three small zustand stores keep React out of the real-time plumbing:

- `mediaStore`: local tracks, device lists, mic/camera/screen toggles, persisted preferences.
- `meetingStore`: phase, self, remote peers (+ streams and connection state), chat, reactions, panels, layout.
- `toastStore`: snackbar notifications.

`MeetingClient` (framework-agnostic) subscribes to the media store and pushes track changes to the `PeerManager`
and media-state updates to the server. Components only render state and call intent methods.

**Design system.** Tailwind v4 CSS-first tokens (`@theme`) define the palette (dark stage `#202124`, tiles `#3c4043`,
primary `#1a73e8`, accent `#8ab4f8`, danger `#ea4335`), elevation, and motion (`float-up`, `pop`, `slide-in-right`).
Motion respects `prefers-reduced-motion`. Inter Variable is self-hosted (no third-party font CDN).

---

## WebRTC design

| Decision                                   | Rationale                                                                                                                                                                                                   |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Full mesh, newcomer initiates**          | Lowest latency and zero media infrastructure for small meetings. Exactly one side initiates per pair, so the initial offer never collides.                                                                  |
| **W3C "perfect negotiation"**              | Either side may renegotiate at any time (screen share start/stop, ICE restart). Politeness comes from comparing socket ids, so no coordination is needed.                                                   |
| **Fixed transceiver layout**               | `audio` (sendrecv) · `video` camera (sendrecv) · `video` screen (sendonly, on demand). Remote screen streams are the "extra" video transceivers, which is robust across browsers without relying on `msid`. |
| **`replaceTrack` for mute/camera/devices** | Camera off stops the hardware track (light off) and sends `null`; turning it back on or switching devices needs **no renegotiation**.                                                                       |
| **Serialized signal queue per peer**       | ICE candidates can never race ahead of their SDP.                                                                                                                                                           |
| **Separate `<audio>` per peer**            | Audio keeps playing whatever tiles are visible, and output-device selection applies to everyone.                                                                                                            |
| **Bitrate budgeting**                      | ~2.5 Mbps uplink split across peers (250 kbps – 1.5 Mbps each) keeps a mesh of 8 usable.                                                                                                                    |
| **ICE restart**                            | `connectionState === 'failed'` triggers `restartIce()` automatically.                                                                                                                                       |

---

## Signaling protocol

Transport: Socket.IO at `/socket.io` (WebSocket first, long-polling fallback). Every client→server event is validated
with class-validator DTOs (unknown fields stripped) and **answered through an acknowledgement**:
`{ ok: true, … } | { ok: false, error, message }`.

### Client → server

| Event           | Payload                                         | Ack                                | Notes                                                                 |
| --------------- | ----------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------- |
| `room:join`     | `{ code, name, media: {audio, video, screen} }` | `{ self, participants, messages }` | Errors: `NOT_FOUND`, `ROOM_FULL`, `INVALID_PAYLOAD`, `ALREADY_JOINED` |
| `room:leave`    | —                                               | `{ ok }`                           | Same cleanup as a disconnect                                          |
| `signal`        | `{ to, data: { description? , candidate? } }`   | `{ ok }`                           | Only relayed to members of the **same** meeting                       |
| `media:update`  | `Partial<MediaState>`                           | `{ participant }`                  | Broadcast as `participant:updated`                                    |
| `hand:toggle`   | `{ raised }`                                    | `{ participant }`                  | Records `handRaisedAt` for ordering                                   |
| `chat:send`     | `{ text }` (1–1000 chars)                       | `{ message }`                      | Stored (bounded history) for late joiners                             |
| `reaction:send` | `{ emoji }` (allow-listed)                      | `{ reaction }`                     |                                                                       |
| `host:mute`     | `{ participantId }`                             | `{ ok }`                           | Host only (`FORBIDDEN` otherwise)                                     |
| `host:remove`   | `{ participantId }`                             | `{ ok }`                           | Host only; target receives `host:removed`                             |

### Server → client

`participant:joined` · `participant:left` · `participant:updated` · `host:changed` · `signal` · `chat:message` ·
`reaction` · `host:muted` · `host:removed`

All names and payload types live in [`packages/shared/src`](packages/shared/src).

---

## REST API

Base path `/api`. Interactive docs: **`/api/docs`** (OpenAPI JSON at `/api/docs-json`).

| Method | Path                  | Description                                                                     |
| ------ | --------------------- | ------------------------------------------------------------------------------- |
| `POST` | `/api/meetings`       | Create a meeting → `201 { code, createdAt, participantCount, maxParticipants }` |
| `GET`  | `/api/meetings/:code` | Look up a meeting (accepts codes without dashes) → `200` / `404`                |
| `GET`  | `/api/config`         | Client runtime config: `{ iceServers, maxParticipants }`                        |
| `GET`  | `/api/health`         | `{ status, uptimeSeconds, meetings, participants, timestamp }`                  |

```bash
curl -s -X POST http://localhost:8080/api/meetings
# {"code":"qwe-rtyu-iop","createdAt":1734470000000,"participantCount":0,"maxParticipants":8}
```

---

## Configuration

All configuration is via environment variables, **validated at boot**: the API refuses to start with invalid values.
Copy [`.env.example`](.env.example) to `.env`; Docker Compose picks it up automatically.

| Variable                            | Default                        | Description                                                                                                                      |
| ----------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `WEB_PORT`                          | `8080`                         | Host port for the nginx gateway (compose)                                                                                        |
| `NODE_ENV`                          | `production` (compose)         | `development` \| `production` \| `test`                                                                                          |
| `API_PORT`                          | `3000`                         | API listen port                                                                                                                  |
| `CORS_ORIGINS`                      | `http://localhost:8080`        | Comma-separated origins for REST/WebSocket CORS (`*` allowed for dev)                                                            |
| `MAX_PARTICIPANTS`                  | `8`                            | Per-meeting cap (mesh topology, so keep ≤ 8 for quality)                                                                         |
| `ROOM_TTL_MINUTES`                  | `1440`                         | Empty meetings are garbage-collected after this idle time                                                                        |
| `CHAT_HISTORY_LIMIT`                | `200`                          | Messages retained per meeting (0 disables history)                                                                               |
| `RATE_LIMIT_PER_MINUTE`             | `300`                          | REST requests per IP per minute                                                                                                  |
| `STUN_URLS`                         | `stun:stun.l.google.com:19302` | Comma-separated STUN servers (empty = host candidates only)                                                                      |
| `TURN_URLS`                         | —                              | Comma-separated TURN URLs, e.g. `turn:turn.example.com:3478`                                                                     |
| `TURN_USERNAME` / `TURN_CREDENTIAL` | —                              | TURN long-term credentials                                                                                                       |
| `SWAGGER_ENABLED`                   | `true`                         | Serve `/api/docs`                                                                                                                |
| `LOG_LEVEL`                         | `log`                          | `fatal` \| `error` \| `warn` \| `log` \| `debug` \| `verbose`                                                                    |
| `STATIC_DIR`                        | —                              | Path to a built web app (`apps/web/dist`). When set, the API also serves the SPA with history fallback (**single-process mode**) |

### TURN relay

Roughly 10–15% of real-world connections need a relay. Start the bundled coturn and point the API at it:

```bash
# .env
TURN_URLS=turn:<your-public-ip-or-host>:3478
TURN_USERNAME=meetly
TURN_CREDENTIAL=<strong-secret>

docker compose --profile turn up -d --build
```

---

## Testing

| Suite       | Tooling                                | Scope                                                                                                                         | Command                             |
| ----------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Shared unit | Vitest                                 | Meeting-code generation & normalization                                                                                       | `pnpm --filter @meetly/shared test` |
| API unit    | Jest                                   | `Room` aggregate, `MeetingsService`, env validation                                                                           | `pnpm --filter @meetly/api test`    |
| API e2e     | Jest + supertest + socket.io-client    | Real HTTP server and sockets: REST, join/full/invalid, signal relay isolation, chat, reactions, host controls, host hand-over | (included above)                    |
| Web unit    | Vitest + Testing Library               | Grid algorithm, formatters, preferences, atoms & molecules                                                                    | `pnpm --filter @meetly/web test`    |
| End-to-end  | Playwright (Chromium, fake camera/mic) | Real WebRTC between isolated browser contexts                                                                                 | `pnpm test:e2e`                     |

```bash
pnpm test                 # all unit + API e2e suites
pnpm build && pnpm e2e:install && pnpm test:e2e     # Playwright (boots the API, which also serves the built SPA)
pnpm test:e2e:docker      # run the same Playwright suite against the Docker stack on :8080
pnpm --filter @meetly/e2e report                    # open the HTML report
```

**What Playwright verifies** (`e2e/tests`):

- **home**: hero/clock, instant meeting, meeting-for-later dialog + clipboard, code validation, dash-less codes & full links, help dialog, carousel, unknown code / 404 routes.
- **lobby**: live preview frames, mic/camera toggles, device lists, name required + remembered, URL canonicalization, live presence count, keyboard shortcuts.
- **call**: solo tile, **two-way live audio + video (decoded frames asserted)**, mic/camera state propagation, joining muted, **3-way full mesh**, leave + rejoin, tab close, return home.
- **chat**: real-time delivery, unread badge + toast, XSS-safe rendering + safe links, history for late joiners, Shift+Enter.
- **collaboration**: raise/lower hand + queue, reactions, people panel + search + invite link, meeting details copy, **screen share incl. late joiner**, layouts & pinning, settings dialog.
- **host controls**: mute participant, remove participant, host hand-over.
- **accessibility**: axe-core WCAG 2 A/AA scans of home, lobby and meeting room.
- **responsive**: Pixel 7 emulation, full-screen panels on mobile.

Chromium runs with `--use-fake-device-for-media-stream` and `--use-fake-ui-for-media-stream`, so the media pipeline
(capture → encode → ICE → DTLS → decode → `<video>`) is exercised for real, without hardware.

---

## Deployment & operations

**Images** (multi-stage, pnpm-pruned):

| Image        | Base                               | Runs as           | Health check      |
| ------------ | ---------------------------------- | ----------------- | ----------------- |
| `meetly-api` | `node:22-alpine` + `tini`          | `node` (non-root) | `GET /api/health` |
| `meetly-web` | `nginx-unprivileged:stable-alpine` | uid 101           | `GET /healthz`    |

Compose hardening: `read_only` root filesystems, `tmpfs` for `/tmp`, `cap_drop: [ALL]`, `no-new-privileges`, log
rotation, `restart: unless-stopped`, and `depends_on: condition: service_healthy`.

**Single-process mode** (no nginx): `pnpm build && STATIC_DIR=$PWD/apps/web/dist API_PORT=8080 pnpm start` (paths resolve from `apps/api`, so use an absolute path).
The API serves the SPA with immutable caching for hashed assets and `no-cache` for `index.html`. Playwright uses
this mode locally.

**Production checklist**

1. Terminate TLS in front of the gateway (Caddy, Traefik, a cloud load balancer). Browsers only expose camera and
   microphone on **secure origins** (`https://` or `localhost`).
2. Set `CORS_ORIGINS` to your public origin.
3. Provide TURN credentials (`TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL`).
4. Optionally set `SWAGGER_ENABLED=false`.
5. Probe `/healthz` (gateway) and `/api/health` (API) from your orchestrator.
6. Ship container logs (`docker compose logs`, JSON driver) to your log stack.

---

## AWS with Terraform (and the AWS Emulator)

`infra/terraform` deploys Meetly to AWS as production-shaped infrastructure. The same code runs against
**[AWS Emulator](https://github.com/aws/aws-emulator)**, AWS's local emulator of the AWS APIs, so the whole stack
can be provisioned, inspected and torn down on a laptop or in CI without an AWS account.

```mermaid
flowchart LR
    U[Browser] -->|HTTP/HTTPS + WebSocket| ALB[Application Load Balancer<br/>idle timeout 3600 s · sticky cookie]
    subgraph VPC[VPC 10.40.0.0/16 · 2 AZs]
      ALB
      subgraph Task[ECS Fargate task · ARM64 · private subnets]
        WEB[web · nginx :8080] -->|127.0.0.1:3000| API[api · NestJS :3000]
      end
      ALB -->|target group :8080 /healthz| WEB
    end
    ECR[(ECR<br/>meetly/api · meetly/web)] -. pull .-> Task
    Task -. awslogs .-> CW[(CloudWatch Logs)]
    SM[(Secrets Manager<br/>TURN credential)] -. secrets .-> API
```

| Module            | Resources                                                                                                                                                      |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `modules/network` | VPC, public subnets (ALB) and private subnets (tasks) across `az_count` AZs, internet gateway, NAT gateway, route tables, deny-all default security group      |
| `modules/ecr`     | `meetly/api` and `meetly/web` repositories: immutable tags, scan on push, AES-256, lifecycle policy (expire untagged after 7 days, keep the last 20)           |
| `modules/alb`     | Internet-facing ALB, security group, `ip` target group with `/healthz` checks and cookie stickiness, HTTP listener (or HTTP→HTTPS redirect + TLS 1.3 listener) |
| `modules/ecs`     | Cluster (Container Insights), Fargate task definition (nginx + API sidecar), service with circuit-breaker rollback, IAM execution/task roles, log group, SGs   |
| root (`main.tf`)  | Wires the modules, injects app settings as env vars and the TURN credential from Secrets Manager                                                               |

**Design notes**

- **One task, two containers.** nginx and the API share the task's network namespace, so the web image's
  `API_UPSTREAM` is set to `127.0.0.1:3000` (Compose keeps the default `api:3000`). The ALB only talks to nginx,
  exactly like the Compose deployment.
- **`desired_count` is 0 or 1** (validated). Meetings live in process memory, and the service deploys with
  `minimum 0% / maximum 100%` so an old and a new task never split one meeting. Horizontal scaling needs a shared
  Socket.IO adapter first (see [Scaling & roadmap](#scaling--roadmap)).
- **Hardening.** Read-only root filesystems with per-container scratch volumes, all Linux capabilities dropped,
  non-root users, least-privilege IAM (the app's task role has no permissions), the tasks' security group only
  admits the ALB, `drop_invalid_header_fields` on the ALB, and the TURN secret never appears in the task definition.
- **HTTPS.** Browsers only grant camera/microphone access on secure origins, so a real deployment needs
  `certificate_arn` (ACM). Without it the ALB serves plain HTTP, which is only useful for testing.

### Deploy on the AWS Emulator

Prerequisites: Docker, Terraform ≥ 1.6, AWS CLI v2. On macOS the emulator runs in a container; the image is built
from AWS's RPM, and the build **verifies the package's GPG signature** against AWS's published key fingerprint.

```bash
docker compose build          # meetly-api:1.0.0 and meetly-web:1.0.0
pnpm emulator:deploy          # start emulator → terraform apply → push images to ECR → verify
```

That one command runs four steps you can also run on their own:

| Step                       | What it does                                                                                       |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| `pnpm emulator:up`         | Builds and starts the emulator on `https://127.0.0.1:9297` (resource endpoints on ports 9298-9317) |
| `pnpm tf:emulator apply`   | `terraform apply` in workspace `emulator` with `environments/emulator.tfvars` (38 resources)       |
| `pnpm emulator:push`       | Pushes both images into the emulated ECR                                                           |
| `pnpm emulator:verify`     | 23 checks through the AWS APIs, then pulls the images back from ECR and boots them                 |
| `pnpm tf:emulator destroy` | Tears the stack down                                                                               |
| `pnpm emulator:down`       | Stops the emulator (all emulated resources are deleted with it)                                    |

To use the AWS CLI by hand, `source infra/emulator/env.sh` first. It points the CLI, SDKs and Terraform at the
emulator using the credentials and CA it generates on each start (`~/.aws/emulator/9297/`). `pnpm tf:emulator`
also takes any other Terraform command (`plan`, `output`, `state list`, …), and resets its state automatically
when the emulator has been restarted, because the emulator keeps everything in memory.

> **What the emulator does and doesn't run.** The AWS Emulator matches AWS most closely on **control-plane** APIs.
> Every resource above is created, described, updated and destroyed exactly as on AWS, and the ALB listener and the
> ECR registry even answer on local ports. But **ECS never starts the task's containers**, a known emulator gap
> (`issues/things-that-do-not-work/…-ecs-containers-never-execute…` in its repository). So the service reports
> `desired 1 / running 0`, and the ALB answers `503` (no healthy targets). It also only forwards to targets the
> emulator itself runs, so a container outside it can't be attached. To use the app locally, use the Docker
> Compose deployment on <http://localhost:8080>. The emulator deployment validates the infrastructure.
>
> Two other gaps are handled by the scripts:
>
> - The emulator's registry stores pushed layers but refuses manifest uploads. `push-images.sh --emulator` therefore
>   uploads layers with `docker push` and registers the manifest through `aws ecr put-image`.
> - Telemetry is **off** by default in `infra/emulator/compose.yml`. Set `EMULATOR_TELEMETRY=on` to share usage data with AWS.

### Deploy on real AWS

```bash
cd infra/terraform
cp environments/production.tfvars.example environments/production.tfvars   # set certificate_arn, public_url, …
cp backend.tf.example backend.tf && terraform init                         # remote state in S3 (recommended)
terraform workspace select -or-create production

# 1. Create the registries, push images, then roll out everything else
terraform apply -var-file=environments/production.tfvars -target=module.ecr
cd ../.. && docker compose build && bash infra/scripts/push-images.sh && cd infra/terraform
terraform apply -var-file=environments/production.tfvars

# 2. Point DNS (Route 53 alias or CNAME) for public_url at the alb_dns_name output
terraform output
```

Images are built for `linux/arm64` (Graviton) by default. On an x86 build host, either set `PLATFORM=linux/amd64` and
`cpu_architecture = "X86_64"`, or build arm64 images with `docker buildx build --platform linux/arm64`. Releases use
a new `image_tag`, because ECR tags are immutable: push the new tag, then `terraform apply -var image_tag=1.0.1`.

**Inputs** (see `variables.tf` for all of them): `environment`, `aws_region`, `vpc_cidr`, `az_count`,
`enable_nat_gateway`, `alb_ingress_cidrs`, `certificate_arn`, `public_url`, `image_tag`, `cpu_architecture`,
`task_cpu`, `task_memory`, `desired_count`, `log_retention_days`, `app_config` (Meetly settings) and
`turn_credential` (sensitive). **Outputs**: `app_url`, `alb_dns_name`, `alb_zone_id`, `ecr_repository_urls`,
`images`, `ecs_cluster_name`, `ecs_service_name`, `task_definition_arn`, `log_group_name`, `vpc_id`, `target`.

> TURN relays need UDP and a public IP, which an ALB can't provide. Run coturn on a small EC2 instance or use a
> managed TURN service, and pass its URL through `app_config.turn_urls`.

---

## Security

- **Transport**: media is end-to-end encrypted in transit between peers (mandatory DTLS-SRTP). Signaling goes over the same origin as the app.
- **Input validation**: every socket payload is validated and whitelisted; names are trimmed and whitespace-collapsed; chat is length-limited; reactions are allow-listed; SDP size is capped; socket buffers are capped at 256 KB.
- **Isolation**: signals are only relayed to participants of the sender's meeting; host actions are authorized on the server.
- **HTTP hardening**: Helmet on the API; strict CSP, `X-Frame-Options: DENY`, `Permissions-Policy` (camera/mic/display-capture limited to self), `nosniff` and COOP from nginx.
- **Abuse protection**: per-IP REST rate limiting (`@nestjs/throttler`, proxy-aware); meetings use about 141 trillion (26¹⁰) possible codes generated from a CSPRNG.
- **XSS**: React escapes all user content; chat links use `rel="noopener noreferrer"`.
- **Supply chain**: pnpm `allowBuilds` allow-list for dependency install scripts; frozen lockfile in CI and Docker.

---

## Accessibility

Semantic landmarks, labelled controls (`aria-label`, `aria-pressed`, `aria-expanded`), native `<dialog>` with focus
trap, keyboard-reachable tile actions, live regions for chat/toasts/reactions, visible focus rings and reduced-motion
support. Verified with axe-core in CI.

## Keyboard shortcuts

| Shortcut                  | Action                       |
| ------------------------- | ---------------------------- |
| `⌘/Ctrl + D`              | Toggle microphone            |
| `⌘/Ctrl + E`              | Toggle camera                |
| `Enter` / `Shift + Enter` | Send chat message / new line |
| `Esc`                     | Close menus and dialogs      |

---

## Troubleshooting

| Symptom                                                                    | Fix                                                                                                                                           |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Camera/mic blocked when opening `http://<LAN-IP>:8080` from another device | Browsers require a secure origin. Use `localhost`, or put HTTPS in front (e.g. `caddy reverse-proxy --from https://meetly.local --to :8080`). |
| Participants see each other's tiles but stay on "Connecting…"              | Their networks block direct P2P. Configure TURN (see [TURN](#turn-relay)).                                                                    |
| "This meeting is full"                                                     | Raise `MAX_PARTICIPANTS` (mesh quality degrades past ~8).                                                                                     |
| No audio output on Safari                                                  | Safari ignores `setSinkId`. Audio plays on the default device.                                                                                |
| Port 8080 in use                                                           | `WEB_PORT=9090 docker compose up -d`.                                                                                                         |

---

## Scaling & roadmap

The current design targets meetings of **up to 8 people on a single API instance**. Paths to grow:

- **Horizontal signaling**: move `MeetingsService` storage to Redis and add `@socket.io/redis-adapter`; the service is already isolated behind one class.
- **Large meetings**: replace the mesh with an SFU (mediasoup, LiveKit, Janus) behind the same signaling contract, and add simulcast.
- **Product**: waiting room / "ask to join", authentication & scheduled meetings, live captions, background blur, recording, breakout rooms.

---

## Scripts reference

| Command                                                | Description                                           |
| ------------------------------------------------------ | ----------------------------------------------------- |
| `pnpm dev`                                             | Run API + web + shared in watch mode                  |
| `pnpm build`                                           | Build shared, API and web                             |
| `pnpm start`                                           | Start the compiled API                                |
| `pnpm lint` / `pnpm lint:fix`                          | ESLint (flat config, typescript-eslint, React hooks)  |
| `pnpm format` / `pnpm format:check`                    | Prettier (+ Tailwind class sorting)                   |
| `pnpm typecheck`                                       | `tsc` across all packages                             |
| `pnpm test`                                            | Unit + API e2e tests                                  |
| `pnpm test:e2e`                                        | Playwright suite (local servers)                      |
| `pnpm test:e2e:docker`                                 | Playwright suite against `http://localhost:8080`      |
| `pnpm docker:up` / `docker:down` / `docker:logs`       | Docker Compose helpers                                |
| `pnpm emulator:deploy`                                 | AWS Emulator: start → Terraform apply → push → verify |
| `pnpm emulator:up` / `emulator:down` / `emulator:logs` | AWS Emulator container helpers                        |
| `pnpm tf:emulator <terraform command>`                 | Terraform against the emulator (`plan`, `apply`, …)   |
| `pnpm emulator:push` / `emulator:verify`               | Push images to emulated ECR / smoke-test the stack    |
| `pnpm tf:fmt` / `tf:validate`                          | Format / validate the Terraform code                  |

---

## Contributing

1. Fork and create a feature branch: `git checkout -b feat/my-change`.
2. Keep the layers honest: atoms stay presentational, and real-time logic belongs in `lib/`, not in components.
3. Change the protocol only in `packages/shared` and add a test on both sides.
4. Run `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e` before opening a PR.
5. Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:` …).

## License

[MIT](LICENSE) © Meetly contributors
