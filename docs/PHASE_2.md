# Phase 2 · Multiplayer office

Open [the office](http://localhost:3000/workspace) after signing in, or choose **Open office** from the authenticated account page. For a two-person demo, sign in through independent browser sessions with two seeded employee accounts and select **Workscape Demo** in both sessions.

## Map and controls

- Click or focus the office, then move with WASD or the arrow keys. Press E or click the amber marker of a nearby workstation. On mobile use the visible directional buttons and the contextual action above the map.
- Switch between the whole-office view and the camera that follows your avatar. The Rooms list shows current occupancy. People displays connection and availability, including offline workspace members.
- The receptionist links to the directory and controls. Press E near a personal desk to sit, stand, or check whether personal tasks and assistance are available. Tasks and the help beacon are planned. The café and focus library change availability. Meeting rooms and the collaboration board describe the planned reservations, room chat and Kanban functions.
- Atlas is open to workplace members. Orion is restricted to Administrators. Room names and occupancy are visible in the workspace directory. Positions inside Orion are hidden from other roles.
- The seeded employee accounts are explicitly labeled as demo accounts. Their avatars appear when a person signs in and joins. Autonomous agents remain planned.

## Tiled map and original artwork

The map is [office.json](../frontend/public/office/office.json), a Tiled 1.11 orthogonal tilemap with 16×16 tiles. It has architecture, floor overlays, walls, a PNG collection for furniture, solid collision objects, room bounds, workstation markers, seat and exit anchors, labels and reception spawns. Phaser uses nearest-neighbor rendering and sorts furnishings and avatars by their foot position. Six original character palettes share four directions, separate walk and idle frames, and a seated pose facing the workstation monitor.

[The original art source](../frontend/tools/build-office-art.cjs) generates the map, textured floors, windows, detailed furniture, plants, lighting details and the animated avatar PNG sheet. From `frontend`, regenerate with `node.exe tools/build-office-art.cjs`. The server reads the same map as the client at startup. Restart the API if the office geometry changes. Deploy both folders together, or set `OFFICE_MAP_PATH` on the API to the same exported map. The six supplied art references guided the layout, room thresholds, interior details and sprite direction. The released map and sprites use original graphics.

## Real-time contract

Socket.IO uses the `/workspace` namespace and `/api/socket.io` transport path. The path keeps the existing HttpOnly session cookie in scope. The server checks the configured frontend origin and uses the same signed session and active workplace membership as HTTP. It rechecks connected sessions every four seconds, closes revoked sessions and restores authorized participants after a network reconnect. Two tabs for one user share one avatar. The oldest active tab has movement control until it leaves.

| Direction | Event | Payload and behavior |
| --- | --- | --- |
| Client → server | `workspace:join` | `JoinWorkspaceDto` takes a positive workspace ID. The server compares it with the session membership and acknowledges a scoped player snapshot or a rejection. |
| Client → server | `player:move` | `MovementDto` takes x and y intent values from −1, 0, 1. The server looks up the sender, throttles movement, normalizes diagonals and applies collision and role checks. Clients interpolate accepted positions. |
| Client → server | `presence:update` | `AvailabilityDto` accepts available, busy, focus, break or away. The server acknowledges valid changes and broadcasts them in the workspace only. |
| Client → server | `workstation:seat` | `WorkstationSeatDto` accepts a desk ID and `sit` or `stand`. The server checks proximity and occupancy on sit, locks movement while seated, and broadcasts the pose through `presence:updated`. Standing or disconnecting the controlling tab releases the seat. |
| Server → client | `player:moved`, `presence:updated` | Authoritative player pose or presence on changes. The server derives room membership from accepted coordinates. |
| Server → client | `player:left`, `workspace:state`, `session:expired` | Removes a final disconnected avatar, refreshes scope on role changes, or ends a revoked session. |

The client never specifies a user identity or desired coordinates. NestJS owns movement state in memory and does not write movement frames to PostgreSQL. Room membership is derived from position on the server, with a membership requirement at the workspace level and an Administrator check at the Orion boundary. Availability is manually selected in this phase. In meeting is derived from the current meeting room and Offline is derived from disconnecting the last socket. An offline avatar can resume its location and selected status for up to one minute on the same server.

Run `npm.cmd test` and `npm.cmd run test:workspace` in `backend` for geometry and socket tests. The socket test needs a migrated database and the demo seed; it creates and revokes test sessions for two seeded accounts. Phase 1 regression tests still use a separate `_test` database.
