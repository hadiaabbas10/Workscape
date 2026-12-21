import {
  ConflictException,
  ForbiddenException,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
  Logger,
} from "@nestjs/common";
import { DataSource, MoreThan } from "typeorm";
import { performance } from "node:perf_hooks";
import { AuthSession, Role, WorkspaceMembership } from "../database/entities";
import {
  EXECUTIVE_DEMO_USERNAME,
  universityDemoEnabled,
} from "../identity/demo-access";
import type { AuthContext } from "../identity/session";
import { ChatService } from "../collaboration/chat.service";
import { HelpService } from "../collaboration/help.service";
import { Message } from "../collaboration/entities";
import { NotificationsService } from "../collaboration/notifications.service";
import { EXECUTIVE_DESK, OfficeMap, Point } from "../workspace/office-map";
import { canProvideHelp, PresenceService } from "../workspace/presence.service";
import { RealtimeEvents } from "../workspace/realtime-events";
import { BookingService } from "./booking.service";
import { AdminService } from "./admin.service";
import { TaskService } from "./task.service";
import {
  Announcement,
  Booking,
  BookingParticipant,
  FocusSession,
  WorkTask,
} from "./entities";
import { DemoRoute } from "./demo-route";

type Agent = {
  auth: AuthContext;
  name: string;
  username: string;
  variant: number;
  deskId: string;
  path: Point[];
  target?: string;
  idleUntil: number;
  taskStage: number;
  taskId?: number;
  busyWalk: number;
  tourIndex: number;
};
type Scenario = {
  agents: Agent[];
  meeting?: {
    room: string;
    start: number;
    end: number;
    participants: number[];
  };
  scheduleRetryAt?: number;
  boardReady?: boolean;
};
const desks: Record<string, number> = {
  demo_hadia: 1,
  demo_ali: 2,
  demo_fatima: 3,
  demo_shahmir: 4,
  demo_abdullah: 5,
  demo_nauman_zafar: 6,
};
const checkInTitle = "Simulated team check-in";

@Injectable()
export class DemoService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(DemoService.name);
  private timer?: ReturnType<typeof setInterval>;
  private running?: Promise<void>;
  private lastDetails = 0;
  private readonly scenarios = new Map<number, Scenario>();
  private readonly paused = new Set<number>();
  constructor(
    private readonly db: DataSource,
    private readonly presence: PresenceService,
    private readonly office: OfficeMap,
    private readonly route: DemoRoute,
    private readonly events: RealtimeEvents,
    private readonly tasks: TaskService,
    private readonly rooms: BookingService,
    private readonly admin: AdminService,
    private readonly notifications: NotificationsService,
    private readonly help: HelpService,
    private readonly chat: ChatService,
  ) {}

  onModuleInit() {
    if (
      process.env.DISABLE_DEMO_AUTOMATION === "true" ||
      !universityDemoEnabled()
    )
      return;
    this.timer = setInterval(() => {
      if (this.running) return;
      this.running = this.tick()
        .catch((error) =>
          this.log.warn(
            error instanceof Error ? error.message : "Demo tick failed",
          ),
        )
        .finally(() => {
          this.running = undefined;
        });
    }, 65);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    return this.running;
  }

  private socket(agent: Agent) {
    return `agent:${agent.auth.userId}`;
  }
  private player(agent: Agent) {
    return this.presence
      .live(agent.auth.workspaceId)
      .find((player) => player.id === agent.auth.userId);
  }
  private send(workspaceId: number) {
    this.events.emit({ workspaceId }, "management:changed", { area: "demo" });
  }

  private async members(workspaceId?: number) {
    return this.db.manager.find(WorkspaceMembership, {
      where: {
        active: true,
        workspace: { demo: true, ...(workspaceId ? { id: workspaceId } : {}) },
        user: { simulated: true },
      },
      relations: { workspace: true, user: { profile: true } },
    });
  }

  async status(auth: AuthContext) {
    const member = await this.db.manager.findOne(WorkspaceMembership, {
      where: {
        workspaceId: auth.workspaceId,
        userId: auth.userId,
        active: true,
        workspace: { demo: true },
      },
      relations: { user: true },
    });
    if (!member)
      return { demo: false, enabled: false, running: false, canControl: false };
    return {
      demo: true,
      enabled: !this.paused.has(auth.workspaceId),
      running: this.presence
        .live(auth.workspaceId)
        .some((player) => player.automated),
      canControl:
        member.role === Role.Administrator ||
        member.user.username === "demo_hadia",
    };
  }

  async control(auth: AuthContext, action: "start" | "pause" | "reset") {
    if (!(await this.status(auth)).canControl)
      throw new ForbiddenException(
        "Only Hadia or a demo administrator can control this scenario.",
      );
    const id = auth.workspaceId;
    this.paused.add(id);
    await this.running;
    this.stop(id);
    if (action === "reset") {
      await this.db.transaction(async (manager) => {
        const deleted = (await manager.query(
          `DELETE FROM bookings b USING meeting_rooms r WHERE b.room_id=r.id AND r.workspace_id=$1 AND b.demo_generated RETURNING b.id`,
          [id],
        )) as [{ id: number }[], number];
        const bookingIds = (deleted[0] ?? []).map((row) => row.id);
        const tasks = (await manager.query(
          `DELETE FROM work_tasks WHERE workspace_id=$1 AND demo_generated RETURNING id`,
          [id],
        )) as [{ id: number }[], number];
        const taskIds = (tasks[0] ?? []).map((row) => row.id);
        await manager.query(
          `DELETE FROM notifications WHERE workspace_id=$1 AND
          ((kind='task_assigned' AND subject_id=ANY($2::int[])) OR
           (kind IN ('meeting_booked','meeting_changed','meeting_cancelled') AND subject_id=ANY($3::int[])))`,
          [id, taskIds, bookingIds],
        );
      });
      await this.rooms.refresh(id);
      this.events.emit({ workspaceId: id }, "management:changed", {
        area: "all",
      });
      this.events.emit({ workspaceId: id }, "notification:changed", {
        urgent: true,
      });
    }
    if (action !== "pause") {
      this.paused.delete(id);
    }
    this.send(id);
    return this.status(auth);
  }

  private stop(id: number) {
    const scene = this.scenarios.get(id);
    if (!scene) return;
    for (const agent of scene.agents) {
      const current = this.player(agent);
      if (!current?.automated) continue;
      const result = this.presence.leave(agent.auth, this.socket(agent));
      if (result?.offline) this.events.playerChanged(current, undefined, true);
    }
    this.scenarios.delete(id);
    this.send(id);
  }

  private async refreshScenarios() {
    const memberships = await this.members();
    const grouped = new Map<number, WorkspaceMembership[]>();
    for (const member of memberships) {
      const group = grouped.get(member.workspaceId) ?? [];
      group.push(member);
      grouped.set(member.workspaceId, group);
    }
    for (const [id, members] of grouped) {
      const people = this.presence.live(id);
      const humans = people.filter((player) => !player.automated);
      if (!humans.length) {
        this.paused.delete(id);
      }
      const hadia = members.find(
        (member) => member.user.username === "demo_hadia",
      );
      const hadiaSignedIn = hadia
        ? await this.db.manager.existsBy(AuthSession, {
            workspaceId: id,
            userId: hadia.userId,
            expiresAt: MoreThan(new Date()),
          })
        : false;
      const requested = humans.length > 0 || hadiaSignedIn;
      if (this.paused.has(id) || !requested) {
        this.stop(id);
        continue;
      }
      const head = members.find(
        (member) => member.user.username === EXECUTIVE_DEMO_USERNAME,
      );
      const executiveSignedIn =
        head &&
        (await this.db.manager.existsBy(AuthSession, {
          workspaceId: id,
          userId: head.userId,
          expiresAt: MoreThan(new Date()),
        }));
      let scene = this.scenarios.get(id);
      if (!scene) {
        scene = { agents: [] };
        this.scenarios.set(id, scene);
      }
      const active = new Set(
        members
          .filter(
            (member) => !executiveSignedIn || member.userId !== head?.userId,
          )
          .map((member) => member.userId),
      );
      for (const prior of scene.agents) {
        if (
          active.has(prior.auth.userId) &&
          !humans.some((player) => player.id === prior.auth.userId)
        )
          continue;
        const current = this.player(prior);
        if (
          current?.automated &&
          this.presence.leave(prior.auth, this.socket(prior))?.offline
        )
          this.events.playerChanged(current, undefined, true);
      }
      scene.agents = scene.agents.filter(
        (agent) =>
          active.has(agent.auth.userId) &&
          !humans.some((player) => player.id === agent.auth.userId),
      );
      for (const member of members) {
        const { user } = member;
        if (
          !active.has(user.id) ||
          !(user.username in desks) ||
          !user.profile ||
          humans.some((player) => player.id === user.id) ||
          scene.agents.some((agent) => agent.auth.userId === user.id)
        )
          continue;
        const executive =
          user.username === EXECUTIVE_DEMO_USERNAME &&
          member.role === Role.Administrator;
        const agent: Agent = {
          auth: {
            workspaceId: id,
            userId: user.id,
            role: member.role,
            sessionId: "internal-demo",
            automated: true,
            executive,
            demo: true,
          },
          name: user.profile.displayName,
          username: user.username,
          variant: user.profile.avatar,
          deskId: executive ? EXECUTIVE_DESK : `desk-${desks[user.username]}`,
          path: [],
          idleUntil: 0,
          taskStage: 0,
          busyWalk: 0,
          tourIndex: 0,
        };
        scene.agents.push(agent);
        const result = this.presence.join(
          agent.auth,
          { name: agent.name, simulated: true, variant: agent.variant },
          this.socket(agent),
        );
        this.events.playerChanged(result.player);
      }
      if (head && !scene.boardReady) {
        await this.seedBoard(id, head.userId, members);
        scene.boardReady = true;
      }
      if (
        (!scene.meeting || scene.meeting.end <= Date.now()) &&
        scene.agents.length >= 2 &&
        Date.now() >= (scene.scheduleRetryAt ?? 0)
      ) {
        scene.scheduleRetryAt = Date.now() + 30_000;
        if (head?.role === Role.Administrator)
          await this.schedule(scene, members, id, head.userId);
      }
      await this.handleHelp(scene);
      for (const agent of scene.agents) await this.work(agent, scene);
    }
    for (const id of this.scenarios.keys()) if (!grouped.has(id)) this.stop(id);
  }

  private changeSeat(agent: Agent, id: string, action: "sit" | "stand") {
    const result = this.presence.changeSeat(
      agent.auth,
      this.socket(agent),
      id,
      action,
    );
    if ("player" in result)
      this.events.playerChanged(result.player, result.priorRoom);
    return "player" in result;
  }

  private go(agent: Agent, target: string, point: Point) {
    const player = this.player(agent);
    if (!player?.automated) return;
    if (player.seatId) this.changeSeat(agent, player.seatId, "stand");
    const current = this.player(agent);
    if (current) {
      agent.path = this.route.between(agent.auth, current, point);
      agent.target = target;
      agent.idleUntil = 0;
    }
  }

  private async tick() {
    const now = Date.now();
    if (now - this.lastDetails >= 1400) {
      this.lastDetails = now;
      await this.refreshScenarios();
    }
    for (const scene of this.scenarios.values())
      for (const agent of scene.agents) {
        const player = this.player(agent);
        if (!player?.automated || !agent.path.length) continue;
        const next = agent.path[0];
        if (Math.hypot(next.x - player.x, next.y - player.y) < 2) {
          agent.path.shift();
          continue;
        }
        const moving = this.presence.walkAgent(
          agent.auth,
          this.socket(agent),
          next,
          performance.now(),
        );
        if (!moving) continue;
        if (!moving.player.moving && ++agent.busyWalk > 16) {
          agent.path = [];
          agent.target = undefined;
          agent.busyWalk = 0;
        } else if (moving.player.moving) agent.busyWalk = 0;
        this.events.playerChanged(moving.player, moving.priorRoom);
      }
  }

  private async schedule(
    scene: Scenario,
    members: WorkspaceMembership[],
    workspace: number,
    headId: number,
  ) {
    const organizer: AuthContext = {
      workspaceId: workspace,
      userId: headId,
      role: Role.Administrator,
      sessionId: "internal-demo",
      executive: true,
      automated: true,
      demo: true,
    };
    const prior = (await this.db.query(
      `SELECT b.id,b.start_at,b.end_at,r.map_room,
      ARRAY(SELECT user_id FROM booking_participants WHERE booking_id=b.id) AS participants
      FROM bookings b JOIN meeting_rooms r ON r.id=b.room_id
      WHERE r.workspace_id=$1 AND b.demo_generated AND b.cancelled_at IS NULL
        AND b.title=$2 AND r.map_room='Atlas meeting' AND r.enabled AND b.end_at>now()
      ORDER BY b.start_at LIMIT 1`,
      [workspace, checkInTitle],
    )) as {
      start_at: Date;
      end_at: Date;
      map_room: string;
      participants: number[];
    }[];
    if (prior[0]) {
      const row = prior[0];
      scene.meeting = {
        room: row.map_room,
        start: row.start_at.getTime(),
        end: row.end_at.getTime(),
        participants: row.participants,
      };
      return;
    }
    const { rooms } = await this.rooms.list(organizer);
    const chosen = members.map((member) => member.userId);
    const start = Date.now() + 30_000,
      end = start + 300_000;
    for (const room of rooms.filter(
      (room) => room.enabled && room.mapRoom === "Atlas meeting",
    )) {
      try {
        await this.rooms.save(organizer, room.id, {
          title: checkInTitle,
          agenda: "Share progress, blockers and the next Kanban handoff.",
          participants: chosen,
          startAt: new Date(start).toISOString(),
          endAt: new Date(end).toISOString(),
          private: true,
        });
        scene.meeting = {
          room: room.mapRoom,
          start,
          end,
          participants: chosen,
        };
        return;
      } catch (error) {
        if (!(error instanceof Error)) throw error;
        this.log.warn(
          `Demo stand-up scheduling failed in ${room.name}: ${error.message}`,
        );
      }
    }
  }

  private async work(agent: Agent, scene: Scenario) {
    const player = this.player(agent);
    if (!player?.automated) return;
    const now = Date.now(),
      meeting = scene.meeting;
    if (
      meeting &&
      meeting.participants.includes(agent.auth.userId) &&
      meeting.start <= now &&
      now < meeting.end
    ) {
      if (agent.target !== "meeting")
        this.go(
          agent,
          "meeting",
          meeting.room === "Atlas meeting"
            ? { x: 136, y: 166 }
            : { x: 819, y: 164 },
        );
      return;
    }
    if (agent.path.length) return;
    const chair = this.office.workstation(agent.deskId);
    if (!chair) return;
    if (agent.auth.executive)
      return this.workExecutive(agent, player, chair.exit);
    if (agent.target === "cafe") {
      if (!agent.idleUntil) {
        agent.idleUntil = now + 6000;
        return;
      }
      if (now < agent.idleUntil) return;
      this.go(agent, "desk", chair.exit);
      return;
    }
    if (player.seatId !== agent.deskId) {
      if (
        agent.target === "desk" &&
        Math.hypot(player.x - chair.exit.x, player.y - chair.exit.y) <= 18
      ) {
        if (!this.changeSeat(agent, agent.deskId, "sit")) {
          agent.target = undefined;
          return;
        }
        agent.idleUntil = now + 6000;
      } else this.go(agent, "desk", chair.exit);
      return;
    }
    if (agent.taskStage === 0) {
      const task = await this.db.manager.findOneBy(WorkTask, {
        workspaceId: agent.auth.workspaceId,
        creatorId: agent.auth.userId,
        demoGenerated: true,
      });
      const current =
        task ??
        (await this.tasks.create(agent.auth, {
          title: `Simulated work · ${agent.name}`,
          description: "This task is performed by a rule-based demo employee.",
          priority: "normal",
          assigneeId: agent.auth.userId,
        }));
      if (!current) return;
      agent.taskId = current.id;
      agent.taskStage =
        current.status === "done"
          ? 3
          : current.status === "in_progress"
            ? 2
            : 1;
      return;
    }
    if (now < agent.idleUntil) return;
    if (agent.taskId && agent.taskStage < 3) {
      const next = agent.taskStage === 1 ? "in_progress" : "done";
      try {
        await this.tasks.update(agent.auth, agent.taskId, { status: next });
        agent.taskStage++;
      } catch {
        agent.taskId = undefined;
        agent.taskStage = 3;
      }
      agent.idleUntil = now + 9000;
      return;
    }
    if (agent.username === "demo_ali") {
      agent.idleUntil = now + 8000;
      return;
    }
    this.go(agent, "cafe", { x: 121, y: 357 });
  }

  private async seedBoard(
    workspaceId: number,
    headId: number,
    members: WorkspaceMembership[],
  ) {
    const auth: AuthContext = {
      workspaceId,
      userId: headId,
      role: Role.Administrator,
      sessionId: "internal-demo",
      executive: true,
      automated: true,
      demo: true,
    };
    const samples = [
      [
        "audit",
        "Audit the sign-up handoff",
        "Check keyboard order and copy for joining from a new account.",
        "fatima",
        "urgent",
        "todo",
        "Design",
      ],
      [
        "rooms",
        "Map meeting-room capacity",
        "Review the room schedule and label places for small meetings.",
        "shahmir",
        "normal",
        "todo",
        "Operations",
      ],
      [
        "query",
        "Review reporting query indexes",
        "Compare the query plan for the weekly collaboration report.",
        "ali",
        "urgent",
        "in_progress",
        "Data",
      ],
      [
        "handoff",
        "Write the weekly team handoff",
        "Summarize the release risks and the next owners.",
        "hadia",
        "normal",
        "in_progress",
        "Planning",
      ],
      [
        "errors",
        "Verify API validation messages",
        "Check meaningful 400 errors for invalid reservation time ranges.",
        "abdullah",
        "normal",
        "in_review",
        "API",
      ],
      [
        "guide",
        "Update the new teammate checklist",
        "Document joining the office and using the personal workstation.",
        "fatima",
        "low",
        "in_review",
        "Onboarding",
      ],
      [
        "access",
        "Verify workspace access boundaries",
        "Confirm employees cannot reach administrator controls.",
        "abdullah",
        "urgent",
        "done",
        "Security",
      ],
      [
        "profile",
        "Polish the employee profile",
        "Check names, avatars and skill tags on the employee directory.",
        "hadia",
        "low",
        "done",
        "Frontend",
      ],
      [
        "registration-validation",
        "Implement registration validation",
        "Check username, password, email and cross-field validation states at desktop and mobile sizes.",
        "hadia",
        "urgent",
        "in_review",
        "Validation",
      ],
      [
        "api-endpoints",
        "Test authenticated API endpoints",
        "Verify workspace-scoped success, conflict and permission responses for the release candidate.",
        "hadia",
        "normal",
        "todo",
        "Testing",
      ],
      [
        "database-docs",
        "Update database relationship documentation",
        "Record meeting and focus relationships and check the demonstration seed behavior.",
        "hadia",
        "low",
        "done",
        "Documentation",
      ],
      [
        "help-matching",
        "Verify skill-based help matching",
        "Exercise a PostgreSQL request from creation through acceptance and resolution.",
        "ali",
        "urgent",
        "in_review",
        "Collaboration",
      ],
      [
        "sprint-agenda",
        "Prepare sprint planning agenda",
        "Collect release risks, dependencies, owners and the next demonstration checkpoints.",
        "fatima",
        "normal",
        "todo",
        "Planning",
      ],
      [
        "presence-reconnect",
        "Test reconnect and availability recovery",
        "Confirm reconnect restores presence without duplicate employee avatars.",
        "shahmir",
        "normal",
        "in_progress",
        "Realtime",
      ],
      [
        "permissions-review",
        "Review role permissions",
        "Verify employee, manager and administrator controls remain independently guarded.",
        "abdullah",
        "urgent",
        "done",
        "Security",
      ],
    ] as const;
    for (const [
      key,
      title,
      description,
      username,
      priority,
      status,
      label,
    ] of samples) {
      const employee = members.find(
        (member) => member.user.username === "demo_" + username,
      );
      if (employee) {
        const task = await this.tasks.create(
          auth,
          {
            title,
            description,
            assigneeId: employee.userId,
            priority,
            labels: [label],
            dueAt: new Date(
              Date.now() +
                ((samples.findIndex((row) => row[0] === key) % 5) + 1) *
                  86400000,
            ).toISOString(),
          },
          { key, status },
        );
        const current =
          task ??
          (await this.db.manager.findOneBy(WorkTask, {
            workspaceId,
            demoKey: key,
          }));
        const note =
          key === "handoff"
            ? "Please include release blockers and the next owner."
            : key === "rooms"
              ? "Keep each participant list within the selected room capacity."
              : undefined;
        if (current && note) {
          const existing = await this.db.query(
            "SELECT 1 FROM task_comments WHERE task_id=$1 AND author_id=$2 AND body=$3 LIMIT 1",
            [current.id, headId, note],
          );
          if (!existing.length)
            await this.tasks.comment(auth, current.id, note);
        }
      }
    }
    await this.seedConversationHistory(workspaceId, members);
    await this.seedAnnouncements(auth);
    await this.seedMeetings(auth, members);
    await this.seedFocus(workspaceId, members);
  }

  private async seedConversationHistory(
    workspaceId: number,
    members: WorkspaceMembership[],
  ) {
    const hadia = members.find((item) => item.user.username === "demo_hadia");
    if (!hadia) return;
    const samples = [
      {
        username: "demo_ali",
        body: "I reviewed the reporting query. The index check is ready for review.",
      },
      {
        username: "demo_fatima",
        body: "The onboarding checklist and form review are ready for the afternoon.",
      },
      {
        username: "demo_shahmir",
        body: "Reconnect coverage is in progress. I will post the edge cases before planning.",
      },
    ];
    for (const sample of samples) {
      const author = members.find(
        (item) => item.user.username === sample.username,
      );
      if (!author) continue;
      const conversationId = await this.chat.directIn(
        this.db.manager,
        workspaceId,
        hadia.userId,
        author.userId,
      );
      const marker = `[Demo history · ${sample.username}]`;
      if (
        await this.db.manager.existsBy(Message, {
          conversationId,
          body: marker,
        })
      )
        continue;
      const auth: AuthContext = {
        workspaceId,
        userId: author.userId,
        role: author.role,
        sessionId: "internal-demo",
        automated: true,
        demo: true,
      };
      await this.chat.send(auth, conversationId, marker);
      await this.chat.send(auth, conversationId, sample.body);
      await this.db.query(
        "UPDATE conversation_members SET last_read_id=0 WHERE conversation_id=$1 AND user_id=$2",
        [conversationId, hadia.userId],
      );
    }
  }

  private async seedAnnouncements(auth: AuthContext) {
    const title = "Welcome to the Workscape release room";
    if (
      await this.db.manager.existsBy(Announcement, {
        workspaceId: auth.workspaceId,
        authorId: auth.userId,
        title,
      })
    )
      return;
    await this.admin.announce(auth, {
      title,
      body: "This week we are finishing the registration flow, meeting schedule, collaboration checks and demo rehearsal. Share blockers in the workspace conversation and keep task updates current.",
    });
  }

  private async seedMeetings(
    auth: AuthContext,
    members: WorkspaceMembership[],
  ) {
    const { rooms } = await this.rooms.list(auth);
    const atlas = rooms.find((room) => room.mapRoom === "Atlas meeting");
    const participants = members.map((member) => member.userId);
    if (!atlas?.enabled || participants.length < 2) return;
    const now = Date.now();
    const samples = [
      {
        roomId: atlas.id,
        title: "Previous release retrospective",
        start: now - 4 * 86400000,
        end: now - 4 * 86400000 + 45 * 60000,
      },
      {
        roomId: atlas.id,
        title: "Sprint planning",
        start: now + 90 * 60000,
        end: now + 150 * 60000,
      },
      {
        roomId: atlas.id,
        title: "Registration and API review",
        start: now + 24 * 3600000,
        end: now + 25 * 3600000,
      },
    ];
    const notifications: number[] = [];
    for (const sample of samples) {
      const exists = await this.db.manager.existsBy(Booking, {
        organizerId: auth.userId,
        title: sample.title,
        demoGenerated: true,
      });
      if (exists) continue;
      if (sample.start > now) {
        try {
          await this.rooms.save(auth, atlas.id, {
            title: sample.title,
            agenda: "Review progress, owners and release checkpoints.",
            startAt: new Date(sample.start).toISOString(),
            endAt: new Date(sample.end).toISOString(),
            participants,
            private: false,
          });
        } catch (error) {
          if (!(error instanceof ConflictException)) throw error;
        }
        continue;
      }
      await this.db.transaction(async (manager) => {
        const booking = await manager.save(
          manager.create(Booking, {
            roomId: sample.roomId,
            organizerId: auth.userId,
            title: sample.title,
            agenda:
              sample.title === "Sprint planning"
                ? "Review release risks, owners, dependencies and the next delivery checkpoints."
                : "Share progress, blockers and follow-up owners.",
            private: false,
            cancelledAt: null,
            demoGenerated: true,
            startAt: new Date(sample.start),
            endAt: new Date(sample.end),
          }),
        );
        await manager.insert(
          BookingParticipant,
          participants.map((userId) => ({ bookingId: booking.id, userId })),
        );
        await this.notifications.recordManagement(
          manager,
          auth.workspaceId,
          participants.filter((id) => id !== auth.userId),
          booking.id,
          "meeting_booked",
          `Meeting invitation: ${booking.title}`,
        );
      });
      notifications.push(...participants.filter((id) => id !== auth.userId));
    }
    await this.rooms.refresh(auth.workspaceId);
    this.notifications.changed(auth.workspaceId, [...new Set(notifications)]);
  }

  private async seedFocus(workspaceId: number, members: WorkspaceMembership[]) {
    const hadia = members.find(
      (member) => member.user.username === "demo_hadia",
    );
    const task = await this.db.manager.findOneBy(WorkTask, {
      workspaceId,
      demoKey: "handoff",
    });
    if (
      !hadia ||
      !task ||
      (await this.db.manager.existsBy(FocusSession, {
        workspaceId,
        userId: hadia.userId,
        taskId: task.id,
        status: "completed",
      }))
    )
      return;
    const finishedAt = new Date(Date.now() - 2 * 3600000);
    await this.db.manager.save(
      this.db.manager.create(FocusSession, {
        workspaceId,
        userId: hadia.userId,
        taskId: task.id,
        durationMs: 25 * 60000,
        remainingMs: 0,
        status: "completed",
        endsAt: null,
        finishedAt,
      }),
    );
  }

  private async workExecutive(
    agent: Agent,
    player: NonNullable<ReturnType<DemoService["player"]>>,
    exit: Point,
  ) {
    const now = Date.now();
    const rounds = [
      { x: 449, y: 407 },
      { x: 591, y: 125 },
      { x: 857, y: 415 },
    ];
    if (agent.target === "tour") {
      if (!agent.idleUntil) {
        const tour = agent.tourIndex % 3;
        const employees = (await this.members(agent.auth.workspaceId)).filter(
          (member) =>
            member.user.username !== agent.username &&
            member.role === Role.Employee,
        );
        const recipient = employees[tour];
        if (recipient)
          await this.tasks.create(
            agent.auth,
            {
              title: [
                "Review the weekly team handoff",
                "Check the employee directory updates",
                "Verify the room schedule labels",
              ][tour],
              description:
                "[Simulated executive assignment] A brief follow-up from Nauman Zafar’s office visit.",
              assigneeId: recipient.userId,
              priority: "normal",
              labels: ["Planning"],
              dueAt: new Date(now + 5 * 86400000).toISOString(),
            },
            { key: `executive-tour-${tour}`, status: "todo" },
          );
        const channels = await this.chat.list(agent.auth);
        const local = channels.find(
          (channel: { kind: string; id: number }) => channel.kind === "room",
        );
        if (local)
          await this.chat.send(
            agent.auth,
            local.id,
            "[Simulated executive visit] Checking the board and the team’s open work.",
          );
        agent.idleUntil = now + 5000;
      } else if (now >= agent.idleUntil) this.go(agent, "desk", exit);
      return;
    }
    if (player.seatId !== agent.deskId) {
      if (
        agent.target === "desk" &&
        Math.hypot(player.x - exit.x, player.y - exit.y) < 16 &&
        this.changeSeat(agent, agent.deskId, "sit")
      ) {
        agent.idleUntil = now + 10_000;
        const tasks = await this.tasks.list(agent.auth);
        const completed = tasks.find(
          (task) =>
            task.demoGenerated && task.status === "done" && !task.reviewedAt,
        );
        if (completed) await this.tasks.review(agent.auth, completed.id);
      } else this.go(agent, "desk", exit);
      return;
    }
    if (now >= agent.idleUntil) {
      this.go(agent, "tour", rounds[agent.tourIndex % rounds.length]);
      agent.tourIndex++;
    }
  }

  private async handleHelp(scene: Scenario) {
    for (const agent of scene.agents) {
      const player = this.player(agent);
      if (!player?.automated || !canProvideHelp(player.status)) continue;
      const [request] = (await this.db.query(
        `SELECT r.id,s.name FROM help_requests r
        JOIN help_candidates c ON c.request_id=r.id JOIN skills s ON s.id=r.skill_id
        WHERE r.workspace_id=$1 AND c.user_id=$2 AND NOT c.rejected AND r.status='pending'
        ORDER BY CASE r.priority WHEN 'urgent' THEN 0 ELSE 1 END,r.id LIMIT 1`,
        [agent.auth.workspaceId, agent.auth.userId],
      )) as { id: number; name: string }[];
      if (!request) continue;
      try {
        const accepted = await this.help.act(agent.auth, request.id, "accept");
        if (accepted.conversationId) {
          await this.help.act(agent.auth, request.id, "start");
          await this.chat.send(
            agent.auth,
            accepted.conversationId,
            `[Simulated employee] I can help with ${request.name}. Share what you tried and the result you expected so we can narrow it down.`,
          );
        }
      } catch {
        /* A coworker may claim the request before this tick. */
      }
    }
  }
}
