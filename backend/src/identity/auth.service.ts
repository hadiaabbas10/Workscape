import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import * as bcrypt from "bcrypt";
import { createHash, randomUUID } from "node:crypto";
import { DataSource, LessThan, QueryFailedError, Repository } from "typeorm";
import {
  AuthSession,
  Profile,
  Role,
  User,
  Workspace,
  WorkspaceMembership,
  WorkspaceInvitation,
} from "../database/entities";
import { LoginDto, RegisterDto } from "./dto";
import { universityDemoEnabled } from "./demo-access";
import {
  AuthContext,
  JWT_AUDIENCE,
  JWT_ISSUER,
  SESSION_SECONDS,
} from "./session";

// A fixed valid bcrypt hash keeps unknown-account and known-account login checks comparable.
const FALLBACK_HASH =
  "$2b$12$lgwwRElCS0M959AxqnRCKuHt/tZRGguU7NIdtPRVbWoO6.ja69FYu";

@Injectable()
export class AuthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly jwt: JwtService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(AuthSession)
    private readonly sessions: Repository<AuthSession>,
  ) {}

  async register(dto: RegisterDto) {
    const { email, username, displayName, password, invitationToken } = dto;
    const duplicate = () =>
      new ConflictException("The username or email is already registered.");
    if (
      username.startsWith("demo_") ||
      email.endsWith("@demo.workscape.invalid")
    ) {
      throw new ConflictException(
        "That username or email is reserved for the demo.",
      );
    }
    if (await this.users.exists({ where: [{ email }, { username }] }))
      throw duplicate();

    const passwordHash = await bcrypt.hash(password, 12);
    try {
      return await this.dataSource.transaction(async (manager) => {
        let workspace: Workspace;
        if (invitationToken) {
          const [invitation] = (await manager.query(
            `SELECT i.id,i.workspace_id AS "workspaceId",i.use_count AS "useCount",i.max_uses AS "maxUses",i.expires_at AS "expiresAt",i.revoked_at AS "revokedAt"
             FROM workspace_invitations i JOIN workspaces w ON w.id=i.workspace_id
             WHERE i.token_hash=$1 AND w.demo=false FOR UPDATE OF i`,
            [createHash("sha256").update(invitationToken).digest("hex")],
          )) as {
            id: string;
            workspaceId: number;
            useCount: number;
            maxUses: number;
            expiresAt: Date;
            revokedAt: Date | null;
          }[];
          if (
            !invitation || invitation.revokedAt ||
            invitation.expiresAt.getTime() <= Date.now() ||
            invitation.useCount >= invitation.maxUses
          )
            throw new ConflictException("This invitation is invalid, expired, revoked or fully used.");
          workspace = await manager.findOneByOrFail(Workspace, {
            id: invitation.workspaceId,
            demo: false,
          });
          await manager.update(WorkspaceInvitation, invitation.id, {
            useCount: invitation.useCount + 1,
          });
        } else {
          workspace = await manager.findOneByOrFail(Workspace, {
            slug: "main",
            demo: false,
          });
        }
        const user = await manager.save(
          manager.create(User, { email, username, passwordHash }),
        );
        await manager.insert(Profile, { userId: user.id, displayName });
        await manager.insert(WorkspaceMembership, {
          userId: user.id,
          workspaceId: workspace.id,
          role: Role.Employee,
        });
        return { id: user.id, username, displayName };
      });
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === "23505"
      ) {
        throw duplicate();
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.users
      .createQueryBuilder("user")
      .addSelect("user.passwordHash")
      .where("user.email = :identifier OR user.username = :identifier", {
        identifier: dto.identifier,
      })
      .getOne();
    const valid = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? FALLBACK_HASH,
    );
    const invalidLogin = () =>
      new UnauthorizedException("Invalid credentials or workspace.");
    if (!user || !valid || (user.simulated && !universityDemoEnabled()))
      throw invalidLogin();
    return this.dataSource.transaction(async (manager) => {
      const workspace = await manager.findOneBy(Workspace, {
        slug: dto.workspace,
      });
      if (!workspace || user.simulated !== workspace.demo) throw invalidLogin();
      const membership = await manager.findOne(WorkspaceMembership, {
        where: { userId: user.id, workspaceId: workspace.id, active: true },
        lock: { mode: "pessimistic_write" },
      });
      if (!membership) throw invalidLogin();

      const sessionId = randomUUID();
      const token = await this.jwt.signAsync(
        { sub: user.id },
        {
          jwtid: sessionId,
          expiresIn: SESSION_SECONDS,
          issuer: JWT_ISSUER,
          audience: JWT_AUDIENCE,
        },
      );
      await manager.delete(AuthSession, { expiresAt: LessThan(new Date()) });
      await manager.insert(AuthSession, {
        id: sessionId,
        userId: user.id,
        workspaceId: membership.workspaceId,
        expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000),
      });
      return { token };
    });
  }

  async logout(auth: AuthContext) {
    await this.sessions.delete({ id: auth.sessionId, userId: auth.userId });
  }
}
