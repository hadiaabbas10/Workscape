# WORKSCAPE
## Real-Time Interactive Coworking Platform

Act as a senior full-stack software architect, UI/UX designer, product designer, database engineer, software development mentor and technical documentation specialist.

I am a BS Computer Science student at Air University Islamabad, developing my final semester project for Full Stack Web Development (CS-301/CS-301L). I need you to prepare exceptionally detailed, implementation-ready project documentation for Workscape.

This project must stand out from conventional university projects in terms of visual excellence, interactivity, originality, full-stack engineering, backend functionality, security, database design and practical usefulness.

I have approximately three days to develop the project with AI assistance. However, I must personally understand its architecture, implementation, code flow and technical concepts well enough to answer detailed viva questions.

Do not sacrifice genuine functionality for visual appearance. Both must be excellent.

---

# 1. PROJECT OVERVIEW

**Project name:** Workscape

**Project title:** Workscape — Real-Time Interactive Coworking Platform

**Project description:**

Workscape is a web-based workplace management and collaboration system featuring an interactive 2D pixel-art workspace where remote teams can communicate in real time, check employee availability, request skill-based assistance, manage shared tasks and book meeting rooms. It also includes focus sessions, live notifications, role-based access and an administrative dashboard for employee and workspace management.

The project's main selling point is that it is a remote workplace management and collaboration system with an interactive spatial interface, not an office simulator with management features attached.

Treat the pixel-art environment as an innovative user interface through which users access actual workplace services.

---

# 2. PROBLEM STATEMENT

Remote and hybrid teams face several problems:

- Employees cannot easily determine whether coworkers are available.
- Communication tools, task management systems and meeting platforms are fragmented.
- Employees do not always know which coworker has the expertise needed to solve a particular problem.
- Remote workers experience unnecessary interruptions during focused work.
- Spontaneous collaboration is more difficult than in physical offices.
- Managers lack a unified view of workspace resources, team activities and task progress.
- Meeting room availability, scheduling and collaboration require coordination across multiple platforms.
- Remote employees can feel disconnected from their teams.

Workscape addresses these issues by combining workplace management, communication, task coordination, skill-based assistance and resource management in one shared interactive environment.

Do not describe the platform as an employee surveillance system. Availability, focus sessions and task updates should be based on appropriate user actions and system events rather than intrusive monitoring.

---

# 3. PROJECT OBJECTIVES

The application must:

1. Create a visually exceptional, interactive digital workplace.
2. Enable genuine real-time multiplayer interaction.
3. Connect available employees with coworkers who need their expertise.
4. Provide integrated workplace communication and task management.
5. Manage meeting room reservations and prevent scheduling conflicts.
6. Support individual and group focus sessions.
7. Provide secure authentication and role-based authorization.
8. Implement comprehensive frontend and backend form validation.
9. Demonstrate meaningful REST API architecture.
10. Use PostgreSQL as a persistent relational database.
11. Demonstrate all relevant TypeORM relationship types.
12. Implement modular NestJS architecture and dependency injection.
13. Demonstrate practical React and Next.js concepts.
14. Provide meaningful administrative functionality.
15. Support a reliable solo demonstration with simulated employees.
16. Remain understandable and manageable for an undergraduate-level viva.

---

# 4. ORIGINALITY AND DIFFERENTIATION

Existing virtual office platforms such as Gather, WorkAdventure and Kumospace provide inspiration for the general category of spatial collaboration.

However, Workscape must have its own original identity, office layout, visual design, functionality and workflows.

Do not copy the interface, proprietary assets, branding or complete implementation of any existing platform.

Workscape's distinctive features should include:

- Skill-based help beacon and employee matching.
- A complete assistance request lifecycle.
- Interactive office objects connected to actual backend modules.
- Task-linked focus sessions.
- Availability-aware employee matching.
- Real-time shared task boards.
- Meeting rooms with reservation and access rules.
- Workspace occupancy visualization.
- An interactive employee onboarding and demonstration mode.
- Integration of spatial navigation with traditional workplace management interfaces.

The project should differentiate itself through the combination and integration of these features. Do not make unsupported claims that no existing product has similar features.

---

# 5. MANDATORY TECHNOLOGY STACK

The academic focus is full-stack web development. The following technologies must be central to the project.

## Frontend

- Next.js
- React.js
- TypeScript
- JavaScript ES6+
- HTML5
- CSS3
- Bootstrap 5
- CSS Modules

Use Next.js App Router for page navigation, layouts and frontend architecture.

Use React functional components, reusable components, props, children, hooks, controlled forms, conditional rendering, list rendering and component composition.

Use custom CSS to give the application a unique visual identity. Bootstrap should support forms, responsive layouts, utilities and selected interface components without making the website look like a generic Bootstrap template.

## Backend

- Node.js
- NestJS
- Express.js through NestJS's Express HTTP adapter
- TypeScript
- REST APIs

NestJS must be the primary backend framework.

Implement proper separation of responsibilities between:

- Modules
- Controllers
- Services
- Providers
- Entities
- Repositories
- DTOs
- Guards
- Middleware
- Pipes
- Decorators
- WebSocket gateways
- Configuration services
- Utility functions

Do not place business logic inside controllers.

Use constructor-based dependency injection and reusable services.

Do not create an unnecessary separate Express backend when NestJS already uses Express. Instead, demonstrate meaningful Express middleware and explain the underlying HTTP platform.

## Database

- PostgreSQL
- TypeORM
- pg driver
- pgAdmin 4
- SQL

Use PostgreSQL for persistent application data.

Use TypeORM entities, repositories, relationships, constraints and migrations.

Do not replace PostgreSQL with Firebase, MongoDB, Supabase backend services or localStorage.

## Real-time Communication

- Socket.IO
- @nestjs/websockets
- @nestjs/platform-socket.io
- socket.io-client

Use Socket.IO for:

- Multiplayer movement
- Online presence
- Room membership
- Live messages
- Help beacon notifications
- Task updates
- Availability updates
- Meeting notifications
- Demo employee synchronization

## Interactive Pixel-Art Environment

- Phaser.js
- Tiled Map Editor
- Licensed pixel-art tilesets
- Character sprite sheets
- PNG graphics
- Tiled JSON map files

Use Phaser as a dedicated rendering and interaction layer inside Next.js.

Phaser must not replace React or become responsible for the entire application.

React remains responsible for forms, dashboards, task boards, employee management, authentication and normal web interfaces.

## Security and Validation

- class-validator
- class-transformer
- @nestjs/mapped-types
- NestJS ValidationPipe
- Regular expressions
- HTML5 Constraint Validation API
- @nestjs/jwt
- bcrypt
- Helmet
- CORS
- @nestjs/config
- AuthGuard
- RolesGuard
- Custom decorators
- Custom pipes
- Environment variables

## Visual Enhancements

- Lucide React for interface icons.
- Recharts for meaningful administrative analytics.
- CSS transitions and animations.
- Optional subtle sound effects with mute controls.

## Development and Testing

- Visual Studio Code
- npm
- Git and GitHub
- Postman
- Postman Collection Runner
- React Developer Tools
- Jest or the NestJS project's configured equivalent test runner
- Supertest
- ESLint
- Prettier

I use Windows and VS Code. Whenever providing terminal commands, include PowerShell-compatible commands and use npm.cmd where necessary because PowerShell execution policies may block npm.ps1.

Use stable, mutually compatible package versions and provide exact installation commands.

---

# 6. TECHNOLOGY USAGE PRIORITY

The following order represents academic and implementation importance, not measured lines of code:

1. NestJS
2. React
3. Next.js
4. PostgreSQL
5. Node.js
6. TypeScript
7. Socket.IO
8. JavaScript ES6+
9. TypeORM
10. Phaser.js
11. HTML5 and CSS3
12. Express.js
13. Bootstrap
14. Tiled
15. Recharts
16. Lucide React

Security, validation, DTOs, dependency injection, authentication and authorization must be treated as essential components rather than optional enhancements.

Phaser should provide exceptional visual interactivity, but it must not overshadow the full-stack subject requirements.

Avoid unnecessary technologies such as Unity, Unreal Engine, Three.js, Redux, microservices, Kubernetes, mandatory Docker infrastructure or paid AI APIs.

The project should use a modular monolithic architecture that is easy to develop, test and explain.

---

# 7. COMPLETE VISUAL DESIGN DIRECTION

I want Workscape to look exceptionally polished, artistic, human-designed and professional.

The UI must not resemble generic AI-generated SaaS dashboards.

Avoid:

- Excessive gradients.
- Unnecessary glowing effects.
- Random purple or blue cards.
- Excessive rounded containers.
- Generic illustrations.
- Emoji-based furniture.
- Pixel art created exclusively from basic CSS rectangles.
- Decorative text that adds no value.
- Excessive headings and meaningless statistics.
- Overloaded interfaces.

## Visual identity

Workscape should have an original professional identity combining:

- Premium workplace software.
- Cozy 16-bit pixel-art aesthetics.
- Modern editorial design.
- Warm architectural interiors.
- Subtle game-inspired interactions.
- Clean, restrained productivity interfaces.

A potential visual palette:

- Warm cream and ivory.
- Muted olive and sage green.
- Deep charcoal.
- Warm walnut brown.
- Soft amber.
- Terracotta accents.
- Restrained coral for important notifications.

Create an alternative dark theme only if it does not consume development time needed for essential functionality.

Use pixel-style typography selectively for workspace labels or branding. Use a highly readable sans-serif font for application forms, dashboards and content.

## Professional pixel-art assets

Use real, professionally designed, properly licensed pixel-art game assets.

Potential asset sources:

- LimeZu Modern Interiors.
- LimeZu Modern Office Revamped.
- Compatible animated character sprite sheets.
- itch.io asset marketplace.
- Other appropriate licensed original asset packs.

Verify each asset's license and record attribution in the project documentation.

Do not use unlicensed assets extracted from existing games.

Use one consistent tile size, preferably 16×16 or 32×32 pixels depending on the selected pack.

Use nearest-neighbor rendering and Phaser pixel-art settings to preserve sharp edges.

The office should contain:

- Detailed wood or tiled flooring.
- Computer desks with monitors.
- Office chairs.
- Conference tables.
- Bookshelves.
- Plants.
- Noticeboards.
- Coffee facilities.
- Sofas.
- Windows.
- Lighting details.
- Decorative rugs.
- Doors.
- Meeting room signs.
- Individual employee avatars.

The entire environment should feel intentionally designed, with realistic spatial arrangement and enough visual detail to resemble a professional indie game's environment.

## Main application layout

Design a modern shell containing:

- A compact left navigation sidebar.
- The interactive office as the dominant central interface.
- An optional collapsible employee and activity sidebar.
- A top bar containing workspace information, search, notifications and user profile.
- A contextual interaction panel.
- A bottom or floating chat interface where appropriate.
- Clear keyboard controls and interaction hints.

Keep workplace controls accessible without forcing users to walk across the map. Essential features must also be available through ordinary navigation.

The office must support responsive sizing, zooming, keyboard navigation and an appropriate small-screen fallback interface.

---

# 8. INTERACTIVE OFFICE MAP

Create one detailed original office map rather than multiple complicated maps.

Design the layout using Tiled Map Editor.

Include the following zones:

## Main Workspace

Individual employee desks, computers and shared workstations.

Functionality:

- View assigned tasks.
- Access personal dashboard.
- Request assistance.
- View coworker availability.
- Interact with nearby colleagues.

## Meeting Rooms

At least two reservable rooms.

Functionality:

- View room availability.
- Reserve rooms.
- Join authorized meetings.
- View reservation details.
- Access room-specific chat.
- Prevent unauthorized access to private meeting functions.

## Collaboration Zone

Includes a whiteboard or project board.

Functionality:

- Open team Kanban boards.
- Create and assign tasks.
- Update task status.
- Track project progress.

## Focus Zone

A quiet area dedicated to uninterrupted work.

Functionality:

- Start focus sessions.
- Select a task to focus on.
- Pause non-urgent notifications.
- Change availability status.
- Participate in synchronized group focus sessions if feasible.

## Café Recreation Zone

This is not simply a decorative game feature.

Functionality:

- Automatically show On Break after entering the café. Hold non-urgent live notifications and restore them when leaving, unless focus is still active.
- Exclude coworkers on a break from assistance matching.
- Open informal room-based chat.
- Use original pixel-art cabinets and a shared game table. Approaching a game and pressing E opens its React interface.
- Provide memory card matching with replay, a plant-and-water pixel garden with restart, and two-player tic-tac-toe without timers or rankings.
- Authenticate café table participants in the existing Socket.IO gateway. Validate workspace scope, café location, moves, turns, occupied squares and replay consent on the server. Broadcast state only to the participants. Release a seat when its employee exits the game, leaves the café or loses their last connection.

Do not claim that this feature can determine whether an employee is genuinely working.

## Reception / Information Area

Functionality:

- Employee onboarding.
- Workspace invitations.
- Announcements.
- Physical access to the Management HQ for workspace employees; management controls within it remain protected by backend roles.
- Office controls and navigation instructions.

## Resource Area

Optional shared resource library if time allows.

Functionality:

- View categorized workplace resources.
- Share links to documentation and useful resources.

## Map implementation requirements

The Tiled map should include layers such as:

- Floor.
- Walls.
- Furniture.
- Collision.
- Decorative overlays.
- Interactive objects.
- Room zones.
- Spawn points.

Use separate collision boundaries for walls and solid furniture.

Implement appropriate depth sorting so avatars appear correctly in front of or behind objects.

Use animated character sprite sheets with walking and idle states.

Implement movement using WASD and arrow keys.

Use the E key, a nearby interaction prompt or clicking an object to access its functionality.

Provide an optional minimap only if it does not delay essential functions.

---

## Management Headquarters

Extend the existing map east of Reception with a Management HQ open to workspace members. Its executive computer opens management controls and the directory, which remain server-role protected. Only Nauman uses the reserved executive workstation in the university demo. The operations board opens Kanban, the announcement board opens the announcement service, and the executive meeting table opens the workspace reservation schedule.

Validate the room boundary and room channels on the server. Only Managers and Administrators may enter. The executive workstation is reserved for Nauman Zafar’s existing demo Administrator identity. Use a distinct original professional avatar and label him Head of Workscape. His simulated counterpart visits departments and reviews completed demo work through the real service. Mark simulated visits in chat, exclude him from ordinary help matching, and suspend his automated avatar while his real demo account is signed in.

Use PostgreSQL transactions and the existing task and notification services for cross-employee assignments. Retain the reviewer and timestamp on completed tasks, and clear the review when the task is reopened. Recommend active employees by stored skill match first and unfinished task count second. Recommendations are optional and a manager selects the final assignee.

Demo account seeding and authentication are scoped to a non-production university environment. Never publish demo passwords or reuse the personalized Head of Workscape account in a public deployment.

# 9. USER ROLES AND PERMISSIONS

Workscape uses Administrator, Manager and Employee roles. Manager operational permissions apply within the current workspace.

## Administrator

Can:

- Manage workplace users.
- Activate or deactivate accounts.
- Assign permitted roles.
- Manage workspace resources.
- Manage rooms and room capacity.
- View and manage reservations.
- Create announcements.
- View collaboration analytics.
- Inspect appropriate activity records.
- Configure demonstration mode for a dedicated demo workspace.

## Manager

Can:

- Enter Management HQ, read the employee directory and view workspace operations analytics.
- Create and assign tasks, set priorities and deadlines, review completed tasks and monitor the workspace Kanban board.
- Use skill and workload recommendations to choose assignees.
- Schedule permitted meetings, manage their own reservations and send participant invitations.
- Publish workspace announcements. Account role or status changes and room configuration remain Administrator permissions.

## Employee

Can:

- Register or accept an invitation.
- Log in.
- Manage personal profile.
- Select skills.
- Navigate the workspace.
- View coworker availability.
- Communicate.
- Request or provide assistance.
- Create personal or unassigned tasks and update the status of assigned work. Assigning work to someone else and submitting formal reviews require a management role.
- Reserve meeting rooms.
- Start focus sessions.
- Receive notifications.
- See automatic availability derived from office activity.

Implement authorization on the backend. Hiding a button on the frontend is not a sufficient security mechanism.

Users must not be able to grant themselves administrative privileges through registration or update requests.

Document a role-permission matrix.

---

# 10. CORE FUNCTIONAL MODULES

## MODULE 1 — Authentication and Employee Management

Implement:

- Registration.
- Login.
- Logout.
- JWT authentication.
- Password hashing with bcrypt.
- Protected routes.
- User profiles.
- Employee directory.
- Search and filtering.
- Skill selection.
- Role assignment by authorized administrators.
- Account status management.

Workflow:

1. User submits registration form.
2. Frontend validates all fields.
3. Request reaches NestJS.
4. DTO pipeline independently validates the payload.
5. Service checks for duplicate username and email.
6. Password is hashed.
7. User record is saved in PostgreSQL.
8. User logs in.
9. Credentials are verified.
10. JWT is issued.
11. User accesses authorized workplace services.

Never expose password hashes in API responses.

Explain the JWT storage strategy and its security implications.

---

## MODULE 2 — Multiplayer Workspace

Implement:

- Animated user avatars.
- Keyboard movement.
- Collision detection.
- Online employee presence.
- Real-time movement synchronization.
- Room transitions.
- Avatar names.
- Availability indicators.
- Connection and disconnection handling.
- Reconnection support.

Workflow:

1. Employee enters the workspace after authentication.
2. Phaser loads the map and character assets.
3. Socket.IO establishes an authenticated connection with NestJS.
4. Server identifies the employee from verified credentials.
5. Employee joins the appropriate workspace socket room.
6. Server sends the current online player list.
7. Player movement generates position updates.
8. Backend validates relevant movement data and broadcasts updates.
9. Other connected clients render the updated character positions.
10. On disconnect, other clients are notified.

Keep frequently changing avatar coordinates in server memory rather than writing every movement frame to PostgreSQL.

Persist meaningful data such as room visits, user preferences or session records only where appropriate.

Throttle movement events and use interpolation where manageable.

The client must not be trusted to impersonate another user by supplying an arbitrary user ID.

Prevent unauthorized private room access and validate map boundaries. Do not describe client-side collision detection alone as a complete security measure.

---

## MODULE 3 — Employee Availability and Presence

The server derives availability without a manual dropdown. Use highest priority first:

- Offline when the employee's last authenticated office connection closes.
- Focusing during a running focus session.
- In Meeting inside an authorized meeting zone.
- On Break inside the café.
- Working while seated at a workstation.
- Away after five minutes of inactivity outside an active context.
- Available otherwise.

Display statuses on avatars, employee cards and the employee directory.

Apply the same rules to simulated coworkers. Actual movement and browser interaction refresh inactivity. A client cannot directly assign a status. Rank Available coworkers ahead of Working coworkers among eligible stored-skill matches. Hold non-urgent live notification updates during focus or breaks while preserving records in PostgreSQL. Include current employee availability in workspace analytics and keep simulated employees separate.

---

## MODULE 4 — Intelligent Help Beacon

This is Workscape's main distinctive feature.

An employee should be able to request assistance with a particular skill or workplace problem.

Example:

An employee is facing an issue related to PostgreSQL. Rather than individually messaging multiple coworkers, the employee creates a help beacon specifying the required skill, description and urgency.

The backend identifies suitable available coworkers.

Implement:

- Skill categories.
- Employee skill profiles.
- Help request creation.
- Skill-based matching.
- Availability filtering.
- Suggested helpers.
- Real-time notifications.
- Help beacon indicators inside the office.
- Acceptance or rejection.
- Request cancellation.
- Assistance chat or collaboration session.
- Resolution tracking.
- Assistance history.

Statuses:

- Pending.
- Accepted.
- In Progress.
- Resolved.
- Cancelled.

Matching should initially use deterministic rule-based logic rather than an expensive AI model.

Possible matching criteria:

- Required skill match.
- Employee online status.
- Employee availability.
- Department or team membership.
- Optional skill proficiency.
- Optional current assistance workload.

A simple weighted formula can be used and explained in the documentation.

Do not invent accuracy percentages or describe the matching algorithm as trained AI.

Workflow:

1. Employee walks to a workstation or opens the help menu.
2. Employee selects required expertise.
3. Employee enters a problem description and priority.
4. Frontend validates the form.
5. NestJS validates the DTO.
6. Backend verifies the user and required skill.
7. Help request is saved in PostgreSQL.
8. Matching service retrieves eligible coworkers.
9. Matching service ranks available candidates.
10. Socket.IO delivers notifications.
11. An eligible employee accepts the request.
12. Backend atomically updates the request to prevent multiple conflicting acceptances.
13. The requester sees the accepted helper.
14. Employees collaborate using room chat or direct messages.
15. Request is marked resolved.
16. Assistance history and relevant analytics are updated.

This module must demonstrate JavaScript arrays, filtering, sorting, functions, dependency injection, TypeORM many-to-many relationships, DTO validation, REST APIs and WebSocket notifications.

---

## MODULE 5 — Live Communication

Implement:

- Workspace chat.
- Room-based chat.
- Direct employee messages.
- Message timestamps.
- Sender information.
- Unread message indicators.
- Message history.
- Appropriate membership checks.

Workflow:

1. Employee enters an authorized room.
2. Client joins the corresponding server-side socket room.
3. Employee enters a message.
4. Frontend checks message length.
5. Backend authenticates the socket and validates the message payload.
6. Backend verifies room membership.
7. Message is stored in PostgreSQL.
8. Socket.IO broadcasts the message to authorized users.
9. React updates connected clients immediately.

Do not broadcast private messages to the entire workplace.

Render user messages as text and prevent unsafe HTML injection.

The collaboration phase adds opt-in WebRTC media after the three-day MVP. Use authenticated Socket.IO signaling for one-to-one invitations and meetings of up to four connected people. Group calls follow authorized meeting-room channels. Media stays in browsers or the configured TURN relay. Preserve meeting and direct chat in PostgreSQL. Provide accept and decline, microphone and camera controls, screen sharing, fullscreen, participants and leave controls. Ask for device permission only when a device is enabled. Simulated coworkers never provide audio or video.

---

## MODULE 6 — Interactive Workstations

Office objects must connect to genuine application modules.

Computer:

- Opens personal task dashboard.
- Displays assigned tasks and deadlines.

Whiteboard:

- Opens shared Kanban board.

Conference table:

- Opens meeting room details and reservations.

Noticeboard:

- Displays announcements and upcoming activities.

Coffee machine:

- Opens break and availability controls.

Bookshelf:

- Opens shared workplace resources if implemented.

Reception desk:

- Opens onboarding and workspace information.

Workflow:

1. Phaser detects an interaction zone.
2. User approaches an object.
3. Contextual interaction prompt appears.
4. User presses E or clicks the object.
5. Phaser emits an interaction event.
6. React receives the event.
7. React opens the relevant interface.
8. User interacts with the frontend module.
9. Actual requests are handled by NestJS.
10. Data is persisted in PostgreSQL when necessary.

Document the communication mechanism between Phaser and React, ensuring proper cleanup of event listeners.

---

## MODULE 7 — Collaborative Task Management

Implement a shared Kanban board.

Open the full-size project board from workplace navigation or the Collaboration Studio. Use dnd-kit to move cards between To Do, In Progress, In Review and Completed, with a status selector for keyboard and touch. Show assignee portraits, priorities, deadlines, descriptions and editable labels. Persist comments with an author, task and timestamp. Commit mutations through NestJS before sending live updates. Populate the isolated demonstration board with sample work.

Statuses:

- To Do.
- In Progress.
- In Review.
- Completed.

Task properties:

- Task ID.
- Title.
- Description.
- Creator.
- Assignee.
- Team or project.
- Status.
- Priority.
- Due date.
- Creation timestamp.
- Update timestamp.

Functionality:

- Create tasks.
- Assign tasks.
- Edit permitted tasks.
- Update task status.
- Delete authorized tasks.
- Search.
- Filter by employee, status and priority.
- View project progress.
- Receive task assignment notifications.

Drag-and-drop task management is desirable. Provide accessible button-based status changes as an alternative.

After successful database updates, broadcast relevant task events so that connected users see the same board.

Do not implement frontend-only fake task changes.

Demonstrate CRUD operations, React state management, reusable components, asynchronous API requests, TypeORM relationships and access control.

---

## MODULE 8 — Meeting Room Reservation

Implement:

- Meeting room directory.
- Capacity.
- Room status.
- Reservation form.
- Start and end date/time.
- Meeting title.
- Organizer.
- Participants.
- Reservation history.
- Cancellation.
- Live reservation updates.
- Private meeting access.
- Room-specific chat.

Status indicators:

- Available.
- Reserved.
- Occupied.

Validation rules:

- Required room.
- Required title.
- Valid date and time.
- Start time must be appropriate.
- End time must be after start time.
- Participant count must not exceed room capacity.
- Selected participants must exist.
- User must have permission to reserve the room.
- Overlapping bookings must be rejected.

Use the standard overlap condition:

Existing start < requested end
AND
Existing end > requested start

Prevent simultaneous requests from creating conflicting reservations through an appropriate database transaction, room-level locking strategy or database exclusion constraint.

Return HTTP 409 Conflict for conflicting reservations.

Document the implementation choice and explain it in beginner-friendly language.

The meeting room's visual status should reflect actual reservation data.

---

## MODULE 9 — Focus Sessions

Implement basic individual focus sessions.

Optional group focus sessions can be included if time permits.

Features:

- Start session.
- Select duration.
- Link session to an assigned task.
- Show countdown.
- Change status to Focus Mode.
- Pause non-urgent notifications.
- End or cancel session.
- Restore appropriate previous status.
- Store completed session history.

Use timestamps rather than relying solely on a browser countdown that resets on refresh.

Do not collect invasive employee-monitoring information.

If group focus sessions are implemented, synchronize sessions using server-controlled timestamps and real-time events.

---

## MODULE 10 — Notifications

Support event-based notifications for:

- New help requests.
- Assistance acceptance.
- Task assignments.
- Task updates.
- Meeting invitations.
- Room reservation changes.
- Announcements.

Implement:

- Notification dropdown or panel.
- Unread count.
- Mark as read.
- Mark all as read.
- Persistent notification records.
- Real-time Socket.IO delivery.

Urgent and non-urgent notifications should behave appropriately during focus mode.

Do not permanently discard important notifications when temporarily paused.

---

## MODULE 11 — Administrative Dashboard

Create a professional admin interface.

Include:

- Employee management.
- Role management.
- Account status management.
- Room management.
- Reservation management.
- Announcements.
- Task statistics.
- Help request statistics.
- Current workspace occupancy.
- Collaboration activity history.

Possible charts:

- Tasks by status.
- Help requests by skill.
- Resolved versus pending help requests.
- Meeting room utilization.
- Online employees by availability.
- Completed focus sessions.

Use real aggregated database or server-presence data, not fabricated statistics.

An optional spatial occupancy heatmap can show current room activity.

The heatmap should represent actual connected users and room occupancy, not pretend to measure productivity or employee performance.

---

## MODULE 12 — Interactive Demonstration and Training Mode

The project must be demonstrable by one student using one laptop. If you use dummy data somewhere, you must add main characters named Hadia, Ali, Fatima, Shahmir, Abdullah, Nauman Zafar (as admin or manager somewhere) hahah.

Create a separate demonstration workspace with seeded virtual employees.

These employees are explicitly simulated agents, not real workers.

Example employees:

Alex — Frontend Developer — React, Next.js, CSS.

Sara — Backend Developer — NestJS, Node.js, REST APIs.

Adam — Database Engineer — PostgreSQL, TypeORM, SQL.

Maya — UI/UX Designer — CSS, Bootstrap, Design.

Zain — Project Manager — Planning, Task Management.

Each demo employee may have:

- Name.
- Avatar.
- Role.
- Skills.
- Availability.
- Desk coordinates.
- Assigned tasks.
- Current behavioral state.
- Scheduled or predefined activities.

Implement lightweight, deterministic behavior using TypeScript and server-side services.

Possible agent states:

- Idle.
- Working.
- Available.
- On Break.
- Walking.
- In Meeting.
- Responding to Help Request.
- Collaborating.

Demo employees should:

- Appear in the office.
- Move between designated positions.
- Change statuses according to simple rules.
- Respond to appropriately matched assistance requests.
- Send predefined, clearly simulated responses.
- Demonstrate task changes through actual application services.
- Participate in selected demonstration workflows.

Use simple waypoint-based movement for the initial version. Grid-based BFS or A* pathfinding can be added only if time permits.

Do not integrate paid AI APIs merely to simulate employee behavior.

Do not let simulated agents respond to genuine workplace help requests or contaminate real employee analytics.

Demo mode should be isolated from live mode, clearly labeled, and resettable.

Prefer a single reliable automated demo scenario over multiple unreliable autonomous behaviors.

Also support actual multiplayer demonstrations through two independent authenticated browser sessions, such as Chrome and Incognito or two separate browser profiles.

The simulated mode must supplement, not replace, genuine real-time multiplayer functionality.

---

# 11. FULL-STACK ACADEMIC REQUIREMENTS

I will provide lab manuals from my Full Stack Web Development course.

Read every provided manual carefully, including learning objectives, code examples, required activities, validation rules, architecture and testing patterns.

Create a detailed requirements traceability matrix connecting each lab concept to a particular Workscape feature and source file.

Do not simply list the concepts. Explain exactly how and where each concept will be implemented.

## Lab 04 — Advanced JavaScript and ES6

Demonstrate:

- Arrays.
- Objects.
- Array indexing.
- push(), pop(), shift(), unshift() where meaningful.
- map().
- filter().
- find().
- reduce().
- sort().
- for loops.
- for...of.
- for...in.
- forEach().
- Functions.
- Arrow functions.
- Classes.
- Object destructuring.
- Ternary operators.
- Conditional logic.

Potential applications:

- Skill matching.
- Employee filtering.
- Task statistics.
- Search.
- Notification processing.
- Workspace data transformation.

Use these naturally rather than inserting unnecessary operations solely to claim lab coverage.

## Lab 05 — ES6, Modules and Asynchronous JavaScript

Demonstrate:

- Spread operator.
- Rest parameters.
- Template literals.
- Default parameters.
- Object property shorthand.
- ES modules.
- Export and import.
- Callbacks.
- Event callbacks.
- Error-first callbacks where appropriate.
- Promises.
- then().
- catch().
- finally().
- async/await.
- try/catch.
- Promise.all().
- fetch API.

Use these in:

- Fetching employee lists.
- Loading dashboards.
- API requests.
- Database queries.
- File operations.
- Event listeners.
- Socket.IO callbacks.
- Independent parallel data requests.

Prefer clean asynchronous code instead of deliberately introducing callback hell. Explain callback hell and how async/await addresses it in the documentation.

## Lab 06 — DOM, Events and Form Validation

Demonstrate:

- DOM selection.
- Event handling.
- Keyboard events.
- Click events.
- Input and change events.
- Submit events.
- preventDefault().
- HTML5 validation.
- Constraint Validation API.
- Regex checking.
- Dynamic error messages.
- Search and filters.
- Dynamic UI updates.

Use React's declarative rendering for React-owned elements instead of manually modifying them through direct DOM methods.

Use native DOM APIs and addEventListener where appropriate, such as Phaser initialization, keyboard controls or an isolated browser utility. Clean up listeners when no longer needed.

If the course requires an explicit vanilla JavaScript example, create a small isolated diagnostic or settings utility rather than interfering with React's rendering.

Do not use unsafe innerHTML for untrusted content.

## Lab 07 — Node.js, Express and REST APIs

Demonstrate:

- Node.js runtime.
- npm.
- package.json.
- Modules.
- CommonJS and ES module concepts.
- path.
- os.
- fs.
- JSON reading and writing.
- Synchronous versus asynchronous file operations.
- HTTP server fundamentals.
- Express middleware.
- Request body.
- Route parameters.
- Query parameters.
- REST principles.
- CRUD.
- JSON responses.
- HTTP status codes.
- Postman testing.

Create a meaningful Node.js utility for seeding demonstration data from JSON or exporting a safe workplace report.

Include a small standalone Node HTTP or Express learning example in a supplementary academic folder if required by the lab traceability checklist.

The main application must remain NestJS-based.

## Lab 08 — NestJS Dependency Injection and DTO Pipeline

This is extremely important.

Demonstrate:

- @Module().
- @Controller().
- @Injectable().
- Services and providers.
- Constructor injection.
- Inversion of Control.
- Dependency Injection.
- Class injection tokens.
- String injection tokens.
- Symbol injection tokens.
- Abstract class injection tokens where appropriate.
- @Inject().
- Custom providers.
- useValue.
- useClass.
- useFactory.
- useExisting.
- imports.
- exports.
- providers.
- Shared modules.
- Global modules when justified.
- DTOs.
- class-validator.
- class-transformer.
- @Transform().
- @Type().
- PartialType().
- PickType().
- OmitType().
- Global ValidationPipe.
- Unit tests.
- End-to-end tests.
- Provider overrides in tests.

Meaningful provider examples:

- Workspace settings through useValue.
- A logger implementation through useClass.
- Demo agent configuration through useFactory.
- A service alias through useExisting.
- A helper matching strategy through a Symbol token.
- A logger contract through an abstract class where appropriate.

Do not overengineer the architecture just to include these examples.

Use thin controllers and meaningful business services.

## Lab 09 — Security, Middleware, Guards and Pipes

Demonstrate:

- Input validation.
- Input normalization.
- Secure password hashing.
- JWT authentication.
- AuthGuard.
- RolesGuard.
- Custom Roles decorator.
- Authentication versus authorization.
- Class-based middleware.
- Functional middleware.
- Request logging.
- Request IDs where useful.
- Built-in pipes.
- Custom pipes.
- ParseIntPipe.
- ParseUUIDPipe if UUIDs are selected.
- DefaultValuePipe.
- ParseBoolPipe or equivalent relevant pipe.
- Helmet.
- Restricted CORS.
- Environment variables.
- Prevention of mass assignment.
- Resource ownership checks.
- Prevention of unsafe data exposure.
- SQL injection prevention through parameterized ORM operations.
- XSS prevention through safe rendering.

Explain the complete NestJS request lifecycle:

Middleware → Guards → Interceptors before the handler → Pipes → Controller → Service → Repository → Database → Response processing.

Clarify how exception filters handle thrown errors.

Distinguish HTTP requests from WebSocket event handling. Do not assume an HTTP guard or HTTP global pipe automatically protects every socket event.

Configure WebSocket authentication, validation and authorization explicitly.

## Lab 10 — PostgreSQL and TypeORM

Demonstrate:

- Relational databases.
- Tables.
- Rows.
- Columns.
- Primary keys.
- Foreign keys.
- UNIQUE constraints.
- NOT NULL constraints.
- CHECK constraints.
- Indexes.
- SQL INSERT.
- SELECT.
- UPDATE.
- DELETE.
- JOIN.
- Entity definitions.
- @Entity().
- @PrimaryGeneratedColumn().
- @Column().
- Repository injection.
- TypeOrmModule.forRoot or forRootAsync.
- TypeOrmModule.forFeature.
- @InjectRepository().
- One-to-one.
- One-to-many.
- Many-to-one.
- Many-to-many.
- @JoinColumn().
- @JoinTable().
- CRUD repository methods.
- Database transactions.
- Environment-based database configuration.
- Database inspection through pgAdmin.

Do not permanently store application records only in arrays.

Use migrations for a reproducible schema. If synchronize is used during local prototyping, clearly explain why it should be disabled for production use.

## Lab 11 — React

Demonstrate:

- JSX and TSX.
- Functional components.
- Props.
- Default props through default arguments.
- Children prop.
- Callback props.
- Component composition.
- Component trees.
- List rendering.
- Unique keys.
- Conditional rendering.
- Read-only props.
- Global CSS.
- CSS Modules.
- Appropriate inline CSS.
- Browser Developer Tools.
- Production build.

## Additional React and Next.js Concepts

Include the later course content from any additional manuals I provide.

Demonstrate:

- useState.
- useEffect.
- useRef.
- Custom hooks.
- React Context where justified.
- Controlled components.
- Lifting state up.
- Reusable forms.
- Component re-rendering.
- Effect cleanup.
- Loading and error states.
- Client-side navigation.
- Next.js App Router.
- Layouts.
- Dynamic routing.
- Client and server components.
- Browser-only component loading.
- Environment variables.
- Frontend-backend integration.

Explain why Next.js is being used instead of a Vite-based standalone React app and how the same React concepts remain applicable.

---

# 12. FORM VALIDATION — EXTREMELY IMPORTANT

My instructor places great emphasis on form validation, even small details such as regex expressions, DTO transformations and ValidationPipe configuration.

Do not use a simplified registration form that merely checks whether fields are empty.

Implement validation at multiple levels:

## Level 1 — HTML5 Validation

Use appropriate:

- required.
- type.
- minLength.
- maxLength.
- pattern.
- min.
- max.
- Relevant input types.
- Accessible labels.
- Appropriate autocomplete attributes.

Use checkValidity(), reportValidity() and setCustomValidity() where appropriate.

## Level 2 — React and JavaScript Validation

Use:

- Controlled inputs.
- Regex matching.
- Trimming appropriate text fields.
- Cross-field validation.
- Dynamic error messages.
- Touched field state.
- Validation on blur or change where useful.
- Loading state.
- Duplicate submission prevention.
- Proper submission event handling.

Display clear field-level errors.

Do not use alert() as the primary error reporting mechanism.

Do not silently trim or modify passwords.

## Level 3 — NestJS DTO Validation

Use class-validator decorators such as:

- @IsString()
- @IsEmail()
- @IsNotEmpty()
- @IsOptional()
- @MinLength()
- @MaxLength()
- @Length()
- @Matches()
- @IsEnum()
- @IsInt()
- @IsNumber()
- @IsPositive()
- @Min()
- @Max()
- @IsDateString()
- @IsArray()
- @ArrayNotEmpty()
- @IsBoolean()
- @ValidateNested() where needed

Use class-transformer decorators such as:

- @Transform()
- @Type()

Create specific DTO classes for:

- Registration.
- Login.
- Profile updates.
- Creating tasks.
- Updating tasks.
- Creating help requests.
- Accepting assistance.
- Creating reservations.
- Updating reservations.
- Sending messages.
- Focus session configuration.
- Employee filtering.
- Pagination and search queries.
- WebSocket event payloads.

Use mapped types for DTO reuse where appropriate.

Use OmitType or explicit DTO definitions to ensure sensitive fields cannot be updated by unauthorized users.

## Global ValidationPipe

Configure the NestJS ValidationPipe with:

- whitelist: true.
- forbidNonWhitelisted: true.
- transform: true.

Prefer explicit transformations instead of uncontrolled implicit type conversion.

Explain the complete DTO pipeline:

1. Request body arrives as plain JSON.
2. class-transformer converts it into the expected DTO instance.
3. Appropriate transformations are applied.
4. class-validator checks validation rules.
5. Invalid requests return HTTP 400.
6. Unknown properties are rejected.
7. Validated data reaches the controller.
8. Service applies business rules.
9. Repository saves the valid data.
10. API returns the appropriate response.

A TypeScript interface alone cannot validate untrusted runtime requests.

## Level 4 — Business Logic Validation

Implement:

- Duplicate email prevention.
- Duplicate username prevention.
- Existing user and skill checks.
- Employee availability checks.
- Task ownership.
- Valid task status transitions.
- Help request status transitions.
- Authorized request acceptance.
- Meeting room conflict detection.
- Room capacity checks.
- Appropriate date and time ranges.
- Private room access rules.

## Level 5 — Database Validation

Implement appropriate:

- UNIQUE.
- NOT NULL.
- Foreign keys.
- CHECK constraints.
- Transactions.
- Database indexes.

Catch and handle relevant database constraint violations appropriately.

The database must provide the final integrity guarantees for important persistent records.

## Suggested regex examples

Username:

^[A-Za-z][A-Za-z0-9_]{2,19}$

Use this to enforce a username starting with a letter, containing letters, digits and underscores, with a total length of 3–20 characters.

Password:

^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])\S{8,64}$

This is an academic password-complexity example. Explain the policy, apply bcrypt's input-length limitations safely, and do not silently truncate passwords.

For display names, use a sensible length limit and a Unicode-aware strategy supporting legitimate names instead of restricting every name to English letters only.

For email, combine an appropriate HTML5 email input with @IsEmail() on the backend.

Provide a complete validation matrix listing each form field, expected type, format, length, regex, frontend checks, DTO decorators, business rules, database constraints and corresponding error messages.

## Mandatory negative testing

Demonstrate that:

- Invalid registration is rejected.
- Invalid email is rejected.
- Invalid username is rejected.
- Invalid passwords are rejected.
- Unexpected role: admin in registration is rejected.
- Extra unknown JSON fields are rejected.
- Invalid numeric parameters are rejected.
- Missing authentication returns 401.
- Insufficient permissions return 403.
- Missing resources return 404.
- Duplicate accounts return 409.
- Conflicting bookings return 409.
- Invalid help request transitions are rejected.

Show these tests using both the actual frontend and Postman.

---

# 13. DATABASE DESIGN

Design a normalized relational database and provide a complete ERD.

Potential entities:

1. User
2. Profile
3. Workspace
4. WorkspaceMembership
5. Skill
6. UserSkill
7. Room
8. Task
9. Project or Team
10. HelpRequest
11. Conversation
12. ConversationMember
13. Message
14. Booking
15. BookingParticipant
16. Notification
17. FocusSession
18. Announcement

Treat team/project separation and additional audit tables as scope decisions. Keep the minimum viable schema manageable.

For every entity, document:

- Entity name.
- Table name.
- Purpose.
- Fields.
- Column types.
- Primary keys.
- Foreign keys.
- Default values.
- Nullability.
- Unique constraints.
- Indexes.
- Relationships.
- Sample records.
- Deletion behavior.

Required relationship examples:

One-to-one:

- User and Profile.

One-to-many / many-to-one:

- Workspace and Rooms.
- User and authored Messages.
- User and Notifications.
- Room and Bookings.
- User and FocusSessions.
- Project and Tasks.

Many-to-many:

- Users and Skills.
- Bookings and Participants.
- Users and Workspaces through workspace memberships.

Use explicit join entities when relationship metadata is necessary.

Provide:

- Visual ERD using Mermaid.
- TypeORM entity definitions or representative code.
- SQL schema explanation.
- CRUD examples.
- JOIN queries.
- Seed data.
- Migration strategy.
- Database integrity rules.

Explain why every relationship type is used.

Ensure workspace data is appropriately scoped so one workspace cannot access another workspace's private information.

---

# 14. REST API DESIGN

Design consistent REST endpoints with an /api prefix.

Required endpoint groups:

## Authentication

POST /api/auth/register

POST /api/auth/login

GET /api/auth/me

## Users

GET /api/users

GET /api/users/:id

PATCH /api/users/me

PATCH /api/users/:id/role

PATCH /api/users/:id/status

## Skills

GET /api/skills

PUT /api/users/me/skills

## Workspaces and Rooms

GET /api/workspaces/:id

GET /api/rooms

GET /api/rooms/:id

POST /api/rooms

PATCH /api/rooms/:id

## Tasks

GET /api/tasks

GET /api/tasks/:id

POST /api/tasks

PATCH /api/tasks/:id

DELETE /api/tasks/:id

## Help Requests

GET /api/help-requests

POST /api/help-requests

GET /api/help-requests/:id

POST /api/help-requests/:id/accept

POST /api/help-requests/:id/start

POST /api/help-requests/:id/resolve

POST /api/help-requests/:id/cancel

## Messages

GET /api/conversations

GET /api/conversations/:id/messages

POST /api/conversations/:id/messages

## Bookings

GET /api/bookings

POST /api/bookings

GET /api/bookings/:id

PATCH /api/bookings/:id

DELETE /api/bookings/:id

## Focus Sessions

POST /api/focus-sessions

PATCH /api/focus-sessions/:id/end

GET /api/focus-sessions/me

## Notifications

GET /api/notifications

PATCH /api/notifications/:id/read

PATCH /api/notifications/read-all

Register static routes appropriately so dynamic parameters do not incorrectly capture them.

## Administration

GET /api/admin/stats

GET /api/admin/users

GET /api/admin/rooms

These endpoints are a proposed API contract. Refine naming, workspace scoping and authorization where necessary.

For every endpoint, document:

- HTTP method.
- URL.
- Purpose.
- Required authentication.
- Allowed roles.
- Request parameters.
- Query parameters.
- Request body.
- DTO.
- Response example.
- Success status code.
- Possible error status codes.

Implement consistent handling of:

200 OK

201 Created

204 No Content

400 Bad Request

401 Unauthorized

403 Forbidden

404 Not Found

409 Conflict

500 Internal Server Error

Do not expose stack traces or secrets in production error responses.

---

# 15. SOCKET.IO ARCHITECTURE

Create a documented real-time event contract.

Possible client-to-server events:

- workspace:join
- player:move
- room:join
- room:leave
- presence:activity
- arcade:table
- arcade:move
- chat:send

Possible server-to-client events:

- workspace:state
- player:joined
- player:moved
- player:left
- presence:updated
- arcade:state
- room:updated
- chat:message
- help:created
- help:accepted
- help:resolved
- task:created
- task:updated
- task:deleted
- booking:updated
- notification:new
- demo:agent-updated

For each event, document:

- Event name.
- Direction.
- Payload structure.
- Validation DTO.
- Authentication requirement.
- Authorization requirement.
- Broadcasting scope.
- Error acknowledgement behavior.

Prefer REST APIs for important CRUD operations, followed by socket broadcasts after successful database commits.

Use socket events for high-frequency movement, presence and selected live interactions.

Messages may be sent through a validated socket handler or REST endpoint, but both paths must reuse the same business service and avoid duplicate writes.

Explain:

- HTTP versus WebSockets.
- Persistent connections.
- Socket.IO rooms.
- Event-driven communication.
- Broadcasting.
- Connection lifecycle.
- Reconnection.
- Client and server synchronization.
- Event throttling.
- Why movement updates are not persisted every frame.

Use one NestJS server for the local MVP. Do not introduce Redis or distributed socket infrastructure unless clearly identified as future scalability work.

---

# 16. APPLICATION ARCHITECTURE

Use two main applications within one repository:

workscape/
  frontend/
  backend/
  docs/
  assets/
  postman/
  README.md

## Frontend structure

Organize approximately as follows:

frontend/
  src/
    app/
      login/
      register/
      workspace/
      tasks/
      meetings/
      people/
      profile/
      admin/
      layout.tsx
      page.tsx
    components/
      ui/
      forms/
      layout/
      workspace/
      tasks/
      chat/
      notifications/
    features/
      auth/
      help/
      bookings/
      focus/
      demo/
    hooks/
    contexts/
    lib/
      api.ts
      socket.ts
    game/
      scenes/
      systems/
      types/
    utils/
      validation.ts
    styles/
    types/
  public/
    maps/
    tilesets/
    sprites/
    audio/

Use Phaser only in a browser-side client component.

Handle browser-only imports correctly to prevent server-side rendering errors.

Destroy Phaser instances and remove event listeners when the component unmounts.

## Backend structure

backend/
  src/
    auth/
    users/
    profiles/
    workspaces/
    skills/
    rooms/
    tasks/
    help-requests/
    chat/
    bookings/
    notifications/
    focus/
    announcements/
    admin/
    realtime/
    demo/
    common/
      decorators/
      guards/
      middleware/
      pipes/
      filters/
      providers/
      utils/
    config/
    database/
      migrations/
      seeds/
    app.module.ts
    main.ts
  test/

Each relevant module should contain its:

- Module.
- Controller.
- Service.
- Entity.
- DTOs.
- Tests.

Avoid circular dependencies between modules. Explain module imports and exported providers.

---

# 17. COMPLETE SYSTEM DATA FLOW

Provide architecture diagrams and explanations for both REST and real-time requests.

## Standard REST request

React Form

→ Browser Validation

→ HTTP Request

→ NestJS Middleware

→ Authentication and Authorization Guards

→ Validation and Transformation Pipes

→ Controller

→ Service

→ TypeORM Repository

→ PostgreSQL

→ Response DTO or Safe JSON Response

→ React State Update

→ Optional Socket.IO Broadcast

Ensure the socket broadcast occurs after a successful state change, not before database persistence.

## Real-time avatar movement

Keyboard Input

→ Phaser Scene

→ Local Character Movement

→ Socket.IO Client

→ Authenticated NestJS Gateway

→ Position Validation and Server Presence State

→ Workspace Broadcast

→ Other Phaser Clients

Explain the separate responsibilities of Node.js, Express.js, NestJS, React, Next.js, Phaser and PostgreSQL.

---

# 18. SECURITY REQUIREMENTS

Implement realistic security appropriate to the university project.

Include:

- Password hashing.
- JWT expiry.
- Secure secret management.
- Restricted CORS.
- Helmet.
- Role-based access.
- Ownership checks.
- Workspace membership checks.
- Validated socket payloads.
- Authorization for room membership.
- Generic invalid login errors.
- Safe API responses.
- Appropriate rate limiting for login and abuse-prone actions if feasible.
- Message length restrictions.
- Protection against mass assignment.
- Parameterized database access.
- Appropriate server-side validation.
- No secrets in Git.

Provide .env.example files.

Use distinct frontend and backend ports, for example:

Frontend: localhost:3000

Backend: localhost:3001

PostgreSQL: localhost:5432

Use NEXT_PUBLIC environment variables only for non-secret client configuration.

Document any security limitations of the local demonstration version rather than claiming the application is production-secure without verification.

---

# 19. REUSABLE FRONTEND COMPONENTS

Design a complete component inventory.

Examples:

- AppSidebar
- Topbar
- WorkspaceCanvas
- InteractionPrompt
- Avatar
- EmployeeCard
- StatusBadge
- FormField
- PasswordInput
- ErrorMessage
- Modal
- ConfirmDialog
- SearchBar
- FilterDropdown
- EmptyState
- LoadingSpinner
- NotificationPanel
- ChatPanel
- MessageBubble
- HelpBeaconForm
- HelpRequestCard
- SkillBadge
- TaskCard
- KanbanColumn
- KanbanBoard
- BookingForm
- RoomCard
- FocusTimer
- StatCard
- DataTable

Document:

- Component responsibility.
- Props.
- State ownership.
- Callback handlers.
- Reusability.
- Styling approach.

Avoid huge monolithic components containing all application logic.

Use custom hooks for shared behavior, such as useAuth, useSocket, useNotifications or useApi.

---

# 20. FRONTEND PAGES AND UI SPECIFICATIONS

Provide detailed descriptions and wireframes for:

1. Landing or welcome page.
2. Registration page.
3. Login page.
4. Workspace onboarding.
5. Main interactive office.
6. Employee directory.
7. Personal task dashboard.
8. Collaborative task board.
9. Help beacon panel.
10. Help request history.
11. Meeting room calendar or reservation list.
12. Focus session panel.
13. Notifications.
14. User profile and skills.
15. Admin dashboard.
16. Demo mode interface.

For every page, describe:

- Layout.
- Visual hierarchy.
- User actions.
- Components.
- Data source.
- API integration.
- Loading states.
- Empty states.
- Error states.
- Mobile fallback.
- Required permissions.

Create visual wireframes, Mermaid flow diagrams or clearly labeled interface mockups where useful.

The main workspace screen should be the visual centerpiece of the application.

---

# 21. TESTING STRATEGY

Prepare:

## Frontend tests

- Registration field validation.
- Login errors.
- Controlled form behavior.
- Search and filtering.
- Loading and error states.
- Task updates.
- Employee status changes.
- Keyboard movement.
- Interaction zone detection.
- Responsive layout.

## Backend unit tests

- Authentication service.
- DTO validation.
- Custom pipes.
- Help matching service.
- Booking conflict logic.
- Task permission logic.
- Provider injection and overrides.

## Integration and end-to-end tests

- Register and login.
- Protected endpoint access.
- Database persistence.
- Unauthorized access.
- Admin-only operations.
- Complete help request lifecycle.
- Meeting room overlap rejection.
- Task creation and update.
- Notification generation.
- Private conversation access.

## Multiplayer tests

- Two authenticated browser sessions.
- Movement synchronization.
- Player disconnection.
- Chat synchronization.
- Live task updates.
- Help beacon notification.
- Simultaneous assistance acceptance.
- Unauthorized room join attempts.
- Reconnection.

## Postman collection

Generate an importable Postman collection covering important endpoints.

Include:

- baseUrl variable.
- Authentication token variable.
- Requests grouped by module.
- Valid requests.
- Invalid requests.
- Automatic response assertions.
- Status code tests.
- JSON response checks.
- Security test cases.

Provide a Collection Runner sequence.

Create a testing checklist that distinguishes planned tests from actually executed tests.

Never fabricate test results, performance measurements or successful build claims.

---

# 22. THREE-DAY IMPLEMENTATION ROADMAP

The project must be ambitious but achievable as a focused MVP.

Assume approximately 8–10 productive working hours each day, with AI assistance.

## Day 1 — Foundation and Core Workspace

Tasks:

- Initialize Git repository.
- Set up Next.js frontend.
- Set up NestJS backend.
- Configure PostgreSQL and TypeORM.
- Create essential entities.
- Implement registration and login.
- Implement DTOs and security.
- Create seed users.
- Download and verify licensed assets.
- Construct a single original Tiled map.
- Integrate Phaser.
- Implement movement and collisions.
- Create the main application shell.

Acceptance criteria:

- Both applications run.
- Database connects.
- Users can register and log in.
- Invalid inputs are rejected.
- Authenticated user can navigate the office.

## Day 2 — Real Functionality

Tasks:

- Authenticate Socket.IO connections.
- Implement multiplayer movement.
- Implement presence and disconnect handling.
- Implement room chat.
- Implement skill profiles.
- Implement help beacon and matching.
- Connect interactive office objects.
- Implement task CRUD.
- Implement basic meeting reservations.
- Implement real-time notifications for essential workflows.

Acceptance criteria:

- Two browser sessions see each other.
- Users exchange actual messages.
- Assistance requests are saved and matched.
- Shared task changes persist.
- Reservation conflicts are rejected.

## Day 3 — Administration, Demo and Final Testing

Tasks:

- Build a focused admin dashboard.
- Implement basic focus sessions if time permits.
- Add one reliable autonomous demo workflow.
- Improve visuals.
- Verify security.
- Test APIs through Postman.
- Inspect PostgreSQL records in pgAdmin.
- Fix important bugs.
- Run production builds.
- Prepare technical documentation.
- Rehearse demonstration.
- Prepare viva questions and answers.

## Scope-control rules

Core MVP must prioritize:

1. Secure authentication and role-based access.
2. Complete validation.
3. PostgreSQL and TypeORM.
4. Original pixel-art office.
5. Actual multiplayer synchronization.
6. Employee availability.
7. Skill-based help beacon.
8. Live chat.
9. Functional shared task board.
10. Basic meeting room reservations.

If time allows:

- Basic admin analytics.
- Focus timer.
- Automated demonstration employees.
- Real-time notifications beyond essential events.
- More detailed visual polish.

Stretch goals:

- Advanced pathfinding.
- Workspace heatmap.
- Group focus sessions.
- Resource library.
- Advanced avatar customization.
- Advanced analytics.

Defer:

- Voice/video calling.
- Custom office map editor.
- Multiple complex maps.
- Mobile-native application.
- Advanced AI integrations.
- Enterprise deployment infrastructure.

Do not allow stretch goals to delay a working demonstration.

Allocate development time according to importance, reserving several hours for testing and integration issues.

---

# 23. FINAL PROJECT DEMONSTRATION

Prepare a detailed demonstration script lasting approximately 7–10 minutes.

The presentation should tell one continuous workplace collaboration story.

Suggested sequence:

1. Introduce the remote collaboration problem.
2. Open registration and demonstrate invalid input.
3. Show successful login.
4. Enter the beautiful interactive workspace.
5. Open a second browser session using another employee account.
6. Demonstrate actual synchronized avatar movement.
7. Show live employee presence.
8. Walk to a workstation.
9. Submit a PostgreSQL help request.
10. Show matching with an available skilled coworker.
11. Accept the request from the second browser session.
12. Exchange messages in real time.
13. Complete the assistance request.
14. Open the interactive whiteboard.
15. Update a shared task.
16. Show synchronization.
17. Reserve a meeting room.
18. Attempt a conflicting reservation.
19. Show the correct validation error.
20. Open the admin dashboard.
21. Demonstrate secure restricted access.
22. Open Postman and bypass frontend validation to prove backend validation works.
23. Open pgAdmin and show actual persisted records and database relationships.

Prepare an optional automated demonstration in the separate demo workspace.

In demo mode, an eligible simulated employee should accept a predefined help scenario and respond through the actual service and event flow.

Clearly identify which demonstrations involve real human-controlled sessions and which involve simulated employees.

Prepare a fallback demonstration checklist in case internet access is unavailable. The core project should run locally without requiring paid external APIs.

---

# 24. VIVA PREPARATION

Generate a comprehensive viva guide using easy English explanations and optional Urdu-English mixed explanations.

For each major module, include:

- What it does.
- Why it exists.
- How it works.
- Files involved.
- Important functions.
- Data flow.
- Technologies used.
- Example input and output.
- Common errors.
- Possible examiner questions.
- Short, confident answers.

Include at least the following topics:

- What problem does Workscape solve?
- Why is Workscape not simply a game?
- What makes Workscape distinctive?
- What is the difference between Node.js and JavaScript?
- What is the difference between Node.js and Express.js?
- What is the difference between Express.js and NestJS?
- Why did we choose NestJS?
- What are modules?
- What are controllers?
- What are services?
- What are providers?
- What is dependency injection?
- What is inversion of control?
- What are injection tokens?
- What are useClass, useValue, useFactory and useExisting?
- What is a DTO?
- Why are TypeScript interfaces insufficient for runtime validation?
- How does class-validator work?
- How does class-transformer work?
- What is ValidationPipe?
- What is whitelisting?
- What is forbidNonWhitelisted?
- What is regex?
- Explain each regex used.
- What is middleware?
- What are guards?
- What are pipes?
- What is a custom pipe?
- What is the NestJS request lifecycle?
- What is authentication?
- What is authorization?
- What is JWT?
- Why bcrypt?
- What is the difference between 401 and 403?
- What is CORS?
- What is Helmet?
- What is REST?
- What are HTTP methods?
- What is CRUD?
- What are HTTP status codes?
- What is PostgreSQL?
- What is an ORM?
- Why TypeORM?
- What is an entity?
- What is a repository?
- What is repository injection?
- Explain all relationship types.
- What are primary and foreign keys?
- What are database constraints?
- What are transactions?
- How are duplicate reservations prevented?
- What is React?
- What is JSX?
- What are components?
- What are props?
- What are callback props?
- What are hooks?
- What is useState?
- What is useEffect?
- What is useRef?
- What are controlled forms?
- What causes a React component to re-render?
- What is the Virtual DOM?
- Why Next.js?
- What are client and server components?
- What is client-side navigation?
- What is Phaser?
- What is a sprite sheet?
- What is a tileset?
- What is a tilemap?
- What is collision detection?
- How does Phaser communicate with React?
- What is a WebSocket?
- How is Socket.IO different from ordinary HTTP?
- How is multiplayer movement synchronized?
- What happens when a user disconnects?
- Why are avatar coordinates stored in memory?
- What is the help matching algorithm?
- Are the virtual employees actually AI?
- How does demo mode work?
- What are the current project limitations?
- How could the application scale in future?

Make the explanations technically accurate but simple enough for a student to understand.

I must be able to explain and modify the code independently during the viva.

---

# 25. DOCUMENTATION DELIVERABLES

Generate a complete, professional documentation package containing:

## 1. Main Technical Documentation

Include:

- Executive summary.
- Introduction.
- Problem statement.
- Proposed solution.
- Project objectives.
- Scope.
- Target users.
- Functional requirements.
- Non-functional requirements.
- Technology stack.
- System architecture.
- Detailed modules.
- User workflows.
- Database design.
- API specifications.
- WebSocket event contracts.
- Authentication and authorization.
- Validation strategy.
- Testing strategy.
- Development roadmap.
- Demo strategy.
- Limitations.
- Future enhancements.
- Conclusion.

## 2. UI/UX Design Specification

Include:

- Visual identity.
- Color palette.
- Typography.
- Page layouts.
- Component designs.
- Pixel-art art direction.
- Original office floor plan.
- Navigation design.
- Interaction behavior.
- Responsive behavior.
- Accessibility.
- Animation guidelines.
- Licensed asset inventory.

## 3. Database Documentation

Include:

- ERD.
- Schema.
- Relationships.
- Constraints.
- TypeORM architecture.
- Example queries.
- Seed data strategy.

## 4. API Documentation

Include:

- Endpoint tables.
- Request and response examples.
- DTO rules.
- Error messages.
- Authentication.
- Authorization.
- Real-time event specifications.

## 5. Academic Traceability Matrix

Include:

- Lab number.
- Lab concept.
- Feature in Workscape.
- Relevant source file.
- Implementation details.
- Expected demonstration.
- Viva question.
- Implementation status.

Explicitly identify concepts that do not naturally belong in the main architecture and place them in appropriate supplementary examples.

## 6. Implementation Guide

Include:

- Software installation.
- Windows-compatible commands.
- Dependency installation.
- Project initialization.
- Folder structure.
- Environment variables.
- Database creation.
- Migration execution.
- Seed execution.
- Frontend execution.
- Backend execution.
- Build commands.
- Troubleshooting.
- Recommended implementation order.

## 7. Testing Documentation

Include:

- Test cases.
- Expected responses.
- Negative validation tests.
- Security tests.
- Multiplayer tests.
- Postman instructions.
- Test result recording template.

## 8. Viva Guide

Include:

- Beginner-friendly concepts.
- Important code snippets.
- Code explanations.
- Frequently asked questions.
- Short answers.
- Module-wise technical understanding.
- Final revision sheet.

## 9. README.md

Prepare a professional GitHub README with:

- Project overview.
- Features.
- Technology stack.
- Architecture.
- Installation.
- Configuration.
- Run commands.
- Demo accounts or safe demo seeding instructions.
- Testing.
- Asset credits.
- Project status.
- Screenshots section with placeholders until actual screenshots exist.

## 10. AI-Assisted Development Instructions

Prepare a module-by-module implementation prompting plan that I can subsequently use with Claude.

Each implementation phase should include:

- Exact objective.
- Required files.
- Dependencies.
- Implementation requirements.
- Validation rules.
- Expected functionality.
- Acceptance criteria.
- Run commands.
- Manual testing instructions.
- Viva explanations.

---

# 26. DEVELOPMENT RULES

Follow these rules throughout documentation and subsequent implementation:

1. Full-stack development is the main academic priority.
2. The visual environment is the signature interaction layer.
3. Do not create fake frontend functionality.
4. Do not fabricate backend responses.
5. Persist appropriate records in PostgreSQL.
6. Use real API integration.
7. Use real multiplayer synchronization.
8. Implement proper DTOs and validation.
9. Never trust client-supplied identity or authorization.
10. Use secure role-based access.
11. Keep controllers thin.
12. Use dependency injection.
13. Use reusable React components.
14. Keep code beginner-friendly and readable.
15. Provide meaningful comments.
16. Explain complicated code decisions.
17. Use licensed assets.
18. Create an original office design.
19. Distinguish live and simulated employees.
20. Do not implement unnecessary technologies.
21. Avoid excessive architecture complexity.
22. Prioritize working features over quantity.
23. Test every module before integrating the next.
24. Do not claim a feature is implemented before it is actually implemented and tested.
25. Maintain an honest list of project limitations.
26. Make all important technical decisions explainable in a viva.

---

# 27. WHAT I WANT YOU TO DO NOW

First, study all provided course lab manuals and extract the detailed academic requirements, coding patterns and assessment expectations.

Then produce the complete Workscape documentation package based on everything above.

Do not immediately start generating the entire application's code.

Start by finalizing:

1. Requirements traceability.
2. Realistic MVP scope.
3. Complete system architecture.
4. Database ERD.
5. Module architecture.
6. REST API contract.
7. Socket.IO event contract.
8. Security and validation design.
9. UI/UX and pixel-art direction.
10. Development roadmap.
11. Testing strategy.
12. Viva preparation plan.

Where requirements conflict with the three-day deadline, identify the conflict and propose a simpler implementation that retains academic depth.

Make the documentation detailed enough that another developer could implement Workscape from it without needing to guess how the core features work.

Include architecture diagrams, sequence diagrams, flowcharts, ERDs, tables, validation matrices, folder structures and meaningful code examples.

Do not produce generic project documentation filled with buzzwords. Every section should be specific to Workscape and its actual intended implementation.


## 28. SECURE WORKSPACE INVITATIONS AND DEPLOYMENT PREPARATION

Workscape exposes shareable employee invitations only to an authenticated Manager or Administrator in a non-demo workspace. An invitation contains a cryptographically random 256-bit token; PostgreSQL stores its SHA-256 digest, workspace, creator, expiry, bounded use count and revocation timestamp. A database check limits use counts and maximum uses. Invitations have a 1–168 hour lifetime and allow 1–50 registrations.

`POST /api/invitations` creates the link. `GET /api/invitations` returns metadata without the digest or plaintext token. `DELETE /api/invitations/:id` revokes it. Rate-limited `POST /api/invitations/preview` accepts the token in a validated request body and returns only the workspace name, Employee role, expiry and remaining uses. The register page reads a `?invite=` link once, posts its token to the preview endpoint, then removes the token from browser history. It submits the token in the registration DTO. The backend hashes it, takes a PostgreSQL row lock, checks expiry/revocation/use limits, creates an Employee-only membership and increments use count in the same transaction. Concurrent signup cannot overuse the link, and links cannot assign elevated roles or invite to the university demo workspace.

The developer environment is not a production deployment. Public deployment still requires HTTPS, secure cookies, managed PostgreSQL, restricted exact origins, secrets outside the repository, secure websocket configuration, backups and recovery, monitored migrations, and short-lived TURN credentials. No public administrator credentials may be committed or seeded.
