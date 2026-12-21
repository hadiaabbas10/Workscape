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
const { OfficePolicies } = require("../dist/workspace/office-policies");
const { PresenceService } = require("../dist/workspace/presence.service");

test(
  "chat ACLs, live collaboration, atomic competing accepts and persisted avatar/notification state",
  { timeout: 25000 },
  async () => {
    assert.match(
      process.env.DB_NAME ?? "",
      /_test$/,
      "Use a separate migrated test database.",
    );
    process.env.DISABLE_DEMO_AUTOMATION = "true";
    const app = await NestFactory.create(AppModule, {
      logger: false,
      abortOnError: false,
    });
    const origin = process.env.FRONTEND_ORIGIN ?? "http://localhost:3000";
    configureHttp(app, origin);
    await app.listen(0, "127.0.0.1");
    const url = await app.getUrl(),
      db = app.get(DataSource);
    const peers = [],
      messageIds = [];
    let beaconId, cancelledId, first, second, third;
    const call = (cookie, method, path, body) =>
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
      return status === 204 ? undefined : response.json();
    }
    async function connect(identifier) {
      const login = await call(null, "POST", "/auth/login", {
        identifier,
        password: process.env.SEED_DEMO_PASSWORD,
        workspace: "demo",
      });
      assert.equal(login.status, 200);
      const cookie = login.headers.get("set-cookie").split(";")[0];
      const me = await json(await call(cookie, "GET", "/auth/me"), 200);
      const socket = io(url + "/workspace", {
        path: "/api/socket.io",
        transports: ["websocket"],
        autoConnect: false,
        extraHeaders: { Origin: origin, Cookie: cookie },
      });
      peers.push({ socket, cookie, me });
      const connected = once(socket, "connect");
      socket.connect();
      await connected;
      const ack = await socket
        .timeout(2000)
        .emitWithAck("workspace:join", { workspaceId: me.workspace.id });
      assert.equal(ack.ok, true);
      return {
        socket,
        cookie,
        me,
        request: (method, path, body) => call(cookie, method, path, body),
      };
    }

    try {
      await json(await call(null, "GET", "/notifications"), 401);
      first = await connect("demo_hadia");
      second = await connect("demo_ali");
      third = await connect("demo_fatima");

      const channels = await json(
        await first.request("GET", "/conversations"),
        200,
      );
      for (const kind of ["workspace", "room"]) {
        const channel = channels.find((entry) => entry.kind === kind);
        assert.ok(channel);
        const event = once(second.socket, "chat:message");
        const row = await json(
          await first.request("POST", `/conversations/${channel.id}/messages`, {
            body: `Integration ${kind}`,
          }),
          201,
        );
        messageIds.push(row.id);
        assert.equal((await event)[0].id, row.id);
        const history = await json(
          await second.request("GET", `/conversations/${channel.id}/messages`),
          200,
        );
        assert.equal(history.messages.at(-1).id, row.id);
        await json(
          await second.request("PATCH", `/conversations/${channel.id}/read`, {
            through: row.id,
          }),
          204,
        );
      }
      const channel = await json(
        await first.request("POST", "/conversations/direct", {
          userId: second.me.id,
        }),
        200,
      );
      await json(
        await third.request("GET", `/conversations/${channel.id}/messages`),
        403,
      );
      await json(
        await third.request("POST", `/conversations/${channel.id}/messages`, {
          body: "Forbidden",
        }),
        403,
      );
      await json(
        await first.request("POST", `/conversations/${channel.id}/messages`, {
          body: "   ",
        }),
        400,
      );
      const events = once(second.socket, "chat:message");
      let leaked = false;
      third.socket.once("chat:message", () => {
        leaked = true;
      });
      const dm = await json(
        await first.request("POST", `/conversations/${channel.id}/messages`, {
          body: "Private verification",
        }),
        201,
      );
      messageIds.push(dm.id);
      assert.equal((await events)[0].body, "Private verification");
      await delay(150);
      assert.equal(leaked, false);

      const skill = second.me.skills.find(
        (entry) => entry.name === "PostgreSQL",
      );
      assert.ok(skill);
      await json(
        await third.request("PUT", "/users/me/skills", {
          skillIds: [...third.me.skills.map((entry) => entry.id), skill.id],
        }),
        200,
      );
      const presence = app.get(PresenceService);
      const policies = app.get(OfficePolicies);
      policies.setFocus(
        second.me.workspace.id,
        second.me.id,
        Date.now() + 60_000,
      );
      presence.refreshStatus(second.me.workspace.id, second.me.id);
      const limited = await json(
        await first.request(
          "GET",
          `/help-requests/matches?skillId=${skill.id}`,
        ),
        200,
      );
      assert.deepEqual(
        limited.map((entry) => entry.id),
        [third.me.id],
      );
      await delay(200);
      policies.setFocus(second.me.workspace.id, second.me.id);
      presence.refreshStatus(second.me.workspace.id, second.me.id);

      const incoming = once(second.socket, "notification:changed");
      const beacon = await json(
        await first.request("POST", "/help-requests", {
          skillId: skill.id,
          description: "Review an integration query from the test workspace.",
          priority: "urgent",
        }),
        201,
      );
      beaconId = beacon.id;
      assert.equal(beacon.matches.length, 2);
      await incoming;
      const competing = await Promise.all(
        [second, third].map((peer) =>
          peer.request("PATCH", `/help-requests/${beacon.id}`, {
            action: "accept",
          }),
        ),
      );
      assert.deepEqual(
        competing.map((response) => response.status).sort(),
        [200, 409],
      );
      const winner = competing[0].status === 200 ? second : third,
        other = winner === second ? third : second;
      const accepted = await competing[winner === second ? 0 : 1].json();
      await json(
        await other.request(
          "GET",
          `/conversations/${accepted.conversationId}/messages`,
        ),
        403,
      );
      await json(
        await first.request("PATCH", `/help-requests/${beaconId}`, {
          action: "start",
        }),
        200,
      );
      const resolution = once(winner.socket, "notification:changed");
      await json(
        await first.request("PATCH", `/help-requests/${beaconId}`, {
          action: "resolve",
        }),
        200,
      );
      await resolution;
      const state = await json(
        await winner.request("GET", `/help-requests/${beaconId}`),
        200,
      );
      assert.deepEqual(
        state.history.map((event) => event.action),
        ["created", "accepted", "in_progress", "resolved"],
      );
      const inbox = await json(
        await winner.request("GET", "/notifications"),
        200,
      );
      const notice = inbox.notifications.find(
        (entry) =>
          entry.requestId === beaconId && entry.kind === "help_resolved",
      );
      assert.ok(notice);
      await json(
        await other.request("PATCH", `/notifications/${notice.id}/read`),
        404,
      );
      await json(
        await winner.request("PATCH", `/notifications/${notice.id}/read`),
        204,
      );
      await json(await winner.request("PATCH", "/notifications/read-all"), 204);
      assert.equal(
        (await json(await winner.request("GET", "/notifications"), 200)).unread,
        0,
      );

      const newRequest = await json(
        await first.request("POST", "/help-requests", {
          skillId: skill.id,
          description: "A separate verification of declining and cancellation.",
          priority: "normal",
        }),
        201,
      );
      cancelledId = newRequest.id;
      await json(
        await second.request("PATCH", `/help-requests/${cancelledId}`, {
          action: "reject",
        }),
        200,
      );
      await json(
        await second.request("PATCH", `/help-requests/${cancelledId}`, {
          action: "accept",
        }),
        409,
      );
      await json(
        await first.request("PATCH", `/help-requests/${cancelledId}`, {
          action: "cancel",
        }),
        200,
      );
      const cancelled = await json(
        await first.request("GET", `/help-requests/${cancelledId}`),
        200,
      );
      assert.deepEqual(
        cancelled.history.map((entry) => entry.action),
        ["created", "rejected", "cancelled"],
      );

      const avatar = once(second.socket, "presence:updated");
      await json(
        await first.request("PATCH", "/users/me", { avatar: 11 }),
        200,
      );
      assert.equal((await avatar)[0].variant, 11);
      await json(
        await first.request("PATCH", "/users/me", { avatar: 12 }),
        400,
      );
      assert.equal(
        (await json(await first.request("GET", "/auth/me"), 200)).avatar,
        11,
      );
    } finally {
      for (const peer of peers) peer.socket.disconnect();
      if (third)
        await third.request("PUT", "/users/me/skills", {
          skillIds: third.me.skills.map((entry) => entry.id),
        });
      if (first)
        await first.request("PATCH", "/users/me", { avatar: first.me.avatar });
      await db.query("DELETE FROM help_requests WHERE id=ANY($1::int[])", [
        [beaconId, cancelledId].filter(Boolean),
      ]);
      await db.query("DELETE FROM messages WHERE id=ANY($1::int[])", [
        messageIds,
      ]);
      await Promise.all(
        peers.map((peer) => call(peer.cookie, "POST", "/auth/logout")),
      );
      await app.close();
    }
  },
);
