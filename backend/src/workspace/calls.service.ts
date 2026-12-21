import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { DataSource } from "typeorm";
import { Role } from "../database/entities";
import type { AuthContext } from "../identity/session";
import { PresenceService } from "./presence.service";
import type { CallCommandDto, CallSignalDto } from "./calls.dto";

type Peer = {
  socket: string;
  auth: AuthContext;
  name: string;
  avatar: number;
  mic: boolean;
  camera: boolean;
  sharing: boolean;
  avatarOnly?: boolean;
};
type Call = {
  id: string;
  workspaceId: number;
  title: string;
  room?: string;
  channel?: string;
  invitee?: number;
  meetingId?: number;
  meetingParticipants?: number[];
  invitedSocket?: string;
  expires: number;
  members: Map<number, Peer>;
};
type Send = (socket: string, event: string, payload: unknown) => void;
const fail = (error: string) => ({ ok: false as const, error });

@Injectable()
export class CallsService {
  private readonly rooms = new Map<string, Call>();
  private readonly calls = new Map<string, Call>();
  private readonly bySocket = new Map<string, Call>();
  constructor(private readonly presence: PresenceService, private readonly db: DataSource) {}

  async command(
    peer: Peer,
    request: CallCommandDto,
    send: Send,
    lookup: (userId: number) => Promise<Peer | undefined>,
  ) {
    if (request.action === "leave") {
      this.leave(peer.socket, send);
      return { ok: true };
    }
    if (request.action === "invite") {
      if (!request.userId || request.userId === peer.auth.userId)
        return fail("Choose an online coworker.");
      const target = await lookup(request.userId);
      if (!target) {
        const avatar = peer.auth.demo
          ? this.presence.live(peer.auth.workspaceId).find(
              (player) => player.id === request.userId && player.automated,
            )
          : undefined;
        if (!avatar) return fail("That coworker is offline.");
        if ([...this.calls.values()].some((active) => active.members.has(avatar.id)))
          return fail("That simulated coworker is already in a call.");
        if (this.busy(peer)) return fail("You already have an active call in another tab. Return to or leave that call first.");
        const call = this.create(peer, "Demo coworker call");
        call.invitee = avatar.id;
        call.members.set(avatar.id, {
          socket: `avatar:${avatar.id}`,
          auth: {
            workspaceId: peer.auth.workspaceId,
            userId: avatar.id,
            role: Role.Employee,
            sessionId: "demo-avatar-only",
            demo: true,
            automated: true,
          },
          name: avatar.name,
          avatar: avatar.variant,
          mic: false,
          camera: false,
          sharing: false,
          avatarOnly: true,
        });
        this.publish(call, send);
        return { ok: true, state: this.view(call) };
      }
      if (this.busy(peer) || this.busy(target))
        return fail("A participant is already in a call.");
      const call = this.create(peer, "Direct call");
      call.invitee = target.auth.userId;
      call.invitedSocket = target.socket;
      call.expires = Date.now() + 30000;
      send(target.socket, "call:invite", {
        id: call.id,
        caller: peer.name,
        callerId: peer.auth.userId,
      });
      return { ok: true, state: this.view(call) };
    }
    if (request.action === "join") {
      let location: { room: string; channel: string } | null;
      let meetingId: number | undefined;
      let meetingParticipants: number[] | undefined;
      let title: string;
      if (request.meetingId) {
        const rows = (await this.db.query(
          `SELECT b.title,b.private,r.map_room AS room,
             ARRAY(SELECT user_id FROM booking_participants WHERE booking_id=b.id) AS participants
           FROM bookings b JOIN meeting_rooms r ON r.id=b.room_id
           WHERE b.id=$1 AND r.workspace_id=$2 AND b.cancelled_at IS NULL
             AND b.start_at<=now() AND b.end_at>now()`,
          [request.meetingId, peer.auth.workspaceId],
        )) as { title: string; private: boolean; room: string; participants: number[] }[];
        const booked = rows[0];
        if (!booked || !booked.participants.includes(peer.auth.userId))
          return fail("You are not invited to this ongoing meeting.");
        meetingId = request.meetingId;
        meetingParticipants = booked.participants;
        title = booked.title;
        location = { room: booked.room, channel: `meeting:${meetingId}` };
      } else {
        location = this.location(peer.auth);
        if (!location) return fail("Select an ongoing meeting or enter an authorized meeting room.");
        title = location.room;
      }
      const key = peer.auth.workspaceId + ":" + location.channel;
      const existing = this.rooms.get(key);
      const active = this.activeFor(peer.auth.workspaceId, peer.auth.userId);
      if (active) {
        const member = active.members.get(peer.auth.userId);
        if (member && member.socket !== peer.socket) {
          this.bySocket.delete(member.socket);
          active.members.set(peer.auth.userId, peer);
          this.bySocket.set(peer.socket, active);
          this.publish(active, send);
        }
        return { ok: true, state: this.view(active) };
      }
      if (existing && !existing.members.has(peer.auth.userId) && [...existing.members.values()].filter((member) => !member.avatarOnly).length >= 4)
        return fail("This meeting already has four participants.");
      const call = existing ?? this.create(peer, title, location);
      call.meetingId = meetingId;
      call.meetingParticipants = meetingParticipants;
      if (existing?.members.has(peer.auth.userId)) return { ok: true, state: this.view(call) };
      if (!existing && meetingParticipants && peer.auth.demo) {
        for (const avatar of this.presence.live(peer.auth.workspaceId)) {
          if (!avatar.automated || !meetingParticipants.includes(avatar.id) || call.members.has(avatar.id)) continue;
          if ([...this.calls.values()].some((active) => active !== call && active.members.has(avatar.id))) continue;
          call.members.set(avatar.id, {
            socket: `avatar:${avatar.id}`,
            auth: {
              workspaceId: peer.auth.workspaceId,
              userId: avatar.id,
              role: Role.Employee,
              sessionId: "demo-avatar-only",
              demo: true,
              automated: true,
            },
            name: avatar.name,
            avatar: avatar.variant,
            mic: false,
            camera: false,
            sharing: false,
            avatarOnly: true,
          });
        }
      }
      if ([...call.members.values()].filter((member) => !member.avatarOnly).length >= 4)
        return fail("This meeting already has four participants.");
      this.add(call, peer);
      this.publish(call, send);
      return { ok: true, state: this.view(call) };
    }
    if (request.action === "start") {
      if (this.busy(peer)) return fail("You already have an active call in another tab. Return to or leave that call first.");
      const call = this.create(peer, "Instant meeting");
      return { ok: true, state: this.view(call) };
    }
    const call = request.id ? this.calls.get(request.id) : undefined;
    if (!call || call.workspaceId !== peer.auth.workspaceId)
      return fail("This call is no longer available.");
    if (request.action === "accept" || request.action === "decline") {
      if (
        call.invitee !== peer.auth.userId ||
        call.room ||
        call.members.size !== 1 ||
        Date.now() > call.expires
      )
        return fail("This invitation is no longer available.");
      if (request.action === "decline") {
        this.end(call, send, "Call declined.");
        return { ok: true };
      }
      if (this.busy(peer)) return fail("Leave your current call first.");
      this.add(call, peer);
      this.publish(call, send);
      return { ok: true, state: this.view(call) };
    }
    const active = call.members.get(peer.auth.userId);
    if (active?.socket !== peer.socket || !this.authorized(call, peer.auth))
      return fail("Join the call first.");
    active.mic = request.mic ?? active.mic;
    active.camera = request.camera ?? active.camera;
    active.sharing = request.sharing ?? active.sharing;
    this.publish(call, send);
    return { ok: true };
  }

  signal(peer: Peer, input: CallSignalDto, send: Send) {
    const call = this.bySocket.get(peer.socket);
    const remote = call?.members.get(input.to);
    if (
      !call ||
      call.id !== input.id ||
      !remote ||
      remote.socket === peer.socket ||
      !this.authorized(call, peer.auth) ||
      !this.authorized(call, remote.auth)
    )
      return fail("Call participant required.");
    if (input.kind !== "ice" && !/^v=0\r?\n/.test(input.value))
      return fail("Invalid session description.");
    if (input.kind === "ice") {
      try {
        const ice: unknown = JSON.parse(input.value);
        if (
          !ice ||
          typeof ice !== "object" ||
          !("candidate" in ice) ||
          typeof ice.candidate !== "string" ||
          !/^candidate:/.test(ice.candidate) ||
          ice.candidate.length > 1000
        )
          return fail("Invalid connection candidate.");
      } catch {
        return fail("Invalid connection candidate.");
      }
    }
    send(remote.socket, "call:signal", {
      id: call.id,
      from: peer.auth.userId,
      kind: input.kind,
      value: input.value,
    });
    return { ok: true };
  }

  location(auth: AuthContext) {
    const room = this.presence
      .live(auth.workspaceId)
      .find((user) => user.id === auth.userId && !user.automated)?.room;
    if (!room?.endsWith(" meeting")) return null;
    const channel = this.presence.roomChannel(auth, room);
    return channel ? { room, channel } : null;
  }
  private authorized(call: Call, auth: AuthContext) {
    return (
      call.workspaceId === auth.workspaceId &&
      (call.meetingParticipants
        ? call.meetingParticipants.includes(auth.userId)
        : !call.room || this.location(auth)?.channel === call.channel)
    );
  }
  private create(
    peer: Peer,
    title: string,
    location?: { room: string; channel: string },
  ) {
    const call: Call = {
      id: randomUUID(),
      workspaceId: peer.auth.workspaceId,
      title,
      expires: 0,
      members: new Map(),
      ...location,
    };
    this.calls.set(call.id, call);
    if (location)
      this.rooms.set(call.workspaceId + ":" + location.channel, call);
    this.add(call, peer);
    return call;
  }
  private busy(peer: Peer) {
    return [...this.calls.values()].some(
      (call) =>
        call.workspaceId === peer.auth.workspaceId &&
        call.members.has(peer.auth.userId),
    );
  }
  private activeFor(workspaceId: number, userId: number) {
    return [...this.calls.values()].find(
      (call) => call.workspaceId === workspaceId && call.members.has(userId),
    );
  }
  private add(call: Call, peer: Peer) {
    call.members.set(peer.auth.userId, peer);
    this.bySocket.set(peer.socket, call);
  }
  private view(call: Call) {
    return {
      id: call.id,
      title: call.title,
      room: call.room,
      meetingId: call.meetingId,
      invited: call.invitee ?? null,
      participants: [...call.members.values()].map(
        ({ auth, name, avatar, mic, camera, sharing, avatarOnly }) => ({
          id: auth.userId,
          name,
          avatar,
          mic,
          camera,
          sharing,
          avatarOnly: avatarOnly ?? false,
        }),
      ),
    };
  }
  private publish(call: Call, send: Send) {
    const state = this.view(call);
    for (const peer of call.members.values())
      send(peer.socket, "call:state", state);
  }
  leave(socket: string, send: Send) {
    const call = this.bySocket.get(socket);
    if (!call) return;
    this.bySocket.delete(socket);
    for (const [id, peer] of call.members)
      if (peer.socket === socket) call.members.delete(id);
    if (!call.room || !call.members.size || ![...call.members.values()].some((member) => !member.avatarOnly))
      this.end(call, send, "Call ended.");
    else this.publish(call, send);
  }
  recheck(socket: string, auth: AuthContext, send: Send) {
    const call = this.bySocket.get(socket);
    if (call && !this.authorized(call, auth)) {
      this.leave(socket, send);
      send(socket, "call:ended", {
        id: call.id,
        reason: "You left the meeting room.",
      });
    }
  }
  expire(send: Send) {
    for (const call of this.calls.values())
      if (!call.room && call.members.size === 1 && Date.now() > call.expires)
        this.end(call, send, "No answer.");
  }
  private end(call: Call, send: Send, reason: string) {
    if (call.invitedSocket)
      send(call.invitedSocket, "call:ended", { id: call.id, reason });
    for (const peer of call.members.values()) {
      this.bySocket.delete(peer.socket);
      send(peer.socket, "call:ended", { id: call.id, reason });
    }
    if (call.room) this.rooms.delete(call.workspaceId + ":" + call.channel);
    this.calls.delete(call.id);
  }
}
