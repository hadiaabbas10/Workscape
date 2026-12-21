const assert = require("node:assert/strict");
const { test } = require("node:test");
const { OfficeMap } = require("../dist/workspace/office-map");
const { PresenceService } = require("../dist/workspace/presence.service");
const { OfficePolicies } = require("../dist/workspace/office-policies");
const { ArcadeService } = require("../dist/workspace/arcade.service");

const map = new OfficeMap();
const identity = { name: "Hadia", simulated: true };
const member = {
  workspaceId: 2,
  userId: 1,
  role: "employee",
  sessionId: "test",
};

test("office geometry stops walls and desks, derives rooms, and restricts Orion", () => {
  const reception = map.spawn([], "employee");
  assert.equal(map.roomAt(reception), "Reception");
  assert.ok(map.canStand(reception, "employee"));
  assert.ok(
    !map.canStand({ x: 820, y: 336 }, "administrator"),
    "reception counter",
  );
  assert.ok(
    !map.canStand({ x: 770, y: 196 }, "administrator"),
    "horizontal wall",
  );
  assert.ok(!map.canStand({ x: 10, y: 10 }, "administrator"), "map boundary");
  const orion = { x: 820, y: 168 };
  assert.ok(map.canStand(orion, "administrator"));
  assert.ok(!map.canStand(orion, "employee"));
  assert.equal(map.roomAt(orion), "Orion meeting");
  const blocked = map.step(
    { x: 820, y: 197 },
    { x: 0, y: -1 },
    0.05,
    "employee",
  );
  assert.equal(blocked.y, 197);
  const admitted = map.step(
    { x: 820, y: 197 },
    { x: 0, y: -1 },
    0.05,
    "administrator",
  );
  assert.ok(admitted.y < 197);
});

test("movement caps elapsed time, normalizes diagonals and throttles inputs", () => {
  const service = new PresenceService(map);
  const { player } = service.join(member, identity, "one");
  const result = service.move(member, "one", { x: 1, y: 1 }, 1000);
  assert.ok(
    Math.hypot(result.player.x - player.x, result.player.y - player.y) <= 7.3,
  );
  assert.equal(service.move(member, "one", { x: 1, y: 1 }, 1010), undefined);
  const afterIdle = service.move(member, "one", { x: 1, y: 0 }, 9000);
  assert.ok(afterIdle.player.x - result.player.x <= 7.3);
});

test("duplicate tabs share one employee and the other workspace stays isolated", () => {
  const policies = new OfficePolicies();
  const service = new PresenceService(map, policies);
  service.join(member, identity, "one");
  service.join(member, identity, "two");
  assert.equal(service.live(2).length, 1);
  assert.equal(service.live(1).length, 0);
  assert.equal(service.move(member, "two", { x: 0, y: -1 }, 500), undefined);
  assert.equal(service.leave(member, "one").offline, false);
  const moved = service.move(member, "two", { x: 0, y: -1 }, 1000).player;
  policies.setFocus(2, 1, Date.now() + 60_000);
  const status = service.refreshStatus(2, 1);
  assert.equal(status.status, "focus");
  assert.equal(service.leave(member, "two").offline, true);
  assert.equal(service.live(2).length, 0);
  const resumed = service.join(member, identity, "three").player;
  assert.equal(resumed.y, moved.y);
  assert.equal(resumed.status, "focus");
});

test("workstation claims are exclusive, block movement, and release on stand or disconnect", () => {
  const office = new OfficeMap();
  const desk = office.workstation("desk-1");
  assert.ok(office.canStand(desk.exit, "employee"));
  office.spawn = () => desk.exit;
  const presence = new PresenceService(office);
  const colleague = { ...member, userId: 2 };
  presence.join(member, identity, "one");
  presence.join(colleague, identity, "two");
  const seated = presence.changeSeat(member, "one", "desk-1", "sit").player;
  assert.equal(seated.status, "working");
  assert.equal(seated.seatId, "desk-1");
  assert.equal(seated.direction, "up");
  assert.deepEqual({ x: seated.x, y: seated.y }, desk.anchor);
  assert.equal(presence.move(member, "one", { x: 1, y: 0 }, 1000), undefined);
  assert.equal(presence.relocateIfRestricted(member), undefined);
  assert.match(
    presence.changeSeat(colleague, "two", "desk-1", "sit").error,
    /occupied/,
  );
  assert.match(
    presence.changeSeat(colleague, "two", "desk-1", "stand").error,
    /not seated/,
  );
  const standing = presence.changeSeat(member, "one", "desk-1", "stand").player;
  assert.equal(standing.status, "available");
  assert.equal(standing.seatId, null);
  assert.deepEqual({ x: standing.x, y: standing.y }, desk.exit);
  assert.equal(
    presence.changeSeat(colleague, "two", "desk-1", "sit").player.seatId,
    "desk-1",
  );
  presence.join(colleague, identity, "backup");
  const departure = presence.leave(colleague, "two");
  assert.equal(departure.offline, false);
  assert.equal(departure.released.player.seatId, null);
  assert.equal(
    presence.changeSeat(member, "one", "desk-1", "sit").player.seatId,
    "desk-1",
  );
  assert.equal(presence.leave(member, "one").released.player.seatId, null);
  assert.equal(presence.join(member, identity, "rejoin").player.seatId, null);
});

test("authoritative activity uses focus, café, inactivity and disconnect precedence", () => {
  const office = new OfficeMap();
  office.spawn = () => ({ x: 130, y: 370 });
  const policies = new OfficePolicies();
  const presence = new PresenceService(office, policies);
  assert.equal(presence.join(member, identity, "one").player.status, "break");
  assert.equal(presence.isQuiet(2, 1), true);
  policies.setFocus(2, 1, Date.now() + 60_000);
  assert.equal(presence.refreshStatus(2, 1).status, "focus");
  policies.setFocus(2, 1);
  assert.equal(presence.refreshStatus(2, 1).status, "break");
  presence.leave(member, "one");
  office.spawn = () => ({ x: 800, y: 380 });
  const other = { ...member, userId: 2 };
  const now = Date.now();
  assert.equal(
    presence.join(other, identity, "two").player.status,
    "available",
  );
  assert.equal(presence.sweepStatuses(now + 301_000)[0].status, "away");
  assert.equal(presence.interact(other, now + 301_000).status, "available");
});

test("the café board validates participants, turns, occupancy, wins, replay and workspace isolation", () => {
  const players = new Map([
    [
      2,
      [
        { id: 1, name: "Hadia", room: "Café" },
        { id: 2, name: "Ali", room: "Café" },
        { id: 3, name: "Fatima", room: "Café" },
      ],
    ],
    [1, [{ id: 4, name: "Visitor", room: "Reception" }]],
  ]);
  const events = [];
  const game = new ArcadeService(
    { live: (id) => players.get(id) ?? [] },
    { emit: (...event) => events.push(event) },
  );
  const ali = { ...member, userId: 2 };
  assert.equal(
    game.act({ ...member, workspaceId: 1, userId: 4 }, "join").ok,
    false,
  );
  assert.equal(game.act(member, "join").ok, true);
  assert.equal(game.act(ali, "join").ok, true);
  assert.equal(game.act({ ...member, userId: 3 }, "join").ok, false);
  assert.equal(game.act(ali, "move", 0).ok, false);
  assert.equal(game.act(member, "move", 0).ok, true);
  assert.equal(game.act(ali, "move", 0).ok, false);
  game.act(ali, "move", 3);
  game.act(member, "move", 1);
  game.act(ali, "move", 4);
  assert.equal(game.act(member, "move", 2).game.result, "X");
  assert.equal(game.act(member, "replay").game.result, "X");
  assert.deepEqual(game.act(ali, "replay").game.board, Array(9).fill(null));
  game.leave(2, ali.userId);
  assert.equal(events.at(-1)[2], null);
  assert.equal(game.act(member, "join").game.players.length, 1);
});
