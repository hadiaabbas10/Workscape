# Phase 3 · Communication and collaboration

Open [the office](http://localhost:3000/workspace) and use **Messages**, **Help beacon**, or **Notifications** in the header. Click an employee’s avatar or name to open a direct conversation. **Request assistance** at a workstation opens the same beacon form. The **Profile** page offers twelve illustrated appearance presets with distinct hairstyles, hair colors, skin tones and outfits. **Save profile** persists the choice and updates coworkers’ views, including seated avatars.

## Behavior and boundaries

- Workspace chat is available to active workspace members. Room chat follows the avatar’s current room and checks membership on every request. Orion still requires the Administrator role. Direct conversations are visible only to their participants. The server derives senders from the authenticated session.
- Messages and per-conversation read positions are persistent. Text is validated on the form, DTO and database boundaries, rendered as text, and delivered after commit. Workspace and room messages appear briefly above visible speakers. Direct messages stay inside the chat panel.
- Matching intersects the required stored skill with current online, **Available**, active coworkers in the same workspace and excludes the requester. Matches sort by display name and user ID. The invitation list is captured when a beacon is created. The server rechecks availability and skill when a coworker accepts.
- Only one open request per requester is allowed. Accept, decline, cancel, start and resolve actions are authorized and recorded. A PostgreSQL row lock serializes competing acceptances so one helper wins. Acceptance opens a participant-only direct conversation. The animated map marker signals an active request without sharing its description.
- The notification inbox is private to each user and workspace. Help invitations, acceptance and resolution are retained with timestamps and read state. Mark one or mark all as read from the header panel.
- Seeded Hadia and Fatima use the long-haired and bun presets. Ali, Shahmir, Abdullah and Nauman Zafar use the side-part, curly, fade and swept/glasses presets. Walk, idle, seated and conversation portrait frames are generated from the same original artwork source.

## REST and real-time contract

| API | Purpose |
| --- | --- |
| `GET /api/conversations` | Authorized workspace, current-room and direct channels with unread counts |
| `POST /api/conversations/direct` | Reuse or create a direct channel for an active coworker |
| `GET/POST /api/conversations/:id/messages` | Cursor-based message history and validated send |
| `PATCH /api/conversations/:id/read` | Advance the caller’s read position |
| `GET /api/help-requests/matches?skillId=` | Deterministic preview of currently eligible coworkers |
| `GET/POST /api/help-requests` | Paginated visible requests and beacon creation |
| `GET/PATCH /api/help-requests/:id` | Authorized detail, history and lifecycle transitions |
| `GET /api/help-requests/beacons` | Active requester IDs for map indicators |
| `GET /api/notifications` | Paginated inbox and unread total |
| `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all` | Mark caller-owned notifications read |
| `PATCH /api/users/me` | Update profile fields and validated avatar preset index |

Socket.IO uses the existing authenticated workspace connection. `chat:message` is scoped to a workspace, physical room or participants. `chat:read`, `help:changed` and `notification:changed` invalidate the relevant user’s data. `help:beacon` updates a workspace marker, and `presence:updated` carries the updated avatar preset. The gateway rechecks session and room access for collaboration deliveries. No external matching or AI service is used.

The [component catalog](https://21st.dev/community/components) informed the compact notification and messaging panels. They use the existing Workscape palette and components.

## Verification

Run `npm.cmd run migration:run` in `backend`. Run `npm.cmd run test:collaboration` against a migrated, seeded database with a name ending in `_test`. The suite covers workspace and room delivery, private channel access, message validation, eligibility, competing acceptances, rejection, cancellation, persisted history, notification ownership and avatar validation. It restores the seeded test profiles and removes records created by the test.
