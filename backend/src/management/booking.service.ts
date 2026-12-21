import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, Repository } from "typeorm";
import { Role, Workspace } from "../database/entities";
import type { AuthContext } from "../identity/session";
import { NotificationsService } from "../collaboration/notifications.service";
import { OfficePolicies } from "../workspace/office-policies";
import { ARCHIVED_MEETING_ROOM } from "../workspace/office-map";
import { PresenceService } from "../workspace/presence.service";
import { RealtimeEvents } from "../workspace/realtime-events";
import { Booking, BookingParticipant, MeetingRoom } from "./entities";
import { BookingDto, RoomDto } from "./dto";

type BookingRow = {
  id: number;
  roomId: number;
  mapRoom: string;
  organizerId: number;
  title: string;
  agenda: string;
  startAt: Date;
  endAt: Date;
  private: boolean;
  cancelledAt: Date | null;
  participants: number[];
};

@Injectable()
export class BookingService implements OnModuleInit {
  private readonly revisions = new Map<number, number>();
  constructor(
    private readonly db: DataSource,
    @InjectRepository(MeetingRoom)
    private readonly rooms: Repository<MeetingRoom>,
    private readonly policies: OfficePolicies,
    private readonly presence: PresenceService,
    private readonly notifications: NotificationsService,
    private readonly events: RealtimeEvents,
  ) {}

  async onModuleInit() {
    const workspaces = await this.db.manager.find(Workspace, {
      select: { id: true },
    });
    await Promise.all(
      workspaces.map((workspace) => this.refresh(workspace.id)),
    );
  }

  private rows(workspaceId: number, upcoming = false) {
    return this.db.query(
      `
      SELECT b.id,b.room_id AS "roomId",r.map_room AS "mapRoom",b.organizer_id AS "organizerId",
        b.title,b.agenda,b.start_at AS "startAt",b.end_at AS "endAt",b.private,b.cancelled_at AS "cancelledAt",
        ARRAY(SELECT p.user_id FROM booking_participants p WHERE p.booking_id=b.id ORDER BY p.user_id) AS participants
      FROM bookings b JOIN meeting_rooms r ON r.id=b.room_id WHERE r.workspace_id=$1
      AND (NOT $2::boolean OR (b.cancelled_at IS NULL AND b.end_at>now()))
      ORDER BY b.start_at DESC
    `,
      [workspaceId, upcoming],
    ) as Promise<BookingRow[]>;
  }

  async refresh(workspaceId: number) {
    const revision = (this.revisions.get(workspaceId) ?? 0) + 1;
    this.revisions.set(workspaceId, revision);
    const rows = await this.rows(workspaceId, true);
    if (this.revisions.get(workspaceId) !== revision) return;
    this.policies.replaceMeetings(
      workspaceId,
      rows
        .filter((row) => row.mapRoom !== ARCHIVED_MEETING_ROOM)
        .map((row) => ({
          id: row.id,
          workspaceId,
          room: row.mapRoom,
          start: row.startAt.getTime(),
          end: row.endAt.getTime(),
          private: row.private,
          participantIds: row.participants,
        })),
    );
  }

  async list(auth: AuthContext) {
    const [rooms, bookings] = await Promise.all([
      this.rooms.findBy({ workspaceId: auth.workspaceId }),
      this.rows(auth.workspaceId),
    ]);
    const players = this.presence.live(auth.workspaceId);
    const now = Date.now();
    return {
      rooms: rooms
        .sort((a, b) => a.id - b.id)
        .map((room) => {
          const active = bookings.find(
            (row) =>
              row.roomId === room.id &&
              !row.cancelledAt &&
              row.startAt.getTime() <= now &&
              row.endAt.getTime() > now,
          );
          const occupancy = players.filter(
            (player) => player.room === room.mapRoom,
          ).length;
          const archived = room.mapRoom === ARCHIVED_MEETING_ROOM;
          return {
            ...room,
            archived,
            enabled: room.enabled && !archived,
            occupancy,
            state:
              !room.enabled || archived
                ? "closed"
                : occupancy
                  ? "occupied"
                  : active
                    ? "reserved"
                    : "available",
          };
        }),
      bookings: bookings.map((row) => {
        const visible =
          !row.private ||
          row.participants.includes(auth.userId) ||
          auth.role === Role.Administrator;
        return visible
          ? row
          : {
              ...row,
              title: "Private meeting",
              agenda: "",
              participants: [],
              organizerId: null,
            };
      }),
    };
  }

  private async lockRoom(
    manager: EntityManager,
    workspaceId: number,
    roomId: number,
  ) {
    const room = await manager.findOne(MeetingRoom, {
      where: { id: roomId, workspaceId },
      lock: { mode: "pessimistic_write" },
    });
    if (!room) throw new NotFoundException("Meeting room not found.");
    return room;
  }

  private async validate(
    manager: EntityManager,
    room: MeetingRoom,
    organizerId: number,
    input: BookingDto,
    exclude?: number,
  ) {
    if (room.mapRoom === ARCHIVED_MEETING_ROOM)
      throw new ConflictException(
        "This room is archived. Reserve Atlas instead.",
      );
    if (!room.enabled)
      throw new ConflictException("This room is closed for booking.");
    const startAt = new Date(input.startAt),
      endAt = new Date(input.endAt);
    if (
      !Number.isFinite(startAt.getTime()) ||
      !Number.isFinite(endAt.getTime()) ||
      startAt.getTime() < Date.now() - 1000 ||
      endAt <= startAt ||
      endAt.getTime() - startAt.getTime() > 28_800_000
    )
      throw new BadRequestException(
        "Use a future start and an end within eight hours.",
      );
    const participants = [...new Set([organizerId, ...input.participants])];
    if (participants.length > room.capacity)
      throw new BadRequestException(
        `Room capacity is ${room.capacity}, including the organizer.`,
      );
    const [count] = (await manager.query(
      "SELECT count(*)::int AS count FROM workspace_memberships WHERE workspace_id=$1 AND user_id=ANY($2::int[]) AND active",
      [room.workspaceId, participants],
    )) as { count: number }[];
    if (count.count !== participants.length)
      throw new BadRequestException(
        "Choose active participants from this workspace.",
      );
    const conflicts = (await manager.query(
      `SELECT id FROM bookings WHERE room_id=$1 AND cancelled_at IS NULL
      AND start_at<$3 AND end_at>$2 AND ($4::int IS NULL OR id<>$4) LIMIT 1`,
      [room.id, startAt, endAt, exclude ?? null],
    )) as unknown[];
    if (conflicts.length)
      throw new ConflictException(
        "That room is already reserved during this time.",
      );
    return { startAt, endAt, participants };
  }

  async save(
    auth: AuthContext,
    roomId: number,
    input: BookingDto,
    id?: number,
  ) {
    const committed = await this.db.transaction(async (manager) => {
      const room = await this.lockRoom(manager, auth.workspaceId, roomId);
      const existing = id
        ? await manager.findOne(Booking, {
            where: { id, roomId },
            relations: { participants: true },
          })
        : null;
      if (id && !existing)
        throw new NotFoundException("Reservation not found.");
      if (
        existing &&
        existing.organizerId !== auth.userId &&
        auth.role !== Role.Administrator
      )
        throw new ForbiddenException(
          "Only the organizer or an administrator may change this reservation.",
        );
      if (existing?.cancelledAt)
        throw new ConflictException("This reservation was cancelled.");
      const organizerId = existing?.organizerId ?? auth.userId;
      const slot = await this.validate(manager, room, organizerId, input, id);
      const row = await manager.save(
        manager.create(Booking, {
          id,
          roomId,
          organizerId,
          title: input.title,
          agenda: input.agenda ?? "",
          private: input.private,
          startAt: slot.startAt,
          endAt: slot.endAt,
          demoGenerated: existing?.demoGenerated ?? auth.automated === true,
        }),
      );
      if (id) await manager.delete(BookingParticipant, { bookingId: id });
      await manager.insert(
        BookingParticipant,
        slot.participants.map((userId) => ({ bookingId: row.id, userId })),
      );
      const recipients = slot.participants.filter(
        (userId) => userId !== auth.userId,
      );
      const removed = (existing?.participants ?? [])
        .map((person) => person.userId)
        .filter(
          (userId) =>
            userId !== auth.userId && !slot.participants.includes(userId),
        );
      await this.notifications.recordManagement(
        manager,
        auth.workspaceId,
        recipients,
        row.id,
        id ? "meeting_changed" : "meeting_booked",
        id
          ? `Reservation updated: ${row.title}`
          : `Meeting invitation: ${row.title}`,
      );
      await this.notifications.recordManagement(
        manager,
        auth.workspaceId,
        removed,
        row.id,
        "meeting_changed",
        "Your invitation to a meeting was withdrawn.",
      );
      return { row, recipients: [...recipients, ...removed] };
    });
    await this.refresh(auth.workspaceId);
    this.events.emit({ workspaceId: auth.workspaceId }, "management:changed", {
      area: "rooms",
    });
    this.notifications.changed(auth.workspaceId, committed.recipients);
    return committed.row;
  }

  async cancel(auth: AuthContext, roomId: number, id: number) {
    const recipients = await this.db.transaction(async (manager) => {
      await this.lockRoom(manager, auth.workspaceId, roomId);
      const booking = await manager.findOne(Booking, {
        where: { id, roomId },
        relations: { participants: true },
      });
      if (!booking) throw new NotFoundException("Reservation not found.");
      if (
        booking.organizerId !== auth.userId &&
        auth.role !== Role.Administrator
      )
        throw new ForbiddenException(
          "Only the organizer or an administrator may cancel this reservation.",
        );
      if (booking.cancelledAt) return [];
      if (booking.endAt.getTime() <= Date.now())
        throw new ConflictException("A past meeting cannot be cancelled.");
      await manager.update(Booking, id, { cancelledAt: new Date() });
      const users = booking.participants
        .map((person) => person.userId)
        .filter((userId) => userId !== auth.userId);
      await this.notifications.recordManagement(
        manager,
        auth.workspaceId,
        users,
        id,
        "meeting_cancelled",
        `Meeting cancelled: ${booking.title}`,
      );
      return users;
    });
    await this.refresh(auth.workspaceId);
    this.events.emit({ workspaceId: auth.workspaceId }, "management:changed", {
      area: "rooms",
    });
    this.notifications.changed(auth.workspaceId, recipients);
  }

  async updateRoom(auth: AuthContext, id: number, input: RoomDto) {
    const room = await this.db.transaction(async (manager) => {
      const current = await this.lockRoom(manager, auth.workspaceId, id);
      if (current.mapRoom === ARCHIVED_MEETING_ROOM)
        throw new ConflictException("This room is archived.");
      const rows = (await manager.query(
        `SELECT 1 FROM bookings b WHERE b.room_id=$1 AND b.end_at>now() AND b.cancelled_at IS NULL
        AND (NOT $3::boolean OR (SELECT count(*) FROM booking_participants p WHERE p.booking_id=b.id)>$2) LIMIT 1`,
        [id, input.capacity, input.enabled],
      )) as unknown[];
      if (rows.length)
        throw new ConflictException(
          "Adjust active reservations before closing the room or lowering capacity.",
        );
      return manager.save(Object.assign(current, input));
    });
    this.events.emit({ workspaceId: auth.workspaceId }, "management:changed", {
      area: "rooms",
    });
    return room;
  }
}
