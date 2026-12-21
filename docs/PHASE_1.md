# Phase 1 · Foundation and identity

The browser uses Next.js App Router pages and controlled React forms styled with Bootstrap 5 and CSS Modules. The Node.js API uses NestJS and its Express adapter. TypeORM repositories use PostgreSQL with a versioned migration and schema synchronization disabled.

## Database and permissions

```mermaid
erDiagram
  USER ||--|| PROFILE : owns
  USER ||--o{ WORKSPACE_MEMBERSHIP : holds
  WORKSPACE ||--o{ WORKSPACE_MEMBERSHIP : contains
  USER ||--o{ USER_SKILL : selects
  SKILL ||--o{ USER_SKILL : describes
  WORKSPACE_MEMBERSHIP ||--o{ AUTH_SESSION : authenticates
```

- Profile uses its user ID as both primary and foreign key. The membership join stores the role and enabled status for a user in an individual workspace. User–Skill uses a TypeORM join table with a composite primary key. The session’s composite foreign key binds it to the correct membership.
- The migration defines normalized unique usernames and emails, constraints, indexes, workspace records and the skill catalog. Signup creates the user, profile and live membership in a single transaction. Concurrent duplicate signups rely on the database uniqueness constraint.
- Employee and Administrator can view their own account, edit their profile and skills, and browse their own workspace. An Employee sees active coworkers. An Administrator can view inactive coworkers, change other members’ roles and activate or deactivate them in the same workspace. Self-role and self-status changes are denied. Public registration always assigns Employee.
- Demo memberships use separate workspace records and flagged simulated users. Live signup cannot claim demo usernames or the demo email domain. A seeded demo login requires the demo workspace selection.

## Request and session flow

The form normalizes identity fields and validates them before sending JSON. Express middleware assigns a request ID and logs method, status and timing. Nest guards check the session and live membership where required. The global ValidationPipe turns plain input into a DTO, applies explicit transformations and rejects unknown properties or invalid values before the controller reaches the service. Services enforce workspace and business rules before TypeORM writes to PostgreSQL. Built-in Nest exception handling returns safe HTTP errors.

Login hashes no new password. It verifies the password against the stored bcrypt hash, checks active membership and issues a one-hour signed JWT with a session ID. The API sets it in a SameSite=Strict, HttpOnly cookie. Browser code sends the cookie and cannot read the token. Logout removes the session so the token cannot be reused. Deactivation removes that member’s sessions in the same transaction. Protected requests reread the membership role so changes take effect immediately.

Local HTTP uses `COOKIE_SECURE=false` in the environment example. Deploy over HTTPS and enable Secure cookies for a real deployment. Request throttling is process-local. The demo password applies to a local seed scenario and should stay in the ignored environment file.

## Phase 1 API

| Endpoint | Access | Expected response |
| --- | --- | --- |
| `POST /api/auth/register` | Public | 201 safe identity fields, 400 invalid fields, 409 duplicate or reserved account |
| `POST /api/auth/login` | Public | 200 with session cookie, 400 invalid payload, 401 invalid credentials or workspace |
| `GET /api/auth/me` | Signed in | 200 profile, skills, role and workspace, or 401 |
| `POST /api/auth/logout` | Signed in | 204 after revocation, or 401 |
| `GET /api/users` | Signed in | 200 scoped directory with optional `q`, `skillId`, and `role` filters |
| `GET /api/users/:id` | Signed in | 200 visible coworker, 400 invalid ID, or 404 outside the scope |
| `PATCH /api/users/me` | Signed in | 200 updated profile, or 400 |
| `GET /api/skills` | Signed in | 200 skill catalog |
| `PUT /api/users/me/skills` | Signed in | 200 updated skills, or 400 |
| `PATCH /api/users/:id/role` | Workspace Administrator | 200 updated role, 400 invalid input, 403 forbidden, or 404 outside the scope |
| `PATCH /api/users/:id/status` | Workspace Administrator | 200 updated status, 400 invalid input, 403 forbidden, or 404 outside the scope |

Unauthenticated protected requests return 401. Login and registration return 429 when their request limits are exceeded.

## Validation and evidence

| Input | Rules and error location |
| --- | --- |
| Display name | Required at signup. Trims surrounding whitespace, 2–70 characters with a letter and Unicode-aware name punctuation. Frontend and DTO report the field. Database checks trimmed length. |
| Username | Required, 3–20 ASCII characters, starts with a letter, then letters/digits/underscores. Frontend pattern and DTO regex agree. API lowercases before storing and PostgreSQL checks format and uniqueness. |
| Email | HTML5 email input and the DTO's email validator, maximum 254 characters. Trim and lowercase before checking uniqueness. |
| Password | At signup 8–64 characters, uppercase, lowercase, digit and symbol, with no whitespace. Both paths enforce bcrypt’s 72 UTF-8 byte limit. The password is preserved verbatim. |
| Confirmation | Required and must equal the password on both sides. It is never persisted. |
| Login | Required identifier and password, with live or demo workspace selection. The API returns a generic error for incorrect credentials. |
| Profile and skills | Profile patch allows only display name and bio (up to 280 characters). Skills accept up to 12 unique positive integer IDs. Every selected skill must exist. |
| Directory and admin changes | Positive integer IDs reject exponential notation and overflow. Role is an enum and active status is a JSON boolean. Workspace authorization and self-change rules are checked by the service. |

Example inspection query for pgAdmin or psql:

```sql
SELECT w.slug, u.username, p.display_name, m.role
FROM workspace_memberships AS m
JOIN workspaces AS w ON w.id = m.workspace_id
JOIN users AS u ON u.id = m.user_id
JOIN profiles AS p ON p.user_id = u.id
ORDER BY w.slug, u.username;
```

## Academic traceability for Phase 1

| Lab | Evidence in this phase | Viva prompt |
| --- | --- | --- |
| 04 | Array mapping, filtering and object destructuring in `frontend/src/features/account/account-page.tsx` and `backend/src/identity/users.service.ts`. | How are selected skills represented and persisted? |
| 05 | `fetch` and async error handling in `frontend/src/lib/api.ts`. `Promise.all` loads the profile and catalog in parallel. | Why can these requests run concurrently? |
| 06 | Controlled input, submit/blur events, `preventDefault`, regex and native validity methods in `frontend/src/features/auth/auth-form.tsx`. | What happens when the user bypasses browser validation? |
| 07 | REST methods, request/response status, Express middleware and a Postman run. The seed utility imports JSON and uses the database. | Where does Express fit when NestJS handles the routes? |
| 08 | Constructor injection, repository injection, a factory provider, `PickType`/`PartialType` and explicit DTO conversion in `backend/src/identity/`. | Why does a runtime DTO validate input that a TypeScript interface cannot? |
| 09 | Guards, custom decorators and pipe, JWT cookie, request IDs, Helmet and restricted CORS in the identity module and `backend/src/http.ts`. | How do 401 and 403 differ? |
| 10 | Relationship decorators, PostgreSQL constraints, indexes, SQL JOIN, and transaction boundaries in `backend/src/database/` and the identity services. | How does concurrent signup avoid duplicates? |
| 11 | JSX/TSX, props, controlled inputs, list keys, CSS Modules, reusable components and effect cleanup in the frontend. | When does a profile change re-render the account screen? |

This phase’s mapping is based on the supplied specification. Detailed course manual coverage and supplementary provider examples remain planned.
