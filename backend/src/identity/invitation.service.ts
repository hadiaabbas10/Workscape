import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { createHash, randomBytes } from "node:crypto";
import { IsNull, Repository } from "typeorm";
import { Workspace, WorkspaceInvitation } from "../database/entities";
import type { AuthContext } from "./session";
import { CreateInvitationDto } from "./dto";

const digest = (token: string) =>
  createHash("sha256").update(token, "utf8").digest("hex");
const invalid = () =>
  new ConflictException("This invitation is invalid, expired, revoked or fully used.");

@Injectable()
export class InvitationService {
  constructor(
    @InjectRepository(WorkspaceInvitation)
    private readonly invites: Repository<WorkspaceInvitation>,
    @InjectRepository(Workspace)
    private readonly workspaces: Repository<Workspace>,
  ) {}

  async create(auth: AuthContext, input: CreateInvitationDto) {
    const workspace = await this.workspaces.findOneBy({ id: auth.workspaceId });
    if (!workspace) throw new NotFoundException("Workspace not found.");
    if (workspace.demo)
      throw new ForbiddenException("Demo workspaces cannot create public invitations.");
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + input.expiresInHours * 60 * 60_000);
    const row = await this.invites.save(
      this.invites.create({
        workspaceId: auth.workspaceId,
        createdBy: auth.userId,
        tokenHash: digest(token),
        maxUses: input.maxUses,
        expiresAt,
        revokedAt: null,
      }),
    );
    const origin = process.env.FRONTEND_ORIGIN ?? "http://localhost:3000";
    return {
      id: row.id,
      role: "employee",
      workspace: workspace.name,
      expiresAt,
      maxUses: row.maxUses,
      useCount: row.useCount,
      url: `${origin}/register?invite=${token}`,
    };
  }

  async preview(token: string) {
    if (!/^[a-f\d]{64}$/i.test(token)) throw invalid();
    const invite = await this.invites.findOne({
      where: { tokenHash: digest(token), revokedAt: IsNull() },
      relations: { workspace: true },
    });
    if (
      !invite || invite.workspace.demo ||
      invite.expiresAt.getTime() <= Date.now() || invite.useCount >= invite.maxUses
    )
      throw invalid();
    return {
      workspace: invite.workspace.name,
      role: "employee",
      expiresAt: invite.expiresAt,
      remainingUses: invite.maxUses - invite.useCount,
    };
  }

  async list(auth: AuthContext) {
    return this.invites.find({
      where: { workspaceId: auth.workspaceId },
      order: { createdAt: "DESC" },
      select: {
        id: true,
        workspaceId: true,
        createdBy: true,
        maxUses: true,
        useCount: true,
        expiresAt: true,
        revokedAt: true,
        createdAt: true,
      },
    });
  }

  async revoke(auth: AuthContext, id: string) {
    const invite = await this.invites.findOneBy({
      id,
      workspaceId: auth.workspaceId,
    });
    if (!invite) throw new NotFoundException("Invitation not found.");
    if (invite.revokedAt) return;
    await this.invites.update(
      { id, workspaceId: auth.workspaceId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

}
