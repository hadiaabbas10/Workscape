import { Injectable } from "@nestjs/common";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Role } from "../database/entities";

export interface Point {
  x: number;
  y: number;
}
export const MANAGEMENT_HQ = "Management HQ";
export const EXECUTIVE_DESK = "desk-executive";
export const ARCHIVED_MEETING_ROOM = "Orion meeting";
interface MapObject extends Point {
  name: string;
  width: number;
  height: number;
  properties?: { name: string; value: unknown }[];
}
interface TiledMap {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: { name: string; objects?: MapObject[] }[];
}
const RADIUS = 5;
const SPEED = 139;

@Injectable()
export class OfficeMap {
  private readonly map = JSON.parse(
    readFileSync(
      process.env.OFFICE_MAP_PATH ||
        resolve(__dirname, "../../../frontend/public/office/office.json"),
      "utf8",
    ),
  ) as TiledMap;
  private readonly solid = this.layer("Collision");
  private readonly rooms = this.layer("Rooms");
  private readonly spawnPoints = this.layer("Spawn");
  private readonly stations = this.layer("Stations");
  private readonly seats =
    this.map.layers.find((layer) => layer.name === "Seats")?.objects ?? [];

  get dimensions() {
    return {
      width: this.map.width * this.map.tilewidth,
      height: this.map.height * this.map.tileheight,
    };
  }

  workstation(id: string) {
    const anchor = this.seats.find((seat) => seat.name === id);
    const station = this.stations.find((entry) =>
      entry.properties?.some(
        (property) => property.name === "key" && property.value === id,
      ),
    );
    if (!anchor || !station) return;
    const x = anchor.properties?.find(
      (property) => property.name === "standX",
    )?.value;
    const y = anchor.properties?.find(
      (property) => property.name === "standY",
    )?.value;
    if (typeof x !== "number" || typeof y !== "number") return;
    const direction =
      anchor.properties?.find((property) => property.name === "facing")
        ?.value === "down"
        ? "down"
        : "up";
    return {
      anchor: { x: anchor.x, y: anchor.y },
      exit: { x, y },
      station,
      direction,
    } as const;
  }

  private layer(name: string) {
    const entries = this.map.layers.find(
      (layer) => layer.name === name,
    )?.objects;
    if (!entries?.length)
      throw new Error(`Office map is missing ${name} objects.`);
    return entries;
  }

  roomAt(point: Point) {
    return (
      this.rooms.find(
        (room) =>
          point.x >= room.x &&
          point.x < room.x + room.width &&
          point.y >= room.y &&
          point.y < room.y + room.height,
      )?.name ?? "Central hall"
    );
  }

  isRestricted(name: string) {
    return this.rooms.some(
      (room) => room.name === name && this.restricted(room),
    );
  }

  private restricted(room: MapObject) {
    return room.properties?.some(
      (p) => p.name === "restricted" && p.value === true,
    );
  }

  canStand(
    point: Point,
    role: Role,
    permit?: (room: string, restricted: boolean) => boolean,
  ) {
    if (
      point.x < 2 * this.map.tilewidth ||
      point.y < 3 * this.map.tileheight ||
      point.x >= (this.map.width - 2) * this.map.tilewidth ||
      point.y >= (this.map.height - 3) * this.map.tileheight
    )
      return false;
    const intersects = (rect: MapObject) =>
      point.x + RADIUS > rect.x &&
      point.x - RADIUS < rect.x + rect.width &&
      point.y + RADIUS > rect.y &&
      point.y - RADIUS < rect.y + rect.height;
    if (this.solid.some(intersects)) return false;
    if (permit)
      return !this.rooms.some(
        (room) =>
          intersects(room) &&
          !permit(room.name, this.restricted(room) === true),
      );
    return !this.rooms.some(
      (room) =>
        this.restricted(room) &&
        intersects(room) &&
        room.name !== MANAGEMENT_HQ &&
        role !== Role.Administrator,
    );
  }

  spawn(occupied: Point[], role: Role): Point {
    const point =
      this.spawnPoints.find(
        (candidate) =>
          this.canStand(candidate, role) &&
          occupied.every(
            (other) =>
              Math.hypot(other.x - candidate.x, other.y - candidate.y) > 15,
          ),
      ) ?? this.spawnPoints[0];
    return { x: point.x, y: point.y };
  }

  step(
    point: Point,
    direction: Point,
    seconds: number,
    role: Role,
    permit?: (room: string, restricted: boolean) => boolean,
  ): Point {
    const magnitude = Math.hypot(direction.x, direction.y);
    if (!magnitude) return point;
    const distance = (SPEED * Math.min(seconds, 0.052)) / Math.max(1, magnitude);
    const next = { x: point.x + direction.x * distance, y: point.y };
    if (!this.canStand(next, role, permit)) next.x = point.x;
    next.y += direction.y * distance;
    if (!this.canStand(next, role, permit)) next.y = point.y;
    return next;
  }
}
