# Phase 4 workplace management

Open Workplace management in the office toolbar. The panel keeps the office socket connected while you manage tasks, reservations, focus and announcements. Computers open your assignments. The whiteboard opens the shared board. Meeting stations open their schedules, and the Focus Library and reception open the timer and announcements.

The office exposes labeled Kanban, reservations, focus, demo, messages and help controls. Use the camera toolbar to fit the whole map, follow your avatar, zoom or enter fullscreen.

## Access and persistence

| Feature | Main requests | Permission and integrity |
| --- | --- | --- |
| Tasks | `GET/POST /api/tasks`, `PATCH/DELETE /api/tasks/:id` | Workspace members see the shared board. The creator and an administrator can edit or delete. An assignee can move their task between columns. Assignments must target active workspace members. |
| Reservations | `GET /api/rooms`, `POST /api/rooms/:id/bookings`, `PATCH/DELETE /api/rooms/:id/bookings/:bookingId` | The organizer or an administrator manages a reservation. Administrators schedule Orion. The organizer counts toward capacity. A private booking grants physical and chat access to participants during its time slot. |
| Focus | `GET/POST /api/focus`, `PATCH /api/focus/:id` | A timer belongs to its employee and requires an unfinished task they created or were assigned. PostgreSQL allows one running or paused timer per employee per workspace. |
| Administration | `GET /api/admin/analytics`, `PATCH /api/rooms/:id`, `PATCH /api/users/:id/role`, `PATCH /api/users/:id/status` | Backend guards enforce Administrator access. Charts use persisted task, help and focus records and current room presence. |
| Announcements | `GET/POST /api/announcements` | Members can read. Administrators publish to their workspace. |
| Demo | `GET/POST /api/demo` | Hadia and demo administrators can control the scenario. The service requires active, seeded profiles and a demo workspace. |

Saving or cancelling a reservation locks its meeting-room row in a PostgreSQL transaction. A competing request for that room waits, then checks the committed bookings. The rule is `existing.start < requested.end AND existing.end > requested.start`, so consecutive slots can share a boundary. Overlaps return HTTP 409. The reserve limit is eight hours. The server rechecks private room membership on physical moves, chat reads and writes, and live delivery. An unauthorized employee sees the room’s reserved time without its meeting title or participant list.

Focus uses a server deadline. Pausing stores the remaining time and restores normal presence. The timer resumes from that duration and completes on the server if the browser closes. Notifications still persist while focus is active. Non-urgent live inbox updates wait until focus ends or pauses, and urgent help requests still appear. The office fetches fresh data after authenticated `management:changed` events following successful writes.

## Solo demo

1. Choose **Workscape Demo** at sign-in and use `demo_hadia` with the local seed password. Open the office.
2. Ali, Fatima, Shahmir, Abdullah and Nauman Zafar appear as **Simulated employee**. A real session signing into one of those accounts takes control of that employee. Shahmir retains the existing `demo_shahmir` username.
3. Submit a PostgreSQL Help Beacon. Ali can match based on his stored PostgreSQL skill and available presence. He claims it through the normal help service and sends a clearly labeled message in the real direct conversation. Hadia can resolve it.
4. Open Tasks to see the simulated employees’ assigned work move through the board. In Reservations, see the team check-in schedule and live room occupancy. Demo employees use the same collision and seat rules as other avatars.
5. Open **Demo** to pause or reset. Pause stops automation. Reset clears generated tasks, reservations and their notifications, then restarts the scenario. User-created work and collaboration history are retained. Pause before a two-person demo to keep the office human-controlled.

The demo timer and pause setting live in the local NestJS process. The pause clears when all human players leave the demo office or the backend restarts. Demo data belongs to Workscape Demo and does not appear in the live workspace. The office and demo run locally. No external AI service is required.

## Café recreation and presence

Walk to a café cabinet and press **E**. The memory game and garden run locally. Tic-tac-toe has one table per workspace. Both employees must enter the café and join. The gateway validates each move and tells only the participants when the board changes. Both players must choose replay. A departure frees the seat and clears the round.

The backend derives availability in this order: Offline, Focusing, In Meeting, On Break, Working, Away, Available. Away starts after five minutes outside a higher-priority activity. Working employees remain eligible to help, behind Available coworkers with the same skill. Breaks and focus silence non-urgent live inbox updates while keeping the records in PostgreSQL.

## Run and verify

Use PowerShell. On an existing database run `npm.cmd run migration:run` from `backend` before restarting the API. Run `npm.cmd run build` and `npm.cmd run lint` from each application. Use a migrated, seeded database whose name ends in `_test` for `npm.cmd run test:management` in `backend`. The suite verifies workspace access, socket updates, booking races, private meeting authorization, focus notification delivery, and reset boundaries.
