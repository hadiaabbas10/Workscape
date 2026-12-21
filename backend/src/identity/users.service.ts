import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, Repository } from "typeorm";
import {
  AuthSession,
  Profile,
  Role,
  Skill,
  User,
  Workspace,
  WorkspaceMembership,
} from "../database/entities";
import { DirectoryQuery, UpdateProfileDto } from "./dto";
import { AuthContext } from "./session";
import { RealtimeEvents } from "../workspace/realtime-events";

function directoryEntry(membership: WorkspaceMembership) {
  const { user, role, active } = membership;
  return {
    id: user.id,
    username: user.username,
    displayName: user.profile.displayName,
    bio: user.profile.bio,
    avatar: user.profile.avatar,
    simulated: user.simulated,
    skills: user.skills.map(({ id, name }) => ({ id, name })),
    role,
    active,
  };
}

@Injectable()
export class UsersService {
  constructor(
    private readonly database: DataSource,
    @InjectRepository(WorkspaceMembership)
    private readonly memberships: Repository<WorkspaceMembership>,
    @InjectRepository(Skill) private readonly skills: Repository<Skill>,
    private readonly realtime: RealtimeEvents,
  ) {}

  async me(auth: AuthContext) {
    const membership = await this.getMembership(auth, auth.userId);
    const { id, slug, name, demo } = membership.workspace;
    return {
      ...directoryEntry(membership),
      email: membership.user.email,
      workspace: { id, slug, name, demo },
    };
  }

  async getUser(auth: AuthContext, id: number) {
    return directoryEntry(await this.getMembership(auth, id));
  }

  private async getMembership(auth: AuthContext, userId: number) {
    const membership = await this.memberships.findOne({
      where: {
        workspaceId: auth.workspaceId,
        userId,
        ...(auth.role === Role.Employee && { active: true }),
      },
      relations: { user: { profile: true, skills: true }, workspace: true },
    });
    if (!membership)
      throw new NotFoundException("Employee not found in this workspace.");
    return membership;
  }

  async list(auth: AuthContext, query: DirectoryQuery) {
    const builder = this.memberships
      .createQueryBuilder("member")
      .innerJoinAndSelect("member.user", "employee")
      .innerJoinAndSelect("employee.profile", "profile")
      .leftJoinAndSelect("employee.skills", "skill")
      .where("member.workspaceId = :workspaceId", {
        workspaceId: auth.workspaceId,
      });
    if (auth.role === Role.Employee) builder.andWhere("member.active = true");
    if (query.role)
      builder.andWhere("member.role = :role", { role: query.role });
    if (query.q) {
      builder.andWhere(
        "(strpos(lower(profile.displayName), :search) > 0 OR strpos(employee.username, :search) > 0)",
        { search: query.q.toLowerCase() },
      );
    }
    if (query.skillId) {
      builder.innerJoin(
        "employee.skills",
        "matching_skill",
        "matching_skill.id = :skillId",
        { skillId: query.skillId },
      );
    }
    const members = await builder
      .orderBy("profile.displayName", "ASC")
      .addOrderBy("employee.id", "ASC")
      .take(100)
      .getMany();
    return members.map(directoryEntry);
  }

  async updateProfile(auth: AuthContext, dto: UpdateProfileDto) {
    if (Object.keys(dto).length > 0)
      await this.database.manager.update(Profile, { userId: auth.userId }, dto);
    const profile = await this.me(auth);
    if (dto.avatar !== undefined || dto.displayName !== undefined)
      this.realtime.profileChanged(
        auth.userId,
        profile.avatar,
        profile.displayName,
      );
    return profile;
  }

  listSkills() {
    return this.skills.find({ order: { name: "ASC" } });
  }

  async setSkills(auth: AuthContext, skillIds: number[]) {
    await this.database.transaction(async (manager) => {
      const user = await manager.findOneOrFail(User, {
        where: { id: auth.userId },
        lock: { mode: "pessimistic_write" },
      });
      const skills = await manager.findBy(Skill, { id: In(skillIds) });
      if (skills.length !== skillIds.length)
        throw new BadRequestException("One or more skills do not exist.");
      user.skills = skills;
      await manager.save(user);
    });
    return this.me(auth);
  }

  async changeMembership(
    auth: AuthContext,
    userId: number,
    change: { role: Role } | { active: boolean },
  ) {
    if (userId === auth.userId)
      throw new ForbiddenException(
        "You cannot change your own role or account status.",
      );
    if (auth.demo && "role" in change && change.role !== Role.Employee)
      throw new ForbiddenException(
        "Only the Head of Workscape has management authority in the demo.",
      );
    await this.database.transaction(async (manager) => {
      await manager.findOneOrFail(Workspace, {
        where: { id: auth.workspaceId },
        lock: { mode: "pessimistic_write" },
      });
      const actor = await manager.findOneBy(WorkspaceMembership, {
        userId: auth.userId,
        workspaceId: auth.workspaceId,
        active: true,
        role: Role.Administrator,
      });
      if (!actor)
        throw new ForbiddenException("Administrator access is required.");

      const target = { userId, workspaceId: auth.workspaceId };
      const result = await manager.update(WorkspaceMembership, target, change);
      if (!result.affected)
        throw new NotFoundException("Employee not found in this workspace.");
      if ("active" in change && !change.active)
        await manager.delete(AuthSession, target);
    });
    return this.getUser(auth, userId);
  }
}
