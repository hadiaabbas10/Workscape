<p align="center">
  <img src="docs/assets/readme/office-panorama.jpg" alt="Workscape's original pixel-art coworking studio, with amber-lit desks and windows" width="1200">
</p>

<h1 align="center">W O R K S C A P E</h1>
<p align="center"><strong>Different locations. One workplace.</strong></p>
<p align="center">A real-time coworking platform with a shared pixel-art office, persistent collaboration tools, and an isolated university demo.</p>
<p align="center">
  <img src="https://img.shields.io/badge/Web-Next.js_%C2%B7_React-263140?style=flat-square" alt="Next.js and React">
  <img src="https://img.shields.io/badge/API-NestJS_%C2%B7_Express-263140?style=flat-square" alt="NestJS and Express">
  <img src="https://img.shields.io/badge/Data-PostgreSQL_%C2%B7_TypeORM-263140?style=flat-square" alt="PostgreSQL and TypeORM">
  <img src="https://img.shields.io/badge/Office-Phaser_%C2%B7_Socket.IO_%C2%B7_WebRTC-F4BB62?style=flat-square" alt="Phaser, Socket.IO and WebRTC">
</p>
<p align="center">
  <a href="#the-workplace">Workplace</a> · <a href="#architecture">Architecture</a> · <a href="#run-on-windows">Windows setup</a> · <a href="#api-overview">API</a> · <a href="#verification-and-deployment">Status</a>
</p>

| University submission | Details |
| --- | --- |
| Project | Workscape — Real-Time Coworking Platform |
| Student | Hadia Abbas |
| Roll Number | 242784 |
| University | Air University, Islamabad |
| Course | Full Stack Web Development |
| Instructor | Nauman Zafar |

<img src="docs/assets/readme/signal-divider.gif" alt="" width="320">

## The workplace

<img src="docs/assets/readme/workspace.png" alt="Actual Workscape office screen with named avatars and workplace navigation" width="1100">

Walk through the office using WASD or arrow keys, or click a destination. Nearby objects open their tools with **E**. The navigation gives direct access to work tools, while fit, zoom, and fullscreen keep the spatial view usable.

| Where | What you can do |
| --- | --- |
| Desks and Collaboration Studio | Sit at a workstation, open assigned tasks, request skill-based help, and use the shared Kanban board. |
| Atlas and Orion | See room availability, reserve a slot, and enter eligible meetings. Room and booking policies are enforced by the server. |
| Focus area and café | Run a task-linked focus session or take a break. Café activities include memory matching, a pixel garden, and synchronized tic-tac-toe. |
| Reception and Management HQ | Find onboarding and announcements, then open work boards or management tools. Executive seating and protected management actions have separate access rules. |

| Project board | Meeting room |
| --- | --- |
| <img src="docs/assets/readme/kanban.png" alt="Actual Workscape Kanban board" width="480"> | <img src="docs/assets/readme/meeting.png" alt="Actual Workscape meeting interface from an earlier browser run" width="480"> |

The screenshots come from local application sessions. See the [screenshot archive](docs/screenshots/) and [visual direction](docs/VISUAL_DIRECTION.md) for more views and artwork context.

**Employee workflow.** Sign in, open the office, find a coworker, and send a direct or room message. Open the board to review assignments and update permitted tasks across **To Do**, **In Progress**, **In Review**, and **Completed**. Submit a help beacon when a task needs another skill, or reserve a room from Meetings.

**Administrator workflow.** Manage workspace roles and account status, assign and review tasks, publish announcements, coordinate reservations, and view analytics from persisted activity and current presence. Live workspaces retain a separate Manager role with scoped permissions. In the university demo, Nauman Zafar is the Head of Workscape and Administrator with management permissions.

## Architecture

```mermaid
flowchart LR
  U["Browser · Next.js + React"] --> G["Phaser office"]
  U -->|"REST + session cookie"| N["NestJS · Express adapter"]
  G -->|"Socket.IO · movement and presence"| S["Authenticated workspace gateway"]
  U -->|"Socket.IO · updates and signaling"| S
  N --> C["Controllers → services → repositories"]
  C -->|"TypeORM"| P[("PostgreSQL")]
  C -->|"Events after persistence"| S
  S --> M["In-memory presence and call state"]
  U <-->|"WebRTC media"| B["Other authorized browser"]
```

| Technology | Why Workscape uses it |
| --- | --- |
| Next.js, React, TypeScript | App Router layouts and typed UI, controlled forms, and hooks for connection and view state. |
| Bootstrap and CSS Modules | Responsive forms and layouts with a scoped charcoal, slate, and amber visual system. |
| Node.js, NestJS and Express | A modular REST backend with dependency injection, controllers, services, guards and middleware. |
| PostgreSQL and TypeORM | Persistent CRUD, relational constraints, join entities, repository injection, transactions and reproducible migrations. |
| Phaser | Browser-only rendering for the Tiled-compatible office, collisions, sprite animation and interactions. |
| Socket.IO and WebRTC | Socket.IO handles authenticated workspace events and signaling. WebRTC handles browser audio, video and screen sharing. |

### Data model

Selected relationships from the [identity](backend/src/database/entities.ts), [collaboration](backend/src/collaboration/entities.ts), and [management](backend/src/management/entities.ts) entities.

```mermaid
erDiagram
  USERS ||--|| PROFILES : has
  USERS ||--o{ WORKSPACE_MEMBERSHIPS : holds
  WORKSPACES ||--o{ WORKSPACE_MEMBERSHIPS : grants
  WORKSPACES ||--o{ WORK_TASKS : owns
  USERS o|--o{ WORK_TASKS : assigned
  WORK_TASKS ||--o{ TASK_COMMENTS : contains
  WORKSPACES ||--o{ CONVERSATIONS : scopes
  CONVERSATIONS ||--o{ CONVERSATION_MEMBERS : includes
  USERS ||--o{ CONVERSATION_MEMBERS : joins
  CONVERSATIONS ||--o{ MESSAGES : stores
  USERS ||--o{ MESSAGES : sends
  WORKSPACES ||--o{ MEETING_ROOMS : contains
  MEETING_ROOMS ||--o{ BOOKINGS : reserves
  BOOKINGS ||--o{ BOOKING_PARTICIPANTS : invites
  USERS ||--o{ BOOKING_PARTICIPANTS : attends
  USERS ||--o{ FOCUS_SESSIONS : runs
  USERS ||--o{ NOTIFICATIONS : receives
```

Membership, conversation and booking join tables connect records across many-to-many relationships. Room locks and overlap checks protect concurrent reservation writes.

### Identity, validation and realtime

React applies form constraints and field feedback. NestJS transforms runtime DTOs and validates them with **class-transformer**, **class-validator**, regex rules, and a global **ValidationPipe**. Unknown fields are rejected. Services enforce workspace membership, resource ownership and permitted transitions before writing to PostgreSQL.

Login verifies the bcrypt password hash and issues an expiring JWT through an HttpOnly cookie. Session verification, guards, and service checks enforce RBAC. Socket.IO authenticates the connection, validates events, and limits delivery by workspace, conversation or room. Motion stays in server memory. Messages, tasks and reservations persist through the REST services.

WebRTC exchanges offer, answer and ICE messages through the authenticated gateway. Media is supplied by the real browser after permission is granted. Pre-join includes device selection and a local preview path. Simulated participants use labeled avatar tiles and supply no media tracks. STUN and TURN settings are configurable. See [Collaboration Desk](docs/COLLABORATION_DESK.md).

<img src="docs/assets/readme/signal-divider.gif" alt="" width="320">

## API overview

Routes below are relative to `/api`. Protected operations require a valid session.

| Area | Representative endpoints |
| --- | --- |
| Identity | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| People and skills | `GET /users`, `PATCH /users/me`, `PUT /users/me/skills`, `GET /skills` |
| Tasks | `GET /tasks`, `POST /tasks`, `PATCH /tasks/:id`, `DELETE /tasks/:id`, `POST /tasks/:id/comments` |
| Messaging and help | `POST /conversations/direct`, `GET /conversations/:id/messages`, `POST /conversations/:id/messages`, `GET /help-requests/matches`, `POST /help-requests` |
| Rooms and meetings | `GET /rooms`, `POST /rooms/:id/bookings`, `PATCH /rooms/:id/bookings/:bookingId`, `GET /calls/config` |
| Workspace operations | `GET /notifications`, `POST /focus`, `GET /announcements`, `GET /admin/analytics`, `GET /demo` |

## Run on Windows

Use Node.js 22, npm, PostgreSQL and pgAdmin 4. In pgAdmin, create a login role with a private password and a `workscape` database owned by that role.

```powershell
git clone https://github.com/hadiaabbas10/Workscape.git
Set-Location Workscape
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```

Replace the placeholders below in your local copy. The checked-in [backend template](backend/.env.example) and [frontend template](frontend/.env.example) list the full settings.

```dotenv
# backend/.env
NODE_ENV=development
HOST=127.0.0.1
PORT=3001
FRONTEND_ORIGIN=http://localhost:3000
COOKIE_SECURE=false
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=workscape
DB_USER=workscape
DB_PASSWORD=<your-local-postgresql-password>
JWT_SECRET=<a-random-local-signing-secret>
WORKSCAPE_DEMO_ENABLED=true
SEED_DEMO_PASSWORD=<your-local-demo-password>
```

```dotenv
# frontend/.env.local
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

Generate a local signing secret with `node.exe -p "require('node:crypto').randomBytes(48).toString('base64url')"`. Use a demo password that satisfies the registration password policy.

```powershell
# Terminal 1, from the repository root
Set-Location backend
npm.cmd ci
npm.cmd run migration:run
npm.cmd run seed
npm.cmd run start:dev
```

```powershell
# Terminal 2, from the repository root
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open [http://localhost:3000](http://localhost:3000). Choose **Workscape Demo**, enter `demo_hadia` and the password you set locally, then open the office. For administrative workflows use `demo_nauman_zafar` in the same demo workspace. For two real browser sessions, sign in separately as another seeded employee, such as `demo_ali`. University demo access is gated to non-production environments.

With an existing database, take a PostgreSQL backup and run `npm.cmd run migration:show` from `backend` before migrating. A relocation does not require running the seed again. For a local production build, run `npm.cmd run build` and then `npm.cmd start` in each application directory.

To keep local temporary files and npm cache on the project drive, run this in each PowerShell terminal from the repository root before changing directories or opening a browser test runner.

```powershell
$runtime = Join-Path (Get-Location).Path '.runtime'
New-Item -ItemType Directory -Force (Join-Path $runtime 'tmp') | Out-Null
$env:TEMP = Join-Path $runtime 'tmp'
$env:TMP = $env:TEMP
$env:npm_config_cache = Join-Path $runtime 'npm-cache'
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $runtime 'browsers'
$env:NEXT_TELEMETRY_DISABLED = '1'
```

Next.js stores its build output and cache in `frontend/.runtime/next`. Browser tests can put profiles, downloads and screenshots in the repository’s `.runtime` directory. Git ignores both runtime directories.

In Workscape Demo, open **Meetings** and join the simulated team check-in once it moves from Upcoming to Ongoing. The browser pre-join shows your camera preview and microphone meter. Simulated attendees appear as labeled avatars. Use **Administrator portal** from the office or account page to reach Nauman’s dedicated management page.

The office **Rooms** list routes your avatar to each room. Use **Sit here** at a seat marker and **Stand up** to resume movement. Atlas accepts new reservations. Orion’s reservations remain available under **Meetings → History**.

## Repository layout

```text
backend/src/
  database/        TypeORM identity entities, migrations and seed entry point
  identity/        JWT sessions, registration, profiles, roles and invitations
  workspace/       Phaser map rules, presence, Socket.IO and call signaling
  collaboration/   Conversations, messages, help beacons and notifications
  management/      Tasks, rooms, bookings, focus, analytics and demo activity
frontend/
  src/app/         Next.js App Router pages
  src/features/    Office, collaboration and management views
  public/office/   Map data and original pixel-art assets
docs/              Project specifications, technical notes and screenshots
postman/           API collection
```

## Verification and deployment

| Status | Evidence |
| --- | --- |
| Verified previously | Frontend and backend builds and lint, PostgreSQL migrations, and 10 backend unit checks. Earlier independent Chrome sessions exercised movement, Kanban updates, persistent direct messaging, room access and role restrictions. |
| Partially verified | Hadia’s browser session showed five labeled simulated coworkers, populated assignments and message history. The latest stand-up scheduling retry has not had a full browser retest. Chrome denied physical camera access during the local pre-join check. Direct video and group media were inconsistent across repeat runs. |
| Deployment | Local university submission. Public hosting, cross-network TURN verification and production rollout are pending. |

For reproducible checks, run `npm.cmd run lint` and `npm.cmd run build` inside each app, and `npm.cmd test` inside `backend`. Use a separate migrated and seeded PostgreSQL database ending in `_test` for the backend integration commands. The [Postman collection](postman/phase1.postman_collection.json) covers identity and validation. See [PROGRESS.md](PROGRESS.md) for dated results and [PROJECT_SPEC.md](docs/PROJECT_SPEC.md) for academic scope.
