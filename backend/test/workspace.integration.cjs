require("reflect-metadata");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { once } = require("node:events");
const { NestFactory } = require("@nestjs/core");
const { io } = require("socket.io-client");
const { DataSource } = require("typeorm");
const { AppModule } = require("../dist/app.module");
const { configureHttp } = require("../dist/http");
const { PresenceService } = require("../dist/workspace/presence.service");

test(
  "socket handshake, join scope, real movement, presence and revoked sessions",
  { timeout: 18000 },
  async () => {
    process.env.DISABLE_DEMO_AUTOMATION = "true";
    const app = await NestFactory.create(AppModule, {
      logger: false,
      abortOnError: false,
    });
    const origin = process.env.FRONTEND_ORIGIN ?? "http://localhost:3000";
    assert.ok(
      process.env.SEED_DEMO_PASSWORD,
      "Run the demo seed on the selected database.",
    );
    configureHttp(app, origin);
    await app.listen(0, "127.0.0.1");
    const url = await app.getUrl();
    const database = app.get(DataSource);
    const [main] = await database.query(
      "SELECT id FROM workspaces WHERE slug = 'main'",
    );
    const clients = [];
    const cookies = [];
    const request = (route, options = {}) =>
      fetch(url + "/api" + route, options);
    async function login(identifier) {
      const response = await request("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          password: process.env.SEED_DEMO_PASSWORD,
          workspace: "demo",
        }),
      });
      assert.equal(response.status, 200);
      const cookie = response.headers.get("set-cookie").split(";")[0];
      cookies.push(cookie);
      return cookie;
    }
    function connect(cookie, source = origin) {
      const client = io(url + "/workspace", {
        path: "/api/socket.io",
        transports: ["websocket"],
        autoConnect: false,
        reconnection: false,
        extraHeaders: { Origin: source, ...(cookie ? { Cookie: cookie } : {}) },
      });
      clients.push(client);
      return client;
    }

    try {
      const unauthorized = connect();
      const rejected = once(unauthorized, "connect_error");
      unauthorized.connect();
      assert.match((await rejected)[0].message, /Sign in/);
      const [firstCookie, secondCookie] = await Promise.all([
        login("demo_nauman_zafar"),
        login("demo_hadia"),
      ]);
      const wrongOrigin = connect(firstCookie, "https://foreign.example");
      const rejectedOrigin = once(wrongOrigin, "connect_error");
      wrongOrigin.connect();
      await rejectedOrigin;

      const first = connect(firstCookie);
      const second = connect(secondCookie);
      const ready = [once(first, "connect"), once(second, "connect")];
      first.connect();
      second.connect();
      await Promise.all(ready);
      assert.equal(
        (
          await first
            .timeout(2000)
            .emitWithAck("workspace:join", { workspaceId: main.id })
        ).ok,
        false,
      );
      const firstMe = await (
        await request("/auth/me", { headers: { Cookie: firstCookie } })
      ).json();
      const secondMe = await (
        await request("/auth/me", { headers: { Cookie: secondCookie } })
      ).json();
      const joinedFirst = await first
        .timeout(2000)
        .emitWithAck("workspace:join", { workspaceId: firstMe.workspace.id });
      assert.equal(joinedFirst.ok, true);
      const joinedSecond = await second
        .timeout(2000)
        .emitWithAck("workspace:join", { workspaceId: secondMe.workspace.id });
      assert.equal(joinedSecond.players.length, 2);
      const remoteSeat = await first
        .timeout(2000)
        .emitWithAck("workstation:seat", {
          deskId: "desk-1",
          action: "sit",
        });
      assert.equal(remoteSeat.ok, false);
      assert.match(remoteSeat.error, /closer/);
      const forgedSeat = await first
        .timeout(2000)
        .emitWithAck("workstation:seat", {
          deskId: "desk-1",
          action: "sit",
          userId: secondMe.id,
        });
      assert.equal(forgedSeat.ok, false);
      assert.equal(
        (await first.timeout(2000).emitWithAck("player:move", { x: 30, y: 0 }))
          .ok,
        false,
      );
      assert.equal(
        (
          await first
            .timeout(2000)
            .emitWithAck("player:move", { x: 0, y: 1, userId: secondMe.id })
        ).ok,
        false,
      );
      assert.equal(
        (
          await first
            .timeout(2000)
            .emitWithAck("presence:activity", {
              kind: "interaction",
              status: "offline",
            })
        ).ok,
        false,
      );

      const move = once(second, "player:moved");
      first.emit("player:move", { x: 0, y: -1 });
      const [pose] = await move;
      assert.equal(pose.id, firstMe.id);
      assert.ok(pose.y < joinedFirst.players[0].y);
      app.get(PresenceService).sweepStatuses(Date.now() + 301_000);
      const presence = once(second, "presence:updated");
      assert.equal(
        (
          await first
            .timeout(2000)
            .emitWithAck("presence:activity", { kind: "interaction" })
        ).ok,
        true,
      );
      assert.equal((await presence)[0].status, "available");

      const left = once(second, "player:left");
      first.disconnect();
      assert.equal((await left)[0], firstMe.id);
      const reconnected = once(first, "connect");
      first.connect();
      await reconnected;
      const restored = await first
        .timeout(2000)
        .emitWithAck("workspace:join", { workspaceId: firstMe.workspace.id });
      const resumed = restored.players.find(
        (player) => player.id === firstMe.id,
      );
      assert.equal(resumed.y, pose.y);
      assert.equal(resumed.status, "available");

      const revoked = once(first, "session:expired");
      assert.equal(
        (
          await request("/auth/logout", {
            method: "POST",
            headers: { Cookie: firstCookie },
          })
        ).status,
        204,
      );
      await revoked;
      assert.equal(
        (await request("/auth/me", { headers: { Cookie: firstCookie } }))
          .status,
        401,
      );
    } finally {
      for (const client of clients) client.disconnect();
      await Promise.all(
        cookies.map((Cookie) =>
          request("/auth/logout", { method: "POST", headers: { Cookie } }),
        ),
      );
      await app.close();
    }
  },
);
