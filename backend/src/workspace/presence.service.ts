import { Injectable } from "@nestjs/common";
import type { AuthContext } from "../identity/session";
import { EXECUTIVE_DESK, OfficeMap, Point } from "./office-map";
import type { Availability } from "./workspace.dto";
import { OfficePolicies } from "./office-policies";

type Direction = "down" | "left" | "right" | "up";
export function canProvideHelp(status: Player["status"] | undefined) {
  return status === "available" || status === "working";
}
export interface Identity {
  name: string;
  simulated: boolean;
  variant?: number;
}
export interface Player extends Identity, Point {
  id: number;
  workspaceId: number;
  direction: Direction;
  moving: boolean;
  status: Availability | "meeting";
  room: string;
  variant: number;
  seatId: string | null;
  automated?: boolean;
  executive?: boolean;
  focusing?: boolean;
}
interface PresenceEntry {
  player: Player;
  sockets: Set<string>;
  lastMove: number;
  lastActivity: number;
  offlineSince: number;
}

@Injectable()
export class PresenceService {
  private readonly entries = new Map<string, PresenceEntry>();
  constructor(
    private readonly office: OfficeMap,
    private readonly policies: OfficePolicies = new OfficePolicies(),
  ) {}

  private key(auth: AuthContext) {
    return `${auth.workspaceId}:${auth.userId}`;
  }

  live(workspaceId: number) {
    return Array.from(this.entries.values())
      .filter(
        (entry) =>
          entry.player.workspaceId === workspaceId && entry.sockets.size,
      )
      .map((entry) => entry.player);
  }

  join(auth: AuthContext, identity: Identity, socketId: string) {
    const key = this.key(auth);
    let entry = this.entries.get(key);
    if (!entry) {
      const spawn = this.office.spawn(this.live(auth.workspaceId), auth.role);
      entry = {
        player: {
          ...identity,
          ...spawn,
          id: auth.userId,
          workspaceId: auth.workspaceId,
          variant: identity.variant ?? 0,
          room: this.office.roomAt(spawn),
          status: "available",
          direction: "down",
          moving: false,
          seatId: null,
        },
        sockets: new Set(),
        lastMove: 0,
        lastActivity: Date.now(),
        offlineSince: 0,
      };
      this.entries.set(key, entry);
    }
    entry.player = {
      ...entry.player,
      name: identity.name,
      variant: identity.variant ?? entry.player.variant,
    };
    if (!auth.automated && entry.player.automated) {
      if (entry.player.seatId) this.releaseSeat(auth, entry);
      entry.sockets.delete(`agent:${auth.userId}`);
    }
    entry.player.automated = Boolean(auth.automated);
    entry.player.executive = Boolean(auth.executive);
    const wasOffline = !entry.sockets.size;
    entry.sockets.add(socketId);
    entry.offlineSince = 0;
    entry.lastActivity = Date.now();
    entry.player.status = this.effectiveStatus(entry);
    this.relocateIfRestricted(auth);
    return { player: entry.player, wasOffline };
  }

  leave(auth: AuthContext, socketId: string) {
    const entry = this.entries.get(this.key(auth));
    if (!entry?.sockets.has(socketId)) return;
    const released =
      entry.sockets.values().next().value === socketId && entry.player.seatId
        ? this.releaseSeat(auth, entry)
        : undefined;
    entry.sockets.delete(socketId);
    const offline = !entry.sockets.size;
    if (offline) {
      entry.offlineSince = Date.now();
      entry.player.moving = false;
    }
    return { offline, released };
  }

  prune() {
    for (const [key, entry] of this.entries) {
      if (!entry.sockets.size && Date.now() - entry.offlineSince > 60_000)
        this.entries.delete(key);
    }
  }

  private effectiveStatus(
    entry: PresenceEntry,
    now = Date.now(),
  ): Player["status"] {
    entry.player.focusing = this.policies.inFocus(
      entry.player.workspaceId,
      entry.player.id,
    );
    if (entry.player.focusing) return "focus";
    if (entry.player.room.endsWith(" meeting")) return "meeting";
    if (entry.player.room === "Café") return "break";
    if (entry.player.seatId) return "working";
    if (now - entry.lastActivity >= 5 * 60_000) return "away";
    return "available";
  }

  refreshStatus(workspaceId: number, id: number) {
    const entry = this.entries.get(`${workspaceId}:${id}`);
    if (!entry?.sockets.size) return;
    const status = this.effectiveStatus(entry);
    entry.player = { ...entry.player, status };
    return entry.player;
  }

  canEnter(auth: AuthContext, room: string) {
    return this.policies.canEnter(auth, room, this.office.isRestricted(room));
  }

  roomChannel(auth: AuthContext, room: string) {
    const active = this.policies.meeting(auth.workspaceId, room);
    if (!this.canEnter(auth, room)) return null;
    return active?.private ? `meeting:${active.id}` : `room:${room}`;
  }

  private permit(auth: AuthContext) {
    return (room: string, restricted: boolean) =>
      this.policies.canEnter(auth, room, restricted);
  }

  relocateIfRestricted(auth: AuthContext) {
    const entry = this.entries.get(this.key(auth));
    if (!entry) return;
    if (entry.player.seatId) {
      const seat = this.office.workstation(entry.player.seatId);
      if (
        seat &&
        this.office.canStand(seat.exit, auth.role, this.permit(auth)) &&
        this.canEnter(auth, entry.player.room) &&
        (entry.player.seatId !== EXECUTIVE_DESK || auth.executive)
      )
        return;
      return this.releaseSeat(auth, entry);
    }
    if (this.office.canStand(entry.player, auth.role, this.permit(auth)))
      return;
    const spawn = this.office.spawn(this.live(auth.workspaceId), auth.role);
    const priorRoom = entry.player.room;
    entry.player = {
      ...entry.player,
      ...spawn,
      room: this.office.roomAt(spawn),
      moving: false,
    };
    entry.player.status = this.effectiveStatus(entry);
    return { player: entry.player, priorRoom };
  }

  move(
    auth: AuthContext,
    socketId: string,
    input: Point,
    now: number,
    maxSeconds = Infinity,
  ) {
    const entry = this.entries.get(this.key(auth));
    if (
      !entry ||
      entry.player.seatId ||
      entry.sockets.values().next().value !== socketId ||
      now - entry.lastMove < 34
    )
      return;
    const elapsed = Math.min(
      maxSeconds,
      entry.lastMove ? (now - entry.lastMove) / 1000 : 0.05,
    );
    entry.lastMove = now;
    const before = entry.player;
    const position = this.office.step(
      before,
      input,
      elapsed,
      auth.role,
      this.permit(auth),
    );
    const direction =
      input.x !== 0
        ? input.x < 0
          ? "left"
          : "right"
        : input.y !== 0
          ? input.y < 0
            ? "up"
            : "down"
          : before.direction;
    entry.player = {
      ...before,
      ...position,
      direction,
      moving: position.x !== before.x || position.y !== before.y,
      room: this.office.roomAt(position),
    };
    if (entry.player.moving) entry.lastActivity = Date.now();
    entry.player.status = this.effectiveStatus(entry);
    return {
      player: entry.player,
      priorRoom: before.room,
      statusChanged: before.status !== entry.player.status,
    };
  }

  walkAgent(auth: AuthContext, socketId: string, target: Point, now: number) {
    const player = this.entries.get(this.key(auth))?.player;
    if (!auth.automated || !player?.automated) return;
    const x = target.x - player.x,
      y = target.y - player.y;
    return this.move(auth, socketId, { x, y }, now, Math.hypot(x, y) / 139);
  }

  changeSeat(
    auth: AuthContext,
    socketId: string,
    deskId: string,
    action: "sit" | "stand",
  ) {
    const entry = this.entries.get(this.key(auth));
    if (!entry || entry.sockets.values().next().value !== socketId) {
      return { error: "Use the tab that controls your avatar." };
    }
    const priorRoom = entry.player.room;
    if (entry.player.seatId === deskId && action === "stand") {
      entry.lastActivity = Date.now();
      return this.releaseSeat(auth, entry);
    }
    if (action === "stand")
      return { error: "You are not seated at this workstation." };
    if (deskId === EXECUTIVE_DESK && !auth.executive)
      return {
        error:
          "This executive workstation is reserved for the Head of Workscape.",
      };
    if (entry.player.seatId === deskId)
      return { player: entry.player, priorRoom };
    if (entry.player.seatId)
      return { error: "Stand up before switching workstations." };

    const seat = this.office.workstation(deskId);
    if (
      !seat ||
      priorRoom !== this.office.roomAt(seat.anchor) ||
      !this.office.canStand(seat.exit, auth.role, this.permit(auth)) ||
      Math.hypot(
        entry.player.x - seat.station.x,
        entry.player.y - seat.station.y,
      ) > 36
    ) {
      return { error: "Move closer to the workstation before sitting." };
    }
    if (
      this.live(auth.workspaceId).some((player) => player.seatId === deskId)
    ) {
      return { error: "This workstation is occupied." };
    }
    entry.player = {
      ...entry.player,
      ...seat.anchor,
      direction: "up",
      moving: false,
      seatId: deskId,
    };
    entry.lastActivity = Date.now();
    entry.player.status = this.effectiveStatus(entry);
    return { player: entry.player, priorRoom };
  }

  private releaseSeat(auth: AuthContext, entry: PresenceEntry) {
    const seat = entry.player.seatId
      ? this.office.workstation(entry.player.seatId)
      : undefined;
    const exit =
      seat && this.office.canStand(seat.exit, auth.role, this.permit(auth))
        ? seat.exit
        : this.office.spawn(this.live(auth.workspaceId), auth.role);
    const priorRoom = entry.player.room;
    entry.player = {
      ...entry.player,
      ...exit,
      room: this.office.roomAt(exit),
      moving: false,
      seatId: null,
    };
    entry.player.status = this.effectiveStatus(entry);
    entry.lastMove = 0;
    return { player: entry.player, priorRoom };
  }

  interact(auth: AuthContext, now = Date.now()) {
    const entry = this.entries.get(this.key(auth));
    if (!entry?.sockets.size) return;
    entry.lastActivity = now;
    return this.updateStatus(entry, now);
  }

  private updateStatus(entry: PresenceEntry, now: number) {
    const status = this.effectiveStatus(entry, now);
    if (entry.player.status === status) return;
    entry.player = { ...entry.player, status };
    return entry.player;
  }

  sweepStatuses(now = Date.now()) {
    return Array.from(this.entries.values()).flatMap((entry) => {
      if (!entry.sockets.size) return [];
      const updated = this.updateStatus(entry, now);
      return updated ? [updated] : [];
    });
  }

  isQuiet(workspaceId: number, userId: number) {
    const entry = this.entries.get(`${workspaceId}:${userId}`);
    return (
      this.policies.inFocus(workspaceId, userId) ||
      entry?.player.status === "break"
    );
  }

  canObserve(viewer: AuthContext, player: Player) {
    return this.canEnter(viewer, player.room);
  }

  isRestrictedRoom(room: string) {
    return this.office.isRestricted(room);
  }

  profileChanged(id: number, variant: number, name: string) {
    const online: Player[] = [];
    for (const entry of this.entries.values()) {
      if (entry.player.id !== id) continue;
      entry.player = { ...entry.player, variant, name };
      if (entry.sockets.size) online.push(entry.player);
    }
    return online;
  }
}
