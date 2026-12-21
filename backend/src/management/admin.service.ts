import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import type { AuthContext } from "../identity/session";
import { NotificationsService } from "../collaboration/notifications.service";
import { PresenceService } from "../workspace/presence.service";
import { RealtimeEvents } from "../workspace/realtime-events";
import { AnnouncementDto } from "./dto";
import { Announcement } from "./entities";
import { BookingService } from "./booking.service";

@Injectable()
export class AdminService {
  constructor(
    private readonly db: DataSource,
    @InjectRepository(Announcement)
    private readonly announcements: Repository<Announcement>,
    private readonly bookings: BookingService,
    private readonly notifications: NotificationsService,
    private readonly presence: PresenceService,
    private readonly events: RealtimeEvents,
  ) {}

  list(auth: AuthContext) {
    return this.announcements.find({
      where: { workspaceId: auth.workspaceId },
      order: { id: "DESC" },
      take: 50,
    });
  }

  async announce(auth: AuthContext, input: AnnouncementDto) {
    const result = await this.db.transaction(async (manager) => {
      const row = await manager.save(
        manager.create(Announcement, {
          ...input,
          workspaceId: auth.workspaceId,
          authorId: auth.userId,
        }),
      );
      const members = (await manager.query(
        "SELECT user_id FROM workspace_memberships WHERE workspace_id=$1 AND active AND user_id<>$2",
        [auth.workspaceId, auth.userId],
      )) as { user_id: number }[];
      const recipients = members.map((member) => member.user_id);
      await this.notifications.recordManagement(
        manager,
        auth.workspaceId,
        recipients,
        row.id,
        "announcement",
        `Announcement: ${row.title}`,
      );
      return { row, recipients };
    });
    this.notifications.changed(auth.workspaceId, result.recipients);
    this.events.emit({ workspaceId: auth.workspaceId }, "management:changed", {
      area: "announcements",
    });
    return result.row;
  }

  async analytics(auth: AuthContext) {
    const args = [auth.workspaceId];
    const [tasks, help, focus, meetingData] = await Promise.all([
      this.db.query(
        "SELECT status,count(*)::int AS count FROM work_tasks WHERE workspace_id=$1 GROUP BY status",
        args,
      ),
      this.db.query(
        "SELECT status,count(*)::int AS count FROM help_requests WHERE workspace_id=$1 GROUP BY status",
        args,
      ),
      this.db.query(
        "SELECT count(*)::int AS count FROM focus_sessions WHERE workspace_id=$1 AND status='completed'",
        args,
      ),
      this.bookings.list(auth),
    ]);
    const players = this.presence.live(auth.workspaceId);
    return {
      tasks,
      help,
      focusCompleted: Number(focus[0]?.count ?? 0),
      online: players.filter((player) => !player.automated).length,
      agents: players.filter((player) => player.automated).length,
      availability: Object.fromEntries(
        ["available", "working", "meeting", "focus", "break", "away"].map(
          (status) => [
            status,
            players.filter(
              (player) => !player.automated && player.status === status,
            ).length,
          ],
        ),
      ),
      rooms: meetingData.rooms
        .filter((room) => !room.archived)
        .map((room) => ({
          name: room.name,
          occupancy: room.occupancy,
          capacity: room.capacity,
          reservations: meetingData.bookings.filter(
            (booking) => booking.roomId === room.id && !booking.cancelledAt,
          ).length,
        })),
    };
  }
}
