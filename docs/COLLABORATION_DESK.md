# Collaboration desk

Open **Virtual office**, **Kanban board**, **Messages**, or **Meetings** in the workplace navigation. These views keep the authenticated office connection open. The Collaboration Studio board and personal computer both open the same persisted Kanban. Rooms, announcements, focus and role-gated administration use their existing services.

The board has To Do, In Progress, In Review, and Completed columns. Drag a task by its grip or use its status selector. Managers and Administrators assign work, and employees can move tasks assigned to them. A management review can complete a task in review. Posted comments retain their author and timestamp. The seeded demo board is inserted idempotently when the university demo starts.

Messages keep their workspace, room or direct authorization in NestJS. The conversation list displays unread counts, and room speech bubbles only appear near a sender in the same visible room. Click a coworker to open profile details or start a direct conversation or call.

## Calls

Two authenticated human-controlled sessions can place a direct call. The other person can accept or decline. For a group call, move the avatars into the same authorized meeting room and choose **Join room meeting**. The room call uses a small WebRTC mesh of up to four people. The gateway limits and validates signaling, restricts it to participants, and removes members on disconnect or room exit. Direct and room chat continue to use the existing PostgreSQL conversations.

Use the meeting toolbar to enable a microphone or camera and choose a screen to share. Device permissions are requested on those actions. You can remain connected with both devices off. Leaving stops local media tracks. A simulated employee cannot join or receive a call.

Use localhost for this development environment and HTTPS for a deployed application. Screen capture requires a user action and browser permission. [MDN screen capture documentation](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia)

Optionally set `RTC_STUN_URLS` and `RTC_TURN_URLS` as comma-separated URLs in the backend environment. Provide `RTC_TURN_USERNAME` and `RTC_TURN_PASSWORD` for a TURN relay. Only authenticated clients can fetch this configuration. Provision scoped, short-lived relay credentials for public deployment. [MDN ICE server configuration](https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/RTCPeerConnection)

## University roster

Nauman Zafar’s existing account is the only demo Administrator and grants management capabilities. Abdullah, Hadia Abbas, Ali Haider, Fatima and Shahmir are Employees. Shahmir retains `demo_shahmir`. Employees may enter the demo HQ, while the management controls remain protected by backend roles and Nauman alone may use the executive workstation. Signing in as Nauman suspends his simulated counterpart while the real session is active. The separate Manager role is retained for live workspaces. Demo accounts stay disabled in production.

## Shareable workspace invitations

Managers and Administrators can create employee links in Management for non-demo workspaces. A link carries a cryptographically random one-use or bounded-use token, expires within 168 hours, and can be revoked. PostgreSQL stores only its SHA-256 digest. Signup locks the invite row inside the registration transaction, so two simultaneous uses cannot exceed its use limit. An invitation always creates an Employee membership and cannot convey Manager or Administrator access. Demo workspace invitations are rejected. The preview endpoint returns the workspace name and expiry only, is rate limited, and the registration page removes the token from the address bar after preview.

Public deployment remains a separate phase. Use HTTPS, trusted frontend origins, `COOKIE_SECURE=true`, managed database credentials and short-lived TURN credentials before sharing production links.
