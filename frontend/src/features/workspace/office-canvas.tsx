"use client";

import Phaser from "phaser";
import { useEffect, useRef } from "react";
import type { Direction, OfficeBridge, Player, Point, Station } from "./model";
import { statusColors } from "./model";
import styles from "./workspace.module.css";

type ArtObject = {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  properties?: { name: string; value: string | boolean }[];
};
type Avatar = {
  sprite: Phaser.GameObjects.Sprite;
  label: Phaser.GameObjects.Text;
  dot: Phaser.GameObjects.Arc;
  beacon: Phaser.GameObjects.Text;
  bubble: Phaser.GameObjects.Text;
  lastMoving: number;
  lastPose?: Player;
};
const directions: Direction[] = ["down", "left", "right", "up"];
const avatarName = (player: Player) =>
  player.name +
  (player.executive ? " · Head" : "") +
  (player.automated ? " · Sim" : "");

function property(object: ArtObject, name: string) {
  return object.properties?.find((entry) => entry.name === name)?.value;
}

export default function OfficeCanvas({ bridge }: { bridge: OfficeBridge }) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const parent = container.current;
    if (!parent) return;

    class Office extends Phaser.Scene {
      private readonly people = new Map<number, Avatar>();
      private stations: Station[] = [];
      private nearbyKey?: string;
      private lastSent = 0;
      private lastInput: Point = { x: 0, y: 0 };
      private keys?: Record<string, Phaser.Input.Keyboard.Key>;
      private previousViewport = "";
      private worldWidth = 0;
      private worldHeight = 0;
      private tileWidth = 16;
      private tileHeight = 16;
      private collision: ArtObject[] = [];

      preload() {
        this.load.setPath("/office/");
        this.load.tilemapTiledJSON("office", "office.json");
        this.load.image("architecture", "architecture.png");
        this.load.spritesheet("crew", "crew.png", {
          frameWidth: 24,
          frameHeight: 32,
        });
        this.load.spritesheet("crew-seated", "crew-seated.png", {
          frameWidth: 24,
          frameHeight: 32,
        });
        const pieces = [
          "desk-0",
          "desk-1",
          "desk-2",
          "desk-3",
          "chair",
          "desk-chair-back",
          "plant",
          "palm",
          "lamp",
          "couch",
          "shelf",
          "meeting",
          "counter",
          "reception",
          "whiteboard",
          "coffee-table",
          "partition",
          "signpost",
          "rug-brick",
          "rug-blue",
          "rug-runner",
          "rug-desk",
          "rug-hall",
          "bench",
          "planter",
          "arcade-memory",
          "arcade-garden",
          "arcade-tic",
          "executive-desk",
          "executive-briefing",
        ];
        pieces.forEach((name) => this.load.image(name, name + ".png"));
        this.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, () =>
          bridge.error("An office asset could not load. Reload to try again."),
        );
      }

      create() {
        const map = this.make.tilemap({ key: "office" });
        const tiles = map.addTilesetImage(
          "Workscape architecture",
          "architecture",
        );
        if (!tiles) {
          bridge.error("Office tiles could not load.");
          return;
        }
        this.worldWidth = map.widthInPixels;
        this.worldHeight = map.heightInPixels;
        this.tileWidth = map.tileWidth;
        this.tileHeight = map.tileHeight;
        this.collision = (map.getObjectLayer("Collision")?.objects ??
          []) as ArtObject[];
        map.createLayer("Floor", tiles);
        map.createLayer("Overlays", tiles)?.setDepth(1);
        map.createLayer("Walls", tiles)?.setDepth(3);
        this.cameras.main
          .setBounds(0, 0, this.worldWidth, this.worldHeight)
          .setRoundPixels(true);

        const furniture = (map.getObjectLayer("Furniture")?.objects ??
          []) as ArtObject[];
        for (const item of furniture) {
          if (item.name === "lamp") {
            this.add
              .ellipse(item.x + 8, item.y - 4, 78, 43, 0xffc263, 0.09)
              .setDepth(2);
            this.add
              .ellipse(item.x + 8, item.y - 4, 42, 24, 0xffc263, 0.1)
              .setDepth(2);
          } else if (
            !property(item, "ground") &&
            item.name !== "desk-chair-back"
          ) {
            this.add
              .ellipse(
                item.x + item.width / 2,
                item.y - 3,
                item.width * 0.85,
                9,
                0x171422,
                0.34,
              )
              .setDepth(2);
          }
          this.add
            .image(item.x, item.y, item.name)
            .setOrigin(0, 1)
            .setDepth(
              property(item, "ground")
                ? 2
                : item.name === "desk-chair-back"
                  ? item.y + 1
                  : item.y - 2,
            );
        }

        const signs = (map.getObjectLayer("Labels")?.objects ??
          []) as ArtObject[];
        for (const item of signs) {
          this.add
            .text(item.x, item.y, item.name.toUpperCase(), {
              fontFamily: "system-ui, sans-serif",
              fontSize: "14px",
              fontStyle: "bold",
              color: "#f7e7ca",
              backgroundColor: "#252b38",
              padding: { x: 6, y: 3 },
            })
            .setDepth(1000);
        }

        this.stations = (
          (map.getObjectLayer("Stations")?.objects ?? []) as ArtObject[]
        ).map((item) => ({
          key: String(property(item, "key")),
          name: item.name,
          kind: property(item, "kind") as Station["kind"],
          detail: String(property(item, "detail")),
          x: item.x,
          y: item.y,
        }));
        for (const station of this.stations) {
          const seat = station.kind === "seat";
          this.add
            .rectangle(station.x, station.y, 8, 8, 0x262635)
            .setAlpha(seat ? 0.72 : 1)
            .setData("noWalk", true)
            .setStrokeStyle(1, 0xffc263)
            .setAngle(45)
            .setDepth(1100)
            .setInteractive(
              new Phaser.Geom.Rectangle(-9, -9, 26, 26),
              Phaser.Geom.Rectangle.Contains,
            )
            .on("pointerdown", () => {
              const player = bridge.players.get(bridge.userId);
              if (!player || bridge.suspended || !bridge.live) return;
              if (
                player.seatId === station.key ||
                (!player.seatId &&
                  Phaser.Math.Distance.Between(
                    player.x,
                    player.y,
                    station.x,
                    station.y,
                  ) <= 36)
              )
                bridge.interact(station);
              else this.walkTo(station);
            });
          this.add
            .rectangle(station.x, station.y, 2, 2, 0xffc263)
            .setDepth(1101);
        }

        for (let variant = 0; variant < 12; variant++) {
          directions.forEach((direction, index) => {
            const first = (variant * 4 + index) * 6;
            this.anims.create({
              key: `${variant}:${direction}:walk`,
              frames: this.anims.generateFrameNumbers("crew", {
                start: first,
                end: first + 3,
              }),
              frameRate: 9,
              repeat: -1,
            });
            this.anims.create({
              key: `${variant}:${direction}:idle`,
              frames: this.anims.generateFrameNumbers("crew", {
                start: first + 4,
                end: first + 5,
              }),
              frameRate: 1.5,
              repeat: -1,
            });
          });
        }
        this.keys = this.input.keyboard?.addKeys(
          "W,A,S,D,UP,LEFT,DOWN,RIGHT",
        ) as typeof this.keys;
        const interact = () => {
          if (bridge.suspended) return;
          const station = this.findNearby();
          if (station) bridge.interact(station);
        };
        const walkTo = (
          pointer: Phaser.Input.Pointer,
          over: Phaser.GameObjects.GameObject[],
        ) => {
          parent?.focus({ preventScroll: true });
          if (
            bridge.suspended ||
            !bridge.live ||
            bridge.players.get(bridge.userId)?.seatId
          )
            return;
          if (over.some((object) => object.getData("noWalk"))) return;
          const target = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
          const route = this.pathTo(target);
          if (route.length) bridge.setRoute(route);
        };
        const release = () => {
          bridge.clearRoute();
          this.input.keyboard?.resetKeys();
          if (bridge.live) bridge.move({ x: 0, y: 0 });
          this.lastInput = { x: 0, y: 0 };
        };
        this.input.keyboard?.on("keydown-E", interact);
        this.input.on("pointerdown", walkTo);
        parent?.addEventListener("blur", release);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
          this.input.keyboard?.off("keydown-E", interact);
          this.input.off("pointerdown", walkTo);
          parent?.removeEventListener("blur", release);
        });
        bridge.ready();
      }

      private findNearby() {
        const player = bridge.players.get(bridge.userId);
        if (!player || !bridge.live) return null;
        if (player.seatId)
          return (
            this.stations.find((station) => station.key === player.seatId) ??
            null
          );
        let closest: Station | null = null;
        let distance = 36;
        for (const station of this.stations) {
          const next = Phaser.Math.Distance.Between(
            station.x,
            station.y,
            player.x,
            player.y,
          );
          if (next <= distance) {
            closest = station;
            distance = next;
          }
        }
        return closest;
      }

      private canWalk(point: Point) {
        if (
          point.x < this.tileWidth * 2 ||
          point.y < this.tileHeight * 3 ||
          point.x >= this.worldWidth - this.tileWidth * 2 ||
          point.y >= this.worldHeight - this.tileHeight * 3
        )
          return false;
        return !this.collision.some(
          (item) =>
            point.x + 5 > item.x &&
            point.x - 5 < item.x + item.width &&
            point.y + 5 > item.y &&
            point.y - 5 < item.y + item.height,
        );
      }

      private pathTo(target: Point) {
        const current = bridge.players.get(bridge.userId);
        if (!current) return [];
        const step = 8;
        const columns = Math.ceil(this.worldWidth / step);
        const rows = Math.ceil(this.worldHeight / step);
        const key = (x: number, y: number) => `${x}:${y}`;
        const toPoint = (cell: string): Point => {
          const [x, y] = cell.split(":").map(Number);
          return { x: x * step + step / 2, y: y * step + step / 2 };
        };
        const nearest = (origin: Point) => {
          const cx = Phaser.Math.Clamp(
            Math.floor(origin.x / step),
            0,
            columns - 1,
          );
          const cy = Phaser.Math.Clamp(
            Math.floor(origin.y / step),
            0,
            rows - 1,
          );
          const options: { x: number; y: number; distance: number }[] = [];
          for (let y = cy - 3; y <= cy + 3; y++)
            for (let x = cx - 3; x <= cx + 3; x++) {
              if (x < 0 || y < 0 || x >= columns || y >= rows) continue;
              const candidate = toPoint(key(x, y));
              if (this.canWalk(candidate))
                options.push({
                  x,
                  y,
                  distance: Phaser.Math.Distance.Between(
                    origin.x,
                    origin.y,
                    candidate.x,
                    candidate.y,
                  ),
                });
            }
          return options.sort((a, b) => a.distance - b.distance)[0];
        };
        const start = nearest(current),
          finish = nearest(target);
        if (!start || !finish) return [];
        const first = key(start.x, start.y),
          goal = key(finish.x, finish.y);
        const queue = [first];
        const parent = new Map<string, string | null>([[first, null]]);
        for (
          let cursor = 0;
          cursor < queue.length && !parent.has(goal);
          cursor++
        ) {
          const here = queue[cursor];
          const [x, y] = here.split(":").map(Number);
          for (const [dx, dy] of [
            [0, -1],
            [-1, 0],
            [1, 0],
            [0, 1],
          ]) {
            const nextX = x + dx,
              nextY = y + dy;
            const next = key(nextX, nextY);
            if (
              nextX >= 0 &&
              nextY >= 0 &&
              nextX < columns &&
              nextY < rows &&
              !parent.has(next) &&
              this.canWalk(toPoint(next))
            ) {
              parent.set(next, here);
              queue.push(next);
            }
          }
        }
        if (!parent.has(goal)) return [];
        const cells: string[] = [];
        for (let at: string | null = goal; at; at = parent.get(at) ?? null)
          cells.push(at);
        return cells.reverse().map(toPoint);
      }

      private walkTo(station: Station) {
        const route = this.pathTo(station);
        if (route.length) bridge.setRoute(route);
      }

      private updateAvatar(player: Player, now: number, blend: number) {
        let avatar = this.people.get(player.id);
        if (!avatar) {
          avatar = {
            sprite: this.add
              .sprite(player.x, player.y, "crew")
              .setOrigin(0.5, 0.92)
              .setData("noWalk", true),
            label: this.add
              .text(player.x, player.y - 33, avatarName(player), {
                fontFamily: "system-ui, sans-serif",
                fontSize: "10px",
                fontStyle: "bold",
                color: player.id === bridge.userId ? "#ffda92" : "#f5f1ec",
                backgroundColor: "#151924",
                padding: { x: 4, y: 2 },
              })
              .setOrigin(0.5, 1)
              .setDepth(1400),
            dot: this.add
              .circle(player.x, player.y - 40, 2.5, statusColors[player.status])
              .setStrokeStyle(1, 0x181f2c)
              .setDepth(1401),
            beacon: this.add
              .text(player.x, player.y, "!", {
                fontFamily: "monospace",
                fontSize: "14px",
                fontStyle: "bold",
                color: "#1b1307",
                backgroundColor: "#ffc263",
                padding: { x: 5, y: 1 },
              })
              .setOrigin(0.5, 1)
              .setDepth(1402)
              .setVisible(false),
            bubble: this.add
              .text(player.x, player.y, "", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#f5f0e7",
                backgroundColor: "#25313f",
                wordWrap: { width: 130 },
                padding: { x: 5, y: 4 },
              })
              .setOrigin(0.5, 1)
              .setDepth(1403)
              .setVisible(false),
            lastMoving: 0,
          };
          this.people.set(player.id, avatar);
          if (player.id !== bridge.userId) {
            avatar.sprite
              .setInteractive({ useHandCursor: true })
              .on("pointerdown", () => bridge.direct(player.id));
          }
        }
        const changedSeat = avatar.lastPose?.seatId !== player.seatId;
        if (avatar.lastPose !== player) {
          if (player.moving) avatar.lastMoving = now;
          else avatar.lastMoving = 0;
          avatar.lastPose = player;
        }
        const { sprite, dot, label } = avatar;
        const x = changedSeat
          ? player.x
          : Phaser.Math.Linear(sprite.x, player.x, blend);
        const y = changedSeat
          ? player.y
          : Phaser.Math.Linear(sprite.y, player.y, blend);
        sprite.setPosition(x, y).setDepth(y + (player.seatId ? 4 : 0));
        if (player.seatId) {
          const frame = player.variant + (player.direction === "down" ? 12 : 0);
          if (
            sprite.texture.key !== "crew-seated" ||
            Number(sprite.frame.name) !== frame
          )
            sprite.stop().setTexture("crew-seated", frame);
        } else {
          sprite.play(
            `${player.variant}:${player.direction}:${avatar.lastMoving && now - avatar.lastMoving < 160 ? "walk" : "idle"}`,
            true,
          );
        }
        label
          .setText(avatarName(player))
          .setPosition(
            Math.round(x),
            Math.round(y) - (player.seatId ? 26 : 32),
          );
        dot
          .setFillStyle(statusColors[player.status])
          .setPosition(
            Math.round(x - label.width / 2 - 4),
            Math.round(y) - (player.seatId ? 33 : 39),
          );
        const labelTop = label.y - label.height;
        const hasBeacon = bridge.beacons.has(player.id);
        const reducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        const lift = reducedMotion ? 0 : Math.round(2 * Math.sin(now / 160));
        avatar.beacon
          .setVisible(hasBeacon)
          .setPosition(Math.round(x), labelTop - 4 - lift);
        const speech = bridge.bubbles.get(player.id);
        if (speech && speech.until > Date.now()) {
          if (avatar.bubble.text !== speech.text)
            avatar.bubble.setText(speech.text);
          avatar.bubble
            .setPosition(Math.round(x), labelTop - (hasBeacon ? 24 : 5))
            .setVisible(true);
        } else {
          avatar.bubble.setVisible(false);
          if (speech) bridge.bubbles.delete(player.id);
        }
      }

      update(now: number, delta: number) {
        if (!this.worldWidth) return;
        if (bridge.destination) {
          const station = this.stations.find(
            (item) => item.key === bridge.destination,
          );
          if (station && bridge.live && !bridge.suspended) this.walkTo(station);
          bridge.destination = undefined;
        }
        const camera = this.cameras.main;
        const viewport = `${camera.width}:${camera.height}:${bridge.view}:${bridge.zoom}`;
        if (this.previousViewport !== viewport) {
          this.previousViewport = viewport;
          const fit = Math.min(
            camera.width / this.worldWidth,
            camera.height / this.worldHeight,
          );
          const cover = Math.max(
            camera.width / this.worldWidth,
            camera.height / this.worldHeight,
          );
          camera.setZoom(
            bridge.view === "follow"
              ? Math.max(cover, fit * 1.25) * bridge.zoom
              : fit,
          );
          if (bridge.view === "overview")
            camera.centerOn(this.worldWidth / 2, this.worldHeight / 2);
        }
        const active = (
          key: string,
          alternative: string,
          direction: Direction,
        ) =>
          !bridge.suspended &&
          Boolean(
            this.keys?.[key]?.isDown ||
            this.keys?.[alternative]?.isDown ||
            bridge.held.has(direction),
          );
        if (bridge.live && now - this.lastSent >= 50) {
          let input = {
            x:
              Number(active("D", "RIGHT", "right")) -
              Number(active("A", "LEFT", "left")),
            y:
              Number(active("S", "DOWN", "down")) -
              Number(active("W", "UP", "up")),
          };
          if (input.x || input.y) bridge.clearRoute();
          else if (bridge.players.has(bridge.userId))
            input = bridge.routeDirection(bridge.players.get(bridge.userId)!);
          if (input.x || input.y || this.lastInput.x || this.lastInput.y) {
            this.lastSent = now;
            this.lastInput = input;
            bridge.move(input);
          }
        }
        for (const [id, avatar] of this.people) {
          const player = bridge.players.get(id);
          if (!player || player.x < 0) {
            avatar.sprite.destroy();
            avatar.label.destroy();
            avatar.dot.destroy();
            avatar.beacon.destroy();
            avatar.bubble.destroy();
            this.people.delete(id);
          }
        }
        for (const player of bridge.players.values()) {
          if (player.x >= 0)
            this.updateAvatar(player, now, 1 - Math.exp(-delta / 34));
        }
        const own = this.people.get(bridge.userId)?.sprite;
        if (own && bridge.view === "follow") camera.centerOn(own.x, own.y);

        const nearby = this.findNearby();
        if (nearby?.key !== this.nearbyKey) {
          this.nearbyKey = nearby?.key;
          bridge.nearby(nearby);
        }
      }
    }

    let game: Phaser.Game | undefined;
    const initialize = requestAnimationFrame(() => {
      game = new Phaser.Game({
        type: Phaser.CANVAS,
        parent,
        backgroundColor: "#101218",
        pixelArt: true,
        roundPixels: true,
        banner: false,
        scale: {
          mode: Phaser.Scale.RESIZE,
          width: parent.clientWidth,
          height: parent.clientHeight,
        },
        input: { keyboard: { target: parent, capture: [37, 38, 39, 40] } },
        scene: Office,
      });
    });
    return () => {
      cancelAnimationFrame(initialize);
      game?.destroy(true);
    };
  }, [bridge]);

  return (
    <div
      tabIndex={0}
      ref={container}
      className={styles.canvas}
      aria-label="Interactive office. Use WASD or arrow keys to move and E to use the nearest workstation."
    />
  );
}
