import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, QueryFailedError, Repository } from "typeorm";
import type { AuthContext } from "../identity/session";
import { OfficePolicies } from "../workspace/office-policies";
import { PresenceService } from "../workspace/presence.service";
import { RealtimeEvents } from "../workspace/realtime-events";
import { FocusActionDto, FocusDto } from "./dto";
import { FocusSession, WorkTask } from "./entities";

@Injectable()
export class FocusService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private sweeping = false;
  constructor(
    private readonly db: DataSource,
    @InjectRepository(FocusSession)
    private readonly sessions: Repository<FocusSession>,
    private readonly policies: OfficePolicies,
    private readonly presence: PresenceService,
    private readonly events: RealtimeEvents,
  ) {}

  async onModuleInit() {
    await this.expire();
    for (const row of await this.sessions.findBy({ status: "running" }))
      this.sync(row);
    this.timer = setInterval(
      () =>
        void this.expire().catch((error) =>
          console.error("Focus completion failed", error),
        ),
      4000,
    );
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private sync(row: FocusSession) {
    this.policies.setFocus(
      row.workspaceId,
      row.userId,
      row.status === "running" ? row.endsAt?.getTime() : undefined,
    );
    const player = this.presence.refreshStatus(row.workspaceId, row.userId);
    if (player) this.events.playerChanged(player);
    const audience = { workspaceId: row.workspaceId, userIds: [row.userId] };
    this.events.emit(audience, "management:changed", { area: "focus" });
    if (
      row.status !== "running" &&
      !this.presence.isQuiet(row.workspaceId, row.userId)
    )
      this.events.emit(audience, "notification:changed", { urgent: true });
  }

  private async expire() {
    if (this.sweeping) return;
    this.sweeping = true;
    try {
      const result = await this.sessions
        .createQueryBuilder()
        .update()
        .set({
          status: "completed",
          remainingMs: 0,
          endsAt: null,
          finishedAt: () => '"ends_at"',
        })
        .where("status='running' AND ends_at<=now()")
        .returning(["workspaceId", "userId"])
        .execute();
      for (const row of result.raw as {
        workspace_id: number;
        user_id: number;
      }[])
        this.sync(
          this.sessions.create({
            workspaceId: row.workspace_id,
            userId: row.user_id,
            status: "completed",
          }),
        );
    } finally {
      this.sweeping = false;
    }
  }

  async list(auth: AuthContext) {
    await this.expire();
    return this.sessions.find({
      where: { workspaceId: auth.workspaceId, userId: auth.userId },
      order: { id: "DESC" },
      take: 50,
    });
  }

  async start(auth: AuthContext, input: FocusDto) {
    const task = await this.db.manager.findOneBy(WorkTask, {
      id: input.taskId,
      workspaceId: auth.workspaceId,
    });
    if (
      !task ||
      !(task.creatorId === auth.userId || task.assigneeId === auth.userId) ||
      task.status === "done"
    )
      throw new BadRequestException("Choose one of your unfinished tasks.");
    await this.expire();
    const durationMs = input.minutes * 60_000;
    try {
      const row = await this.sessions.save(
        this.sessions.create({
          workspaceId: auth.workspaceId,
          userId: auth.userId,
          taskId: task.id,
          durationMs,
          remainingMs: durationMs,
          status: "running",
          endsAt: new Date(Date.now() + durationMs),
        }),
      );
      this.sync(row);
      return row;
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === "23505"
      )
        throw new ConflictException(
          "Finish or cancel your current focus session first.",
        );
      throw error;
    }
  }

  async act(auth: AuthContext, id: number, action: FocusActionDto["action"]) {
    const row = await this.db.transaction(async (manager) => {
      const current = await manager.findOne(FocusSession, {
        where: { id, workspaceId: auth.workspaceId, userId: auth.userId },
        lock: { mode: "pessimistic_write" },
      });
      if (!current) throw new NotFoundException("Focus session not found.");
      if (current.status !== "running" && current.status !== "paused")
        throw new ConflictException("The session already ended.");
      const now = Date.now();
      const remaining = current.endsAt
        ? Math.max(0, current.endsAt.getTime() - now)
        : current.remainingMs;
      if (current.status === "running" && remaining === 0) {
        current.status = "completed";
        current.finishedAt = current.endsAt;
        current.endsAt = null;
        current.remainingMs = 0;
      } else if (action === "pause" && current.status === "running") {
        current.status = "paused";
        current.remainingMs = remaining;
        current.endsAt = null;
      } else if (action === "resume" && current.status === "paused") {
        current.status = "running";
        current.endsAt = new Date(now + remaining);
      } else if (action === "cancel" || action === "complete") {
        current.status = action === "cancel" ? "cancelled" : "completed";
        current.remainingMs = remaining;
        current.endsAt = null;
        current.finishedAt = new Date(now);
      } else throw new ConflictException("That focus action is unavailable.");
      return manager.save(current);
    });
    this.sync(row);
    return row;
  }
}
