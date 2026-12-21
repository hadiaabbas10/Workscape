import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, LessThan, Repository } from "typeorm";
import { WorkspaceMembership } from "../database/entities";
import type { AuthContext } from "../identity/session";
import { PresenceService } from "../workspace/presence.service";
import { Audience, RealtimeEvents } from "../workspace/realtime-events";
import { Conversation, ConversationMember, Message } from "./entities";
import type { ChannelKind } from "./entities";

@Injectable()
export class ChatService {
  constructor(
    private readonly db: DataSource,
    @InjectRepository(Conversation)
    private readonly channels: Repository<Conversation>,
    @InjectRepository(Message) private readonly messages: Repository<Message>,
    private readonly presence: PresenceService,
    private readonly events: RealtimeEvents,
  ) {}

  private room(auth: AuthContext) {
    const room = this.presence
      .live(auth.workspaceId)
      .find((player) => player.id === auth.userId)?.room;
    const key = room && this.presence.roomChannel(auth, room);
    return room && key ? { room, key } : null;
  }

  private async ensure(
    manager: EntityManager,
    workspaceId: number,
    kind: ChannelKind,
    key: string,
    room: string | null,
  ) {
    const existing = await manager.findOneBy(Conversation, {
      workspaceId,
      channelKey: key,
    });
    if (existing) return existing.id;
    const rows = (await manager.query(
      `INSERT INTO conversations(workspace_id,kind,channel_key,room) VALUES ($1,$2,$3,$4)
      ON CONFLICT(workspace_id,channel_key) DO UPDATE SET channel_key=excluded.channel_key RETURNING id`,
      [workspaceId, kind, key, room],
    )) as { id: number }[];
    return rows[0].id;
  }

  async directIn(
    manager: EntityManager,
    workspaceId: number,
    a: number,
    b: number,
  ) {
    const ids = [a, b].sort((left, right) => left - right);
    const id = await this.ensure(
      manager,
      workspaceId,
      "direct",
      `direct:${ids.join(":")}`,
      null,
    );
    await manager
      .createQueryBuilder()
      .insert()
      .into(ConversationMember)
      .values(ids.map((userId) => ({ conversationId: id, userId })))
      .orIgnore()
      .execute();
    return id;
  }

  async direct(auth: AuthContext, userId: number) {
    if (userId === auth.userId)
      throw new BadRequestException("Choose a coworker to message.");
    const exists = await this.db.manager.existsBy(WorkspaceMembership, {
      workspaceId: auth.workspaceId,
      userId,
      active: true,
    });
    if (!exists)
      throw new NotFoundException("Employee not found in this workspace.");
    return {
      id: await this.db.transaction((manager) =>
        this.directIn(manager, auth.workspaceId, auth.userId, userId),
      ),
    };
  }

  async list(auth: AuthContext, meetingId?: number) {
    const room = this.room(auth);
    await this.ensure(
      this.db.manager,
      auth.workspaceId,
      "workspace",
      "workspace",
      null,
    );
    if (room)
      await this.ensure(
        this.db.manager,
        auth.workspaceId,
        "room",
        room.key,
        room.room,
      );
    let roomKey = room?.key ?? null;
    if (meetingId !== undefined) {
      const rows = (await this.db.query(
        `SELECT b.title,b.private,
          ARRAY(SELECT user_id FROM booking_participants WHERE booking_id=b.id) AS participants
         FROM bookings b JOIN meeting_rooms r ON r.id=b.room_id
         WHERE b.id=$1 AND r.workspace_id=$2 AND b.cancelled_at IS NULL`,
        [meetingId, auth.workspaceId],
      )) as { title: string; private: boolean; participants: number[] }[];
      const booking = rows[0];
      if (!booking || !booking.participants.includes(auth.userId))
        throw new ForbiddenException("You are not invited to this meeting conversation.");
      roomKey = `meeting:${meetingId}`;
      const conversationId = await this.ensure(
        this.db.manager,
        auth.workspaceId,
        "room",
        roomKey,
        `Meeting · ${booking.title}`,
      );
      await this.db.manager
        .createQueryBuilder()
        .insert()
        .into(ConversationMember)
        .values(booking.participants.map((userId) => ({ conversationId, userId })))
        .orIgnore()
        .execute();
    }
    return this.db.query(
      `
      SELECT c.id,c.kind,c.room,c.channel_key AS "channelKey",
        CASE c.kind WHEN 'workspace' THEN 'Workspace' WHEN 'room' THEN c.room ELSE profile.display_name END AS title,
        peer.user_id AS "peerId",profile.avatar,
        (SELECT count(*)::int FROM messages m WHERE m.conversation_id=c.id AND m.sender_id<>$2
          AND m.id>COALESCE(mine.last_read_id,0)) AS unread
      FROM conversations c
      LEFT JOIN conversation_members mine ON mine.conversation_id=c.id AND mine.user_id=$2
      LEFT JOIN conversation_members peer ON c.kind='direct' AND peer.conversation_id=c.id AND peer.user_id<>$2
      LEFT JOIN profiles profile ON profile.user_id=peer.user_id
      WHERE c.workspace_id=$1 AND
        (c.kind='workspace' OR (c.kind='room' AND c.channel_key=$3) OR (c.kind='direct' AND mine.user_id IS NOT NULL))
      ORDER BY CASE c.kind WHEN 'workspace' THEN 0 WHEN 'room' THEN 1 ELSE 2 END,c.id DESC
    `,
      [auth.workspaceId, auth.userId, roomKey],
    );
  }

  private async allowedRoom(auth: AuthContext, key: string) {
    if (key.startsWith("meeting:")) {
      const id = Number(key.slice("meeting:".length));
      if (!Number.isSafeInteger(id) || id < 1) return false;
      return this.db.manager.existsBy(ConversationMember, {
        conversation: { workspaceId: auth.workspaceId, channelKey: key },
        userId: auth.userId,
      });
    }
    return key === this.room(auth)?.key;
  }

  private async channel(auth: AuthContext, id: number) {
    const channel = await this.channels.findOne({
      where: { id, workspaceId: auth.workspaceId },
      relations: { members: true },
    });
    if (!channel) throw new NotFoundException("Conversation not found.");
    if (channel.kind === "room" && !(await this.allowedRoom(auth, channel.channelKey)))
      throw new ForbiddenException(
        "Enter this room to access its conversation.",
      );
    if (
      channel.kind === "direct" &&
      !channel.members.some((member) => member.userId === auth.userId)
    )
      throw new ForbiddenException(
        "You are not a member of this conversation.",
      );
    return channel;
  }

  async history(auth: AuthContext, id: number, before?: number) {
    await this.channel(auth, id);
    const rows = await this.messages.find({
      where: {
        conversationId: id,
        ...(before ? { id: LessThan(before) } : {}),
      },
      relations: { sender: { profile: true } },
      order: { id: "DESC" },
      take: 51,
    });
    return {
      messages: rows
        .slice(0, 50)
        .reverse()
        .map((message) => this.view(message)),
      before: rows.length > 50 ? rows[49].id : null,
    };
  }

  private view(message: Message) {
    return {
      id: message.id,
      conversationId: message.conversationId,
      body: message.body,
      createdAt: message.createdAt,
      sender: {
        id: message.senderId,
        name: message.sender.profile.displayName,
        avatar: message.sender.profile.avatar,
      },
    };
  }

  async send(auth: AuthContext, id: number, body: string) {
    const channel = await this.channel(auth, id);
    // Serialize message IDs in a channel so unread watermarks cannot skip a late commit.
    const message = await this.db.transaction(async (manager) => {
      await manager.findOneOrFail(Conversation, {
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (
        channel.kind === "room" &&
        !(await this.allowedRoom(auth, channel.channelKey))
      )
        throw new ForbiddenException(
          "Enter this room to access its conversation.",
        );
      const row = await manager.save(
        manager.create(Message, {
          conversationId: id,
          senderId: auth.userId,
          body,
        }),
      );
      return manager.findOneOrFail(Message, {
        where: { id: row.id },
        relations: { sender: { profile: true } },
      });
    });
    const view = this.view(message);
    const audience: Audience =
      channel.kind === "direct"
        ? {
            workspaceId: auth.workspaceId,
            userIds: channel.members.map((member) => member.userId),
          }
        : channel.kind === "room" && channel.room?.startsWith("Meeting ·")
          ? {
              workspaceId: auth.workspaceId,
              userIds: channel.members.map((member) => member.userId),
            }
          : channel.kind === "room" && channel.room
          ? {
              workspaceId: auth.workspaceId,
              room: channel.room,
              channelKey: channel.channelKey,
            }
          : { workspaceId: auth.workspaceId };
    this.events.emit(audience, "chat:message", { ...view, kind: channel.kind });
    return view;
  }

  async read(auth: AuthContext, id: number, through: number) {
    await this.channel(auth, id);
    if (!(await this.messages.existsBy({ id: through, conversationId: id })))
      throw new BadRequestException(
        "The read position must belong to this conversation.",
      );
    await this.db.query(
      `INSERT INTO conversation_members(conversation_id,user_id,last_read_id)
      VALUES($1,$2,$3) ON CONFLICT(conversation_id,user_id)
      DO UPDATE SET last_read_id=GREATEST(conversation_members.last_read_id,EXCLUDED.last_read_id)`,
      [id, auth.userId, through],
    );
    this.events.emit(
      { workspaceId: auth.workspaceId, userIds: [auth.userId] },
      "chat:read",
      { id, through },
    );
  }
}
