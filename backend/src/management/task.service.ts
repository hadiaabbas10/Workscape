import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, Repository } from "typeorm";
import { isManagement, Skill, WorkspaceMembership } from "../database/entities";
import type { AuthContext } from "../identity/session";
import { NotificationsService } from "../collaboration/notifications.service";
import { RealtimeEvents } from "../workspace/realtime-events";
import { TaskComment, WorkTask } from "./entities";
import type { TaskStatus } from "./entities";
import { TaskDto, UpdateTaskDto } from "./dto";

@Injectable()
export class TaskService {
  constructor(
    private readonly db: DataSource,
    @InjectRepository(WorkTask) private readonly tasks: Repository<WorkTask>,
    private readonly notifications: NotificationsService,
    private readonly events: RealtimeEvents,
  ) {}

  list(auth: AuthContext) {
    return this.tasks.find({
      where: { workspaceId: auth.workspaceId },
      order: { updatedAt: "DESC", id: "DESC" },
    });
  }

  private async assignee(
    manager: EntityManager,
    auth: AuthContext,
    id?: number | null,
  ) {
    if (id != null && id !== auth.userId && !isManagement(auth.role))
      throw new ForbiddenException(
        "Only managers and administrators can assign work to other employees.",
      );
    if (
      id != null &&
      !(await manager.existsBy(WorkspaceMembership, {
        workspaceId: auth.workspaceId,
        userId: id,
        active: true,
      }))
    )
      throw new BadRequestException(
        "Choose an active coworker in this workspace.",
      );
  }

  private publish(auth: AuthContext, id: number, assigned?: number | null) {
    this.events.emit({ workspaceId: auth.workspaceId }, "management:changed", {
      area: "tasks",
      id,
    });
    if (assigned) this.notifications.changed(auth.workspaceId, [assigned]);
  }

  async create(
    auth: AuthContext,
    input: TaskDto,
    sample?: { key: string; status: TaskStatus },
  ) {
    const row = await this.db.transaction(async (manager) => {
      if (sample) {
        await manager.query("SELECT pg_advisory_xact_lock($1::int, 6832)", [
          auth.workspaceId,
        ]);
        if (
          await manager.existsBy(WorkTask, {
            workspaceId: auth.workspaceId,
            demoKey: sample.key,
          })
        )
          return null;
      }
      await this.assignee(manager, auth, input.assigneeId);
      const task = await manager.save(
        manager.create(WorkTask, {
          ...input,
          dueAt: input.dueAt ? new Date(input.dueAt) : null,
          creatorId: auth.userId,
          workspaceId: auth.workspaceId,
          demoGenerated: auth.automated === true,
          assigneeId: input.assigneeId ?? null,
          demoKey: sample?.key ?? null,
          status: sample?.status ?? "todo",
        }),
      );
      if (task.assigneeId && (!sample || sample.status === "todo"))
        await this.notifications.recordManagement(
          manager,
          auth.workspaceId,
          [task.assigneeId],
          task.id,
          "task_assigned",
          `Task assigned: ${task.title}`,
        );
      return task;
    });
    if (row)
      this.publish(
        auth,
        row.id,
        !sample || sample.status === "todo" ? row.assigneeId : null,
      );
    return row;
  }

  async update(auth: AuthContext, id: number, input: UpdateTaskDto) {
    const result = await this.db.transaction(async (manager) => {
      const row = await manager.findOne(WorkTask, {
        where: { id, workspaceId: auth.workspaceId },
        lock: { mode: "pessimistic_write" },
      });
      if (!row) throw new NotFoundException("Task not found.");
      const editor = isManagement(auth.role) || row.creatorId === auth.userId;
      if (
        !editor &&
        (row.assigneeId !== auth.userId ||
          Object.keys(input).some((key) => key !== "status"))
      )
        throw new ForbiddenException(
          "Only the task owner or a management role can edit task details.",
        );
      if (input.assigneeId !== undefined && input.assigneeId !== row.assigneeId)
        await this.assignee(manager, auth, input.assigneeId);
      const previous = row.assigneeId;
      if (input.title !== undefined) row.title = input.title;
      if (input.description !== undefined)
        row.description = input.description ?? "";
      if (input.priority !== undefined) row.priority = input.priority;
      if (input.labels !== undefined) row.labels = input.labels ?? [];
      if (input.status !== undefined) {
        row.status = input.status;
        if (row.status !== "done") {
          row.reviewedAt = null;
          row.reviewerId = null;
        }
      }
      if (input.assigneeId !== undefined) row.assigneeId = input.assigneeId;
      if (input.dueAt !== undefined)
        row.dueAt = input.dueAt ? new Date(input.dueAt) : null;
      const assigned = previous !== row.assigneeId ? row.assigneeId : null;
      await manager.save(row);
      if (assigned)
        await this.notifications.recordManagement(
          manager,
          auth.workspaceId,
          [assigned],
          row.id,
          "task_assigned",
          `Task assigned: ${row.title}`,
        );
      return { row, assigned };
    });
    this.publish(auth, id, result.assigned);
    return result.row;
  }

  async remove(auth: AuthContext, id: number) {
    await this.db.transaction(async (manager) => {
      const row = await manager.findOne(WorkTask, {
        where: { id, workspaceId: auth.workspaceId },
        lock: { mode: "pessimistic_write" },
      });
      if (!row) throw new NotFoundException("Task not found.");
      if (!isManagement(auth.role) && row.creatorId !== auth.userId)
        throw new ForbiddenException(
          "Only the task owner or a management role can delete a task.",
        );
      await manager.delete(WorkTask, { id });
    });
    this.publish(auth, id);
  }

  async recommendations(auth: AuthContext, skillId: number) {
    if (!isManagement(auth.role))
      throw new ForbiddenException("Management access is required.");
    if (!(await this.db.manager.existsBy(Skill, { id: skillId })))
      throw new NotFoundException("Skill not found.");
    return this.db.query(
      `SELECT m.user_id AS id, p.display_name AS name,
          EXISTS (SELECT 1 FROM user_skills s WHERE s.user_id=m.user_id AND s.skill_id=$2) AS "skillMatch",
          (SELECT count(*)::int FROM work_tasks t WHERE t.workspace_id=m.workspace_id AND t.assignee_id=m.user_id
            AND t.status<>'done') AS "openTasks"
        FROM workspace_memberships m JOIN profiles p ON p.user_id=m.user_id
        WHERE m.workspace_id=$1 AND m.active AND m.role='employee'
        ORDER BY "skillMatch" DESC,"openTasks",p.display_name,m.user_id LIMIT 10`,
      [auth.workspaceId, skillId],
    ) as Promise<
      { id: number; name: string; skillMatch: boolean; openTasks: number }[]
    >;
  }

  async review(auth: AuthContext, id: number) {
    if (!isManagement(auth.role))
      throw new ForbiddenException("Management access is required.");
    const row = await this.db.transaction(async (manager) => {
      const task = await manager.findOne(WorkTask, {
        where: { id, workspaceId: auth.workspaceId },
        lock: { mode: "pessimistic_write" },
      });
      if (!task) throw new NotFoundException("Task not found.");
      if (task.status !== "done" && task.status !== "in_review")
        throw new ConflictException(
          "Move this task to In Review before approving it.",
        );
      if (task.reviewedAt) return task;
      task.reviewedAt = new Date();
      task.reviewerId = auth.userId;
      task.status = "done";
      return manager.save(task);
    });
    this.publish(auth, id);
    return row;
  }

  private async commentTask(auth: AuthContext, id: number) {
    if (!(await this.tasks.existsBy({ id, workspaceId: auth.workspaceId })))
      throw new NotFoundException("Task not found.");
  }
  async comments(auth: AuthContext, id: number) {
    await this.commentTask(auth, id);
    return this.db.query(
      `SELECT c.id,c.body,c.created_at AS "createdAt",p.display_name AS author,p.avatar
      FROM task_comments c JOIN profiles p ON p.user_id=c.author_id WHERE c.task_id=$1 ORDER BY c.id DESC LIMIT 50`,
      [id],
    );
  }
  async comment(auth: AuthContext, id: number, body: string) {
    const row = await this.db.transaction(async (manager) => {
      const task = await manager.findOne(WorkTask, {
        where: { id, workspaceId: auth.workspaceId },
        lock: { mode: "pessimistic_read" },
      });
      if (!task) throw new NotFoundException("Task not found.");
      return manager.save(
        manager.create(TaskComment, {
          taskId: id,
          authorId: auth.userId,
          body,
        }),
      );
    });
    this.publish(auth, id);
    return row;
  }
}
