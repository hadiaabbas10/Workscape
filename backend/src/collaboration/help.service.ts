import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, QueryFailedError, Repository } from "typeorm";
import { Skill } from "../database/entities";
import type { AuthContext } from "../identity/session";
import { canProvideHelp, PresenceService } from "../workspace/presence.service";
import { RealtimeEvents } from "../workspace/realtime-events";
import { ChatService } from "./chat.service";
import type { CreateHelpDto, HelpActionDto } from "./dto";
import { HelpCandidate, HelpHistory, HelpRequest } from "./entities";
import { NotificationsService } from "./notifications.service";

const activeStatuses = ["pending", "accepted", "in_progress"] as const;

@Injectable()
export class HelpService {
  constructor(
    private readonly db: DataSource,
    @InjectRepository(HelpRequest)
    private readonly requests: Repository<HelpRequest>,
    @InjectRepository(Skill) private readonly skills: Repository<Skill>,
    private readonly presence: PresenceService,
    private readonly chat: ChatService,
    private readonly notifications: NotificationsService,
    private readonly events: RealtimeEvents,
  ) {}

  async matches(auth: AuthContext, skillId: number) {
    if (!(await this.skills.existsBy({ id: skillId })))
      throw new NotFoundException("Skill not found.");
    const result = this.presence
      .live(auth.workspaceId)
      .filter(
        (player) => player.id !== auth.userId && canProvideHelp(player.status),
      );
    if (!result.length) return [];
    const ids = result.map((player) => player.id);
    const available = result
      .filter((player) => player.status === "available")
      .map((player) => player.id);
    return this.db.query(
      `
      SELECT u.id,p.display_name AS name,p.avatar
      FROM workspace_memberships m JOIN users u ON u.id=m.user_id
        JOIN workspaces w ON w.id=m.workspace_id JOIN profiles p ON p.user_id=u.id
        JOIN user_skills s ON s.user_id=u.id
      WHERE m.workspace_id=$1 AND m.active AND u.simulated=w.demo AND s.skill_id=$2
        AND u.username<>'demo_nauman_zafar'
        AND u.id=ANY($3::int[])
      ORDER BY (u.id=ANY($4::int[])) DESC,p.display_name,u.id
    `,
      [auth.workspaceId, skillId, ids, available],
    ) as Promise<{ id: number; name: string; avatar: number }[]>;
  }

  async create(auth: AuthContext, data: CreateHelpDto) {
    const candidates = await this.matches(auth, data.skillId);
    const users = candidates.map((candidate) => candidate.id);
    try {
      const request = await this.db.transaction(async (manager) => {
        const row = await manager.save(
          manager.create(HelpRequest, {
            ...data,
            workspaceId: auth.workspaceId,
            requesterId: auth.userId,
            status: "pending",
          }),
        );
        if (users.length)
          await manager.insert(
            HelpCandidate,
            users.map((userId, index) => ({
              requestId: row.id,
              userId,
              rank: index + 1,
            })),
          );
        await manager.insert(HelpHistory, {
          requestId: row.id,
          actorId: auth.userId,
          action: "created",
        });
        await this.notifications.record(
          manager,
          auth.workspaceId,
          users,
          row.id,
          "help_requested",
          "A coworker needs your help.",
        );
        return row;
      });
      this.events.emit({ workspaceId: auth.workspaceId }, "help:beacon", {
        userId: auth.userId,
        active: true,
      });
      this.events.emit(
        { workspaceId: auth.workspaceId, userIds: [...users, auth.userId] },
        "help:changed",
        { id: request.id },
      );
      this.notifications.changed(
        auth.workspaceId,
        users,
        data.priority === "urgent",
      );
      return { id: request.id, matches: candidates };
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { constraint?: string }).constraint ===
          "ux_help_active_requester"
      )
        throw new ConflictException(
          "Resolve or cancel your active beacon first.",
        );
      throw error;
    }
  }

  list(auth: AuthContext, before?: number, id?: number) {
    return this.db.query(
      `
      SELECT r.id,r.requester_id AS "requesterId",p.display_name AS "requesterName",
        r.helper_id AS "helperId",hp.display_name AS "helperName",
        CASE WHEN $2 IN (r.requester_id,r.helper_id) THEN r.conversation_id END AS "conversationId",
        r.description,r.priority,r.status,s.name AS skill,r.created_at AS "createdAt",
        EXISTS(SELECT 1 FROM help_candidates c WHERE c.request_id=r.id AND c.user_id=$2 AND NOT c.rejected) AS invited
      FROM help_requests r JOIN skills s ON s.id=r.skill_id JOIN profiles p ON p.user_id=r.requester_id
      LEFT JOIN profiles hp ON hp.user_id=r.helper_id
      WHERE r.workspace_id=$1 AND (r.requester_id=$2 OR r.helper_id=$2 OR
        EXISTS(SELECT 1 FROM help_candidates c WHERE c.request_id=r.id AND c.user_id=$2))
        AND ($3::int IS NULL OR r.id<$3) AND ($4::int IS NULL OR r.id=$4)
      ORDER BY r.id DESC LIMIT 75
    `,
      [auth.workspaceId, auth.userId, before ?? null, id ?? null],
    );
  }

  async detail(auth: AuthContext, id: number) {
    const row = await this.requests.findOneBy({
      id,
      workspaceId: auth.workspaceId,
    });
    if (!row) throw new NotFoundException("Help request not found.");
    const candidate = await this.db.manager.existsBy(HelpCandidate, {
      requestId: id,
      userId: auth.userId,
    });
    if (
      row.requesterId !== auth.userId &&
      row.helperId !== auth.userId &&
      !candidate
    )
      throw new ForbiddenException(
        "This help request was not shared with you.",
      );
    const history = await this.db.query(
      `SELECT h.action,h.created_at AS "createdAt",
      CASE WHEN $2 IN (r.requester_id,r.helper_id) OR h.actor_id=$2 THEN p.display_name ELSE NULL END AS actor
      FROM help_history h JOIN help_requests r ON r.id=h.request_id JOIN profiles p ON p.user_id=h.actor_id
      WHERE h.request_id=$1 ORDER BY h.id`,
      [id, auth.userId],
    );
    const matches =
      row.requesterId === auth.userId
        ? await this.db.query(
            `SELECT p.user_id AS id,p.display_name AS name,p.avatar,c.rejected FROM help_candidates c
        JOIN profiles p ON p.user_id=c.user_id WHERE c.request_id=$1 ORDER BY c.rank`,
            [id],
          )
        : [];
    const [request] = await this.list(auth, undefined, id);
    return {
      history,
      request,
      matches,
      description: row.description,
      status: row.status,
    };
  }

  async beacons(auth: AuthContext) {
    const rows = await this.requests
      .createQueryBuilder("request")
      .select("request.requesterId", "userId")
      .where("request.workspaceId = :id", { id: auth.workspaceId })
      .andWhere("request.status IN (:...statuses)", {
        statuses: activeStatuses,
      })
      .getRawMany<{ userId: number }>();
    return rows.map((row) => row.userId);
  }

  async act(auth: AuthContext, id: number, action: HelpActionDto["action"]) {
    const outcome = await this.db.transaction(async (manager) => {
      const row = await manager.findOne(HelpRequest, {
        where: { id, workspaceId: auth.workspaceId },
        lock: { mode: "pessimistic_write" },
      });
      if (!row) throw new NotFoundException("Help request not found.");
      const candidates = await manager.findBy(HelpCandidate, { requestId: id });
      const candidate = candidates.find(
        (member) => member.userId === auth.userId,
      );
      const owner = row.requesterId === auth.userId;
      const helper = row.helperId === auth.userId;
      const isCreatorOrHelper = owner || helper;
      const notify: number[] = [];
      if (action === "accept" || action === "reject") {
        if (!candidate)
          throw new ForbiddenException("You were not matched to this request.");
        if (row.status !== "pending" || candidate.rejected)
          throw new ConflictException("The request is no longer available.");
        if (action === "reject") {
          await manager.update(
            HelpCandidate,
            { requestId: id, userId: auth.userId },
            { rejected: true },
          );
        } else {
          const player = this.presence
            .live(auth.workspaceId)
            .find((person) => person.id === auth.userId);
          const eligible = (await manager.query(
            `SELECT 1 FROM workspace_memberships m JOIN user_skills s ON s.user_id=m.user_id
            WHERE m.workspace_id=$1 AND m.user_id=$2 AND m.active AND s.skill_id=$3`,
            [auth.workspaceId, auth.userId, row.skillId],
          )) as unknown[];
          if (!canProvideHelp(player?.status) || !eligible.length)
            throw new ConflictException(
              "Finish your break, meeting or focus session before accepting. The requested skill must still be on your profile.",
            );
          row.helperId = auth.userId;
          row.status = "accepted";
          row.conversationId = await this.chat.directIn(
            manager,
            auth.workspaceId,
            row.requesterId,
            auth.userId,
          );
          notify.push(row.requesterId);
          await this.notifications.record(
            manager,
            auth.workspaceId,
            notify,
            id,
            "help_accepted",
            "A coworker accepted your help beacon.",
          );
        }
      } else {
        if (action === "cancel" ? !owner : !isCreatorOrHelper)
          throw new ForbiddenException(
            "Only participants can change this request.",
          );
        if (
          action === "cancel" &&
          (row.status === "pending" ||
            row.status === "accepted" ||
            row.status === "in_progress")
        )
          row.status = "cancelled";
        else if (action === "start" && row.status === "accepted")
          row.status = "in_progress";
        else if (
          action === "resolve" &&
          (row.status === "accepted" || row.status === "in_progress")
        ) {
          row.status = "resolved";
          notify.push(
            ...[row.requesterId, row.helperId].filter(
              (user): user is number => user !== null && user !== auth.userId,
            ),
          );
          await this.notifications.record(
            manager,
            auth.workspaceId,
            notify,
            id,
            "help_resolved",
            "Your help request was resolved.",
          );
        } else
          throw new ConflictException(
            "That action is not available in the current stage.",
          );
      }
      await manager.save(row);
      await manager.insert(HelpHistory, {
        requestId: id,
        actorId: auth.userId,
        action: action === "reject" ? "rejected" : row.status,
      });
      return {
        row,
        notify,
        users: [row.requesterId, ...candidates.map((member) => member.userId)],
      };
    });
    this.events.emit(
      { workspaceId: auth.workspaceId, userIds: outcome.users },
      "help:changed",
      { id },
    );
    if (outcome.row.status === "resolved" || outcome.row.status === "cancelled")
      this.events.emit({ workspaceId: auth.workspaceId }, "help:beacon", {
        userId: outcome.row.requesterId,
        active: false,
      });
    this.notifications.changed(auth.workspaceId, outcome.notify);
    return {
      id,
      status: outcome.row.status,
      conversationId: outcome.row.conversationId,
    };
  }
}
