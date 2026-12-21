require("reflect-metadata");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { test } = require("node:test");
const { setTimeout: delay } = require("node:timers/promises");
const { NestFactory } = require("@nestjs/core");
const { DataSource } = require("typeorm");
const { io } = require("socket.io-client");
const { AppModule } = require("../dist/app.module");
const { configureHttp } = require("../dist/http");
const { PresenceService } = require("../dist/workspace/presence.service");
const { OfficePolicies } = require("../dist/workspace/office-policies");
const { BookingService } = require("../dist/management/booking.service");
const { TaskService } = require("../dist/management/task.service");

test(
  "management validates input, serializes reservations, protects private access and preserves focus notifications",
  { timeout: 26000 },
  async () => {
    assert.match(
      process.env.DB_NAME ?? "",
      /_test$/,
      "Use an isolated, migrated and seeded test database.",
    );
    process.env.DISABLE_DEMO_AUTOMATION = "true";
    const app = await NestFactory.create(AppModule, {
      logger: false,
      abortOnError: false,
    });
    const origin = process.env.FRONTEND_ORIGIN ?? "http://localhost:3000";
    configureHttp(app, origin);
    await app.listen(0, "127.0.0.1");
    const url = await app.getUrl();
    const db = app.get(DataSource);
    const sockets = [];
    const tasks = [];
    const bookings = [];
    let announcement, focusId;
    const prefix = "Management verification " + Date.now();
    const request = (cookie, method, path, body) =>
      fetch(url + "/api" + path, {
        method,
        headers: {
          ...(cookie ? { Cookie: cookie } : {}),
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    async function json(response, status) {
      assert.equal(response.status, status, await response.clone().text());
      return status === 204 ? null : response.json();
    }
    async function connect(identifier) {
      const login = await request(null, "POST", "/auth/login", {
        identifier,
        password: process.env.SEED_DEMO_PASSWORD,
        workspace: "demo",
      });
      assert.equal(login.status, 200);
      const cookie = login.headers.get("set-cookie").split(";")[0];
      const me = await json(await request(cookie, "GET", "/auth/me"), 200);
      const socket = io(url + "/workspace", {
        path: "/api/socket.io",
        transports: ["websocket"],
        autoConnect: false,
        extraHeaders: { Origin: origin, Cookie: cookie },
      });
      sockets.push(socket);
      const connected = once(socket, "connect");
      socket.connect();
      await connected;
      assert.equal(
        (
          await socket
            .timeout(2000)
            .emitWithAck("workspace:join", { workspaceId: me.workspace.id })
        ).ok,
        true,
      );
      return {
        me,
        socket,
        call: (method, path, body) => request(cookie, method, path, body),
      };
    }
    try {
      const hadia = await connect("demo_hadia");
      const ali = await connect("demo_ali");
      const admin = await connect("demo_nauman_zafar");
      const abdullah = await connect("demo_abdullah");
      assert.equal(admin.me.role, "administrator");
      assert.equal(abdullah.me.role, "employee");
      const planning = admin.me.skills.find((item) => item.name === "Planning");
      assert.ok(planning);
      const helpers = await json(
        await hadia.call(
          "GET",
          "/help-requests/matches?skillId=" + planning.id,
        ),
        200,
      );
      assert.ok(helpers.every((helper) => helper.id !== admin.me.id));
      await json(await request(null, "GET", "/tasks"), 401);
      await json(await hadia.call("GET", "/admin/analytics"), 403);
      await json(await abdullah.call("GET", "/admin/analytics"), 403);
      await json(
        await abdullah.call("PATCH", "/users/" + ali.me.id + "/role", {
          role: "manager",
        }),
        403,
      );
      await json(
        await hadia.call("POST", "/announcements", {
          title: prefix,
          body: "Employee cannot post this.",
        }),
        403,
      );
      const skill = ali.me.skills.find((item) => item.name === "PostgreSQL");
      assert.ok(skill);
      const recPath = "/tasks/recommendations?skillId=" + skill.id;
      await json(await hadia.call("GET", recPath), 403);
      assert.equal(
        (await json(await admin.call("GET", recPath), 200))[0].id,
        ali.me.id,
      );
      await json(
        await hadia.call("POST", "/tasks", {
          title: prefix,
          priority: "normal",
          assigneeId: ali.me.id,
        }),
        403,
      );
      await json(
        await admin.call("POST", "/tasks", {
          title: "x",
          priority: "ultra",
          workspaceId: 3,
        }),
        400,
      );
      const liveTask = once(ali.socket, "management:changed");
      const task = await json(
        await admin.call("POST", "/tasks", {
          title: prefix,
          priority: "normal",
          assigneeId: ali.me.id,
        }),
        201,
      );
      tasks.push(task.id);
      assert.equal((await liveTask)[0].id, task.id);
      await json(
        await ali.call("PATCH", "/tasks/" + task.id, { title: "Overwrite" }),
        403,
      );
      await json(await ali.call("DELETE", "/tasks/" + task.id), 403);
      await json(
        await ali.call("PATCH", "/tasks/" + task.id, { status: "in_progress" }),
        200,
      );
      const { rooms } = await json(await hadia.call("GET", "/rooms"), 200);
      const atlas = rooms.find((room) => room.mapRoom === "Atlas meeting");
      const orion = rooms.find((room) => room.mapRoom === "Orion meeting");
      const createPath = "/rooms/" + atlas.id + "/bookings";
      const startAt = new Date(Date.now() + 18000000).toISOString();
      const endAt = new Date(Date.now() + 19000000).toISOString();
      const input = {
        title: prefix,
        startAt,
        endAt,
        participants: [ali.me.id],
        private: true,
      };
      await json(
        await hadia.call("POST", "/rooms/" + orion.id + "/bookings", input),
        409,
      );
      await json(
        await hadia.call("POST", createPath, { ...input, endAt: startAt }),
        400,
      );
      const roomSettings = { name: atlas.name, enabled: atlas.enabled };
      try {
        await json(
          await admin.call("PATCH", "/rooms/" + atlas.id, {
            ...roomSettings,
            capacity: 2,
          }),
          200,
        );
        await json(
          await hadia.call("POST", createPath, {
            ...input,
            participants: [ali.me.id, admin.me.id],
          }),
          400,
        );
      } finally {
        await json(
          await admin.call("PATCH", "/rooms/" + atlas.id, {
            ...roomSettings,
            capacity: atlas.capacity,
          }),
          200,
        );
      }
      const attempts = await Promise.all([
        hadia.call("POST", createPath, input),
        hadia.call("POST", createPath, input),
      ]);
      assert.deepEqual(
        attempts.map((response) => response.status).sort(),
        [201, 409],
      );
      const booking = await json(
        attempts.find((response) => response.status === 201),
        201,
      );
      bookings.push(booking.id);
      const begin = new Date(Date.now() - 2500);
      await db.query("UPDATE bookings SET start_at=$2 WHERE id=$1", [
        booking.id,
        begin,
      ]);
      await app.get(BookingService).refresh(hadia.me.workspace.id);
      const scope = (person) => ({
        workspaceId: person.me.workspace.id,
        userId: person.me.id,
        role: person.me.role,
        demo: true,
        executive: person.me.id === admin.me.id,
        sessionId: "test",
      });
      assert.equal(
        app.get(OfficePolicies).canEnter(scope(hadia), "Management HQ", true),
        true,
      );
      assert.equal(
        app
          .get(OfficePolicies)
          .canEnter(scope(abdullah), "Management HQ", true),
        true,
      );
      assert.equal(
        app.get(OfficePolicies).canEnter(scope(admin), "Management HQ", true),
        true,
      );
      assert.equal(
        app.get(OfficePolicies).canEnter(scope(ali), atlas.mapRoom, false),
        true,
      );
      assert.equal(
        app.get(OfficePolicies).canEnter(scope(admin), atlas.mapRoom, false),
        false,
      );
      assert.equal(
        app.get(PresenceService).roomChannel(scope(ali), atlas.mapRoom),
        "meeting:" + booking.id,
      );
      assert.equal(
        app.get(PresenceService).roomChannel(scope(admin), atlas.mapRoom),
        null,
      );
      await json(await ali.call("DELETE", createPath + "/" + booking.id), 403);
      const active = await json(
        await ali.call("POST", "/focus", { taskId: task.id, minutes: 2 }),
        201,
      );
      focusId = active.id;
      assert.equal(
        app
          .get(PresenceService)
          .live(ali.me.workspace.id)
          .find((person) => person.id === ali.me.id).status,
        "focus",
      );
      await json(
        await ali.call("POST", "/focus", { taskId: task.id, minutes: 2 }),
        409,
      );
      const inbox = [];
      ali.socket.on("notification:changed", (event) => inbox.push(event));
      announcement = await json(
        await admin.call("POST", "/announcements", {
          title: prefix,
          body: "Quiet notice saved to PostgreSQL.",
        }),
        201,
      );
      await delay(180);
      assert.equal(inbox.length, 0);
      assert.ok(
        (
          await json(await ali.call("GET", "/notifications"), 200)
        ).notifications.some((notice) => notice.subjectId === announcement.id),
      );
      const unmuted = once(ali.socket, "notification:changed");
      await json(
        await ali.call("PATCH", "/focus/" + focusId, { action: "pause" }),
        200,
      );
      await unmuted;
      assert.equal(
        app
          .get(PresenceService)
          .live(ali.me.workspace.id)
          .find((person) => person.id === ali.me.id).status,
        "available",
      );
      await json(
        await ali.call("PATCH", "/focus/" + focusId, { action: "resume" }),
        200,
      );
      await db.query(
        "UPDATE focus_sessions SET ends_at=now()-interval '1 second' WHERE id=$1",
        [focusId],
      );
      const sessions = await json(await ali.call("GET", "/focus"), 200);
      assert.equal(
        sessions.find((item) => item.id === focusId).status,
        "completed",
      );
      const results = await json(
        await admin.call("GET", "/admin/analytics"),
        200,
      );
      assert.ok(results.focusCompleted >= 1);
      assert.ok(
        results.tasks.some(
          (row) => row.status === "in_progress" && row.count > 0,
        ),
      );
      await json(
        await admin.call("POST", "/tasks/" + task.id + "/review"),
        409,
      );
      await json(
        await ali.call("PATCH", "/tasks/" + task.id, { status: "in_review" }),
        200,
      );
      await json(await ali.call("POST", "/tasks/" + task.id + "/review"), 403);
      const reviewed = await json(
        await admin.call("POST", "/tasks/" + task.id + "/review"),
        200,
      );
      assert.equal(reviewed.reviewerId, admin.me.id);
      assert.equal(reviewed.status, "done");
      const comment = await json(
        await ali.call("POST", "/tasks/" + task.id + "/comments", {
          body: "Review completed on the demo board.",
        }),
        201,
      );
      const comments = await json(
        await admin.call("GET", "/tasks/" + task.id + "/comments"),
        200,
      );
      assert.ok(
        comments.some(
          (item) => item.id === comment.id && item.author === "Ali Haider",
        ),
      );
      const notify = once(ali.socket, "call:invite");
      const invite = await hadia.socket
        .timeout(2000)
        .emitWithAck("call:command", { action: "invite", userId: ali.me.id });
      assert.equal(invite.ok, true);
      assert.equal((await notify)[0].id, invite.state.id);
      assert.equal(
        (
          await admin.socket
            .timeout(2000)
            .emitWithAck("call:command", {
              action: "accept",
              id: invite.state.id,
            })
        ).ok,
        false,
      );
      assert.equal(
        (
          await admin.socket
            .timeout(2000)
            .emitWithAck("call:command", { action: "join" })
        ).ok,
        false,
      );
      const acknowledged = await ali.socket
        .timeout(2000)
        .emitWithAck("call:command", { action: "accept", id: invite.state.id });
      assert.equal(acknowledged.state.participants.length, 2);
      assert.equal(
        (
          await admin.socket
            .timeout(2000)
            .emitWithAck("call:signal", {
              id: invite.state.id,
              to: ali.me.id,
              kind: "offer",
              value: "v=0\r\n",
            })
        ).ok,
        false,
      );
      await ali.socket
        .timeout(2000)
        .emitWithAck("call:command", { action: "leave" });
      await json(
        await hadia.call("DELETE", createPath + "/" + booking.id),
        204,
      );
      const diagnostics = await json(await ali.call("GET", "/demo"), 200);
      assert.equal(diagnostics.canControl, false);
      await json(await ali.call("POST", "/demo", { action: "reset" }), 403);
      const simulatedAuth = { ...scope(admin), automated: true };
      const sample = await app.get(TaskService).create(simulatedAuth, {
        title: prefix + " simulated",
        priority: "normal",
        assigneeId: admin.me.id,
      });
      tasks.push(sample.id);
      const demoBooking = await app
        .get(BookingService)
        .save(simulatedAuth, atlas.id, {
          ...input,
          participants: [ali.me.id],
        });
      bookings.push(demoBooking.id);
      await json(await hadia.call("POST", "/demo", { action: "reset" }), 201);
      const remainingTasks = await json(await hadia.call("GET", "/tasks"), 200);
      assert.ok(remainingTasks.some((item) => item.id === task.id));
      assert.ok(!remainingTasks.some((item) => item.id === sample.id));
      assert.ok(
        !(await json(await hadia.call("GET", "/rooms"), 200)).bookings.some(
          (item) => item.id === demoBooking.id,
        ),
      );
      const oldEnvironment = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = "production";
        await json(await admin.call("GET", "/auth/me"), 401);
        await json(
          await request(null, "POST", "/auth/login", {
            identifier: "demo_nauman_zafar",
            password: process.env.SEED_DEMO_PASSWORD,
            workspace: "demo",
          }),
          401,
        );
      } finally {
        if (oldEnvironment === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = oldEnvironment;
      }
    } finally {
      for (const socket of sockets) socket.disconnect();
      if (focusId)
        await db.query("DELETE FROM focus_sessions WHERE id=$1", [focusId]);
      await db.query(
        "DELETE FROM notifications WHERE (kind='task_assigned' AND subject_id=ANY($1::int[])) OR (kind LIKE 'meeting_%' AND subject_id=ANY($2::int[])) OR (kind='announcement' AND subject_id=$3)",
        [tasks, bookings, announcement?.id ?? null],
      );
      await db.query("DELETE FROM bookings WHERE id=ANY($1::int[])", [
        bookings,
      ]);
      await db.query("DELETE FROM work_tasks WHERE id=ANY($1::int[])", [tasks]);
      if (announcement)
        await db.query("DELETE FROM announcements WHERE id=$1", [
          announcement.id,
        ]);
      await app.close();
    }
  },
);
