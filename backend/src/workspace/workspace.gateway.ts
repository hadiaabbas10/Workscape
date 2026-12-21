import { OnModuleDestroy, ValidationPipe } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from "@nestjs/websockets";
import { performance } from "node:perf_hooks";
import { Namespace, Socket } from "socket.io";
import { Repository } from "typeorm";
import { User } from "../database/entities";
import { AuthContext, SessionAccess } from "../identity/session";
import { PresenceService, Player } from "./presence.service";
import { RealtimeEvent, RealtimeEvents } from "./realtime-events";
import { ArcadeService } from "./arcade.service";
import { CallsService } from "./calls.service";
import { CallCommandDto, CallSignalDto } from "./calls.dto";
import {
  ActivityDto,
  ArcadeDto,
  ArcadeMoveDto,
  JoinWorkspaceDto,
  MovementDto,
  WorkstationSeatDto,
} from "./workspace.dto";

type Client = Socket & {
  data: {
    auth?: AuthContext;
    joined?: boolean;
    joining?: boolean;
    callRate?: { start: number; count: number };
  };
};
const origin = () => process.env.FRONTEND_ORIGIN ?? "http://localhost:3000";
const workspaceRoom = (id: number) => `workspace:${id}`;
const officeRoom = (id: number, room: string) => `office:${id}:${room}`;

@WebSocketGateway({
  namespace: "/workspace",
  path: "/api/socket.io",
  maxHttpBufferSize: 65536,
  pingInterval: 8000,
  pingTimeout: 5000,
  cors: {
    credentials: true,
    origin: (incoming, done) => done(null, incoming === origin()),
  },
  allowRequest: (request, done) =>
    done(null, request.headers.origin === origin()),
})
export class WorkspaceGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleDestroy
{
  private server!: Namespace;
  private sweep?: ReturnType<typeof setInterval>;
  private detachEvents?: () => void;
  private checking = false;
  private readonly validation = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    forbidUnknownValues: true,
  });

  constructor(
    private readonly sessions: SessionAccess,
    private readonly presence: PresenceService,
    private readonly events: RealtimeEvents,
    private readonly arcade: ArcadeService,
    private readonly calls: CallsService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  afterInit(server: Namespace) {
    this.server = server;
    server.use((socket: Client, next) => {
      void this.sessions
        .authenticate(socket.handshake.headers)
        .then((auth) => {
          socket.data.auth = auth;
          next();
        })
        .catch(() => next(new Error("Sign in to join the office.")));
    });
    this.sweep = setInterval(() => void this.revalidate(), 4000);
    this.sweep.unref();
    this.detachEvents = this.events.attach(
      (event) => void this.deliver(event),
      (id, variant, name) => {
        for (const player of this.presence.profileChanged(id, variant, name))
          this.publish(player, "presence:updated");
      },
      (player, priorRoom, offline) => {
        if (offline)
          this.server
            .to(workspaceRoom(player.workspaceId))
            .emit("player:left", player.id);
        else if (priorRoom && priorRoom !== player.room)
          this.publishRoom(player, priorRoom);
        else
          this.publish(
            player,
            player.moving ? "player:moved" : "presence:updated",
          );
      },
    );
  }

  onModuleDestroy() {
    if (this.sweep) clearInterval(this.sweep);
    this.detachEvents?.();
  }

  private async deliver({ audience, name, payload }: RealtimeEvent) {
    const ids =
      this.server.adapter.rooms.get(workspaceRoom(audience.workspaceId)) ?? [];
    await Promise.all(
      Array.from(ids, async (id) => {
        const client = this.server.sockets.get(id) as Client | undefined;
        const auth = client?.data.auth;
        if (!client?.data.joined || !auth) return;
        if ("userIds" in audience && !audience.userIds.includes(auth.userId))
          return;
        if (
          "room" in audience &&
          !client.rooms.has(officeRoom(auth.workspaceId, audience.room))
        )
          return;
        try {
          const active = await this.sessions.activeContext(
            auth.sessionId,
            auth.userId,
          );
          if (!client.connected || active.workspaceId !== audience.workspaceId)
            return;
          if (
            "room" in audience &&
            (!client.rooms.has(officeRoom(active.workspaceId, audience.room)) ||
              this.presence.roomChannel(active, audience.room) !==
                (audience.channelKey ?? `room:${audience.room}`))
          )
            return;
          if (
            name === "notification:changed" &&
            this.presence.isQuiet(active.workspaceId, active.userId) &&
            !(payload as { urgent?: boolean } | undefined)?.urgent
          )
            return;
          client.emit(name, payload);
        } catch {
          if (client.connected) {
            client.emit("session:expired");
            client.disconnect(true);
          }
        }
      }),
    );
  }

  handleConnection(client: Client) {
    if (!client.data.auth) client.disconnect(true);
  }

  handleDisconnect(client: Client) {
    this.calls.leave(client.id, this.sendCall);
    const auth = client.data.auth;
    if (!auth || !client.data.joined) return;
    const result = this.presence.leave(auth, client.id);
    if (result?.offline) {
      this.arcade.leave(auth.workspaceId, auth.userId);
      this.server
        .to(workspaceRoom(auth.workspaceId))
        .emit("player:left", auth.userId);
    } else if (result?.released) {
      this.publishRoom(result.released.player, result.released.priorRoom);
    }
  }

  private async revalidate() {
    if (this.checking) return;
    this.checking = true;
    try {
      this.presence.prune();
      this.calls.expire(this.sendCall);
      for (const player of this.presence.sweepStatuses())
        this.publish(player, "presence:updated");
      await Promise.all(
        Array.from(this.server.sockets.values()).map(async (client: Client) => {
          const auth = client.data.auth;
          if (!auth) return;
          try {
            client.data.auth = await this.sessions.activeContext(
              auth.sessionId,
              auth.userId,
            );
            const reset = this.presence.relocateIfRestricted(client.data.auth);
            if (reset) this.publishRoom(reset.player, reset.priorRoom);
            this.calls.recheck(client.id, client.data.auth, this.sendCall);
            if (auth.role !== client.data.auth.role) {
              client.emit("workspace:state", this.snapshot(client.data.auth));
            }
          } catch {
            client.emit("session:expired");
            client.disconnect(true);
          }
        }),
      );
    } finally {
      this.checking = false;
    }
  }

  private snapshot(auth: AuthContext) {
    return this.presence
      .live(auth.workspaceId)
      .map((player) => this.visiblePlayer(auth, player));
  }

  private visiblePlayer(auth: AuthContext, player: Player) {
    return player.id === auth.userId || this.presence.canObserve(auth, player)
      ? player
      : { ...player, x: -1, y: -1, moving: false, seatId: null };
  }

  private publish(player: Player, event: "player:moved" | "presence:updated") {
    const socketIds =
      this.server.adapter.rooms.get(workspaceRoom(player.workspaceId)) ?? [];
    for (const id of socketIds) {
      const client = this.server.sockets.get(id) as Client | undefined;
      if (client?.data.auth)
        client.emit(event, this.visiblePlayer(client.data.auth, player));
    }
  }

  private publishRoom(player: Player, priorRoom: string) {
    if (priorRoom === "Café" && player.room !== priorRoom) {
      this.arcade.leave(player.workspaceId, player.id);
      if (!this.presence.isQuiet(player.workspaceId, player.id))
        this.events.emit(
          { workspaceId: player.workspaceId, userIds: [player.id] },
          "notification:changed",
          { urgent: true },
        );
    }
    const socketIds =
      this.server.adapter.rooms.get(workspaceRoom(player.workspaceId)) ?? [];
    for (const id of socketIds) {
      const client = this.server.sockets.get(id) as Client | undefined;
      if (client?.data.auth?.userId === player.id) {
        void client.leave(officeRoom(player.workspaceId, priorRoom));
        void client.join(officeRoom(player.workspaceId, player.room));
        this.calls.recheck(client.id, client.data.auth, this.sendCall);
      }
    }
    this.publish(player, "presence:updated");
  }

  private readonly sendCall = (id: string, event: string, payload: unknown) =>
    this.server.sockets.get(id)?.emit(event, payload);

  private async callPeer(client: Client) {
    const current = client.data.auth;
    if (!current || !client.data.joined || !client.connected) return;
    try {
      const auth = await this.sessions.activeContext(
        current.sessionId,
        current.userId,
      );
      const player = this.presence
        .live(auth.workspaceId)
        .find((person) => person.id === auth.userId && !person.automated);
      if (player && client.connected)
        return {
          auth,
          socket: client.id,
          name: player.name,
          avatar: player.variant,
          mic: false,
          camera: false,
          sharing: false,
        };
    } catch {
      /* Expired sessions cannot signal. */
    }
  }
  @SubscribeMessage("call:command")
  async callCommand(
    @ConnectedSocket() client: Client,
    @MessageBody() raw: unknown,
  ) {
    const input = await this.parse(raw, CallCommandDto);
    const sender = input && (await this.callPeer(client));
    if (!input || !sender)
      return { ok: false, error: "Sign in to join a call." };
    return this.calls.command(sender, input, this.sendCall, async (id) => {
      const sockets =
        this.server.adapter.rooms.get(workspaceRoom(sender.auth.workspaceId)) ??
        [];
      for (const socket of sockets) {
        const target = this.server.sockets.get(socket) as Client | undefined;
        if (target?.data.auth?.userId === id) return this.callPeer(target);
      }
    });
  }
  @SubscribeMessage("call:signal")
  async callSignal(
    @ConnectedSocket() client: Client,
    @MessageBody() raw: unknown,
  ) {
    const now = Date.now();
    const rate = client.data.callRate;
    if (!rate || now - rate.start > 1000)
      client.data.callRate = { start: now, count: 0 };
    if (client.data.callRate!.count++ > 100)
      return { ok: false, error: "Signaling limit reached." };
    const input = await this.parse(raw, CallSignalDto);
    const sender = input && (await this.callPeer(client));
    return input && sender
      ? this.calls.signal(sender, input, this.sendCall)
      : { ok: false, error: "Invalid signaling request." };
  }

  private async parse<T>(
    value: unknown,
    metatype: new () => T,
  ): Promise<T | undefined> {
    if (!value || typeof value !== "object" || Array.isArray(value)) return;
    try {
      return (await this.validation.transform(value, {
        type: "body",
        metatype,
      })) as T;
    } catch {
      return;
    }
  }

  @SubscribeMessage("workspace:join")
  async join(@ConnectedSocket() client: Client, @MessageBody() raw: unknown) {
    const input = await this.parse(raw, JoinWorkspaceDto);
    const auth = client.data.auth;
    if (!input || !auth || input.workspaceId !== auth.workspaceId) {
      return { ok: false, error: "This session cannot join that workspace." };
    }
    if (client.data.joined) return { ok: true, players: this.snapshot(auth) };
    if (client.data.joining)
      return { ok: false, error: "Workspace join is already in progress." };
    client.data.joining = true;
    try {
      const active = await this.sessions.activeContext(
        auth.sessionId,
        auth.userId,
      );
      const user = await this.users.findOne({
        where: { id: active.userId },
        relations: { profile: true },
      });
      if (!user?.profile || !client.connected)
        return { ok: false, error: "The workspace session is unavailable." };
      client.data.auth = active;
      const joined = this.presence.join(
        active,
        {
          name: user.profile.displayName,
          simulated: user.simulated,
          variant: user.profile.avatar,
        },
        client.id,
      );
      client.data.joined = true;
      await client.join([
        workspaceRoom(active.workspaceId),
        officeRoom(active.workspaceId, joined.player.room),
      ]);
      this.publish(joined.player, "presence:updated");
      return { ok: true, players: this.snapshot(active) };
    } catch {
      return { ok: false, error: "Sign in again to join the workspace." };
    } finally {
      client.data.joining = false;
    }
  }

  @SubscribeMessage("player:move")
  async move(@ConnectedSocket() client: Client, @MessageBody() raw: unknown) {
    const input = await this.parse(raw, MovementDto);
    const auth = client.data.auth;
    if (!input || !auth || !client.data.joined)
      return { ok: false, error: "Invalid movement." };
    const result = this.presence.move(
      auth,
      client.id,
      input,
      performance.now(),
    );
    if (result) {
      if (result.priorRoom !== result.player.room)
        this.publishRoom(result.player, result.priorRoom);
      else
        this.publish(
          result.player,
          result.statusChanged ? "presence:updated" : "player:moved",
        );
    }
    return { ok: true };
  }

  @SubscribeMessage("presence:activity")
  async activity(
    @ConnectedSocket() client: Client,
    @MessageBody() raw: unknown,
  ) {
    const input = await this.parse(raw, ActivityDto);
    const auth = client.data.auth;
    if (!input || !auth || !client.data.joined)
      return { ok: false, error: "Invalid activity." };
    const player = this.presence.interact(auth);
    if (player) this.publish(player, "presence:updated");
    return { ok: true };
  }

  @SubscribeMessage("arcade:table")
  async table(@ConnectedSocket() client: Client, @MessageBody() raw: unknown) {
    const input = await this.parse(raw, ArcadeDto);
    if (!input || input.action === "move")
      return { ok: false, error: "Invalid table action." };
    return this.play(client, input.action);
  }

  @SubscribeMessage("arcade:move")
  async gameMove(
    @ConnectedSocket() client: Client,
    @MessageBody() raw: unknown,
  ) {
    const input = await this.parse(raw, ArcadeMoveDto);
    if (!input) return { ok: false, error: "Choose square 1 through 9." };
    return this.play(client, "move", input.index);
  }

  private async play(
    client: Client,
    action: "join" | "leave" | "move" | "replay",
    index?: number,
  ) {
    const auth = client.data.auth;
    if (!auth || !client.connected || !client.data.joined)
      return { ok: false, error: "Join the office first." };
    try {
      const active = await this.sessions.activeContext(
        auth.sessionId,
        auth.userId,
      );
      if (client.connected && active.workspaceId === auth.workspaceId)
        return this.arcade.act(active, action, index);
    } catch {
      // The session may expire while a board is open.
    }
    return { ok: false, error: "Sign in again to join a game." };
  }

  @SubscribeMessage("workstation:seat")
  async seat(@ConnectedSocket() client: Client, @MessageBody() raw: unknown) {
    const input = await this.parse(raw, WorkstationSeatDto);
    const session = client.data.auth;
    if (!input || !session || !client.data.joined)
      return { ok: false, error: "Invalid workstation action." };
    let auth: AuthContext;
    try {
      auth = await this.sessions.activeContext(
        session.sessionId,
        session.userId,
      );
    } catch {
      return { ok: false, error: "Sign in again to use the workstation." };
    }
    if (!client.connected)
      return { ok: false, error: "The office connection closed." };
    const result = this.presence.changeSeat(
      auth,
      client.id,
      input.deskId,
      input.action,
    );
    if ("error" in result) return { ok: false, error: result.error };
    if (result.player.room !== result.priorRoom)
      this.publishRoom(result.player, result.priorRoom);
    else this.publish(result.player, "presence:updated");
    return { ok: true };
  }
}
