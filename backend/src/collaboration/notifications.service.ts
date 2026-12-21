import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, IsNull, LessThan, Repository } from "typeorm";
import type { AuthContext } from "../identity/session";
import { RealtimeEvents } from "../workspace/realtime-events";
import { Notification, NotificationKind } from "./entities";

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly inbox: Repository<Notification>,
    private readonly events: RealtimeEvents,
  ) {}

  async record(
    manager: EntityManager,
    workspaceId: number,
    userIds: number[],
    requestId: number,
    kind: NotificationKind,
    message: string,
  ) {
    const recipients = [...new Set(userIds)];
    if (recipients.length)
      await manager.insert(
        Notification,
        recipients.map((userId) => ({
          workspaceId,
          userId,
          requestId,
          kind,
          message,
        })),
      );
  }

  async recordManagement(
    manager: EntityManager,
    workspaceId: number,
    userIds: number[],
    subjectId: number,
    kind: NotificationKind,
    message: string,
  ) {
    const recipients = [...new Set(userIds)];
    if (recipients.length)
      await manager.insert(
        Notification,
        recipients.map((userId) => ({
          workspaceId,
          userId,
          subjectId,
          kind,
          message,
        })),
      );
  }

  changed(workspaceId: number, userIds: number[], urgent = false) {
    if (userIds.length)
      this.events.emit({ workspaceId, userIds }, "notification:changed", {
        urgent,
      });
  }

  async list(auth: AuthContext, before?: number) {
    const where = { workspaceId: auth.workspaceId, userId: auth.userId };
    const [notifications, unread] = await Promise.all([
      this.inbox.find({
        where: { ...where, ...(before ? { id: LessThan(before) } : {}) },
        order: { id: "DESC" },
        take: 41,
      }),
      this.inbox.countBy({ ...where, readAt: IsNull() }),
    ]);
    return {
      notifications: notifications.slice(0, 40),
      unread,
      before: notifications.length > 40 ? notifications[39].id : null,
    };
  }

  async read(auth: AuthContext, id?: number) {
    const where = { workspaceId: auth.workspaceId, userId: auth.userId };
    if (id !== undefined && !(await this.inbox.existsBy({ ...where, id })))
      throw new NotFoundException("Notification not found.");
    await this.inbox.update(
      { ...where, ...(id === undefined ? {} : { id }), readAt: IsNull() },
      { readAt: new Date() },
    );
    this.changed(auth.workspaceId, [auth.userId], true);
  }
}
