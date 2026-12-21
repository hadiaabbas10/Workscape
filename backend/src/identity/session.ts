import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { IncomingHttpHeaders } from "node:http";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import type { CookieOptions, Request } from "express";
import { MoreThan, Repository } from "typeorm";
import { AuthSession, Role } from "../database/entities";
import { EXECUTIVE_DEMO_USERNAME, universityDemoEnabled } from "./demo-access";

export const SESSION_COOKIE = "workscape_session";
export const SESSION_SECONDS = 60 * 60;
export const JWT_ISSUER = "workscape";
export const JWT_AUDIENCE = "workscape-web";

export interface AuthContext {
  sessionId: string;
  userId: number;
  workspaceId: number;
  role: Role;
  automated?: true;
  executive?: boolean;
  demo?: boolean;
}

interface SessionRequest extends Request {
  auth?: AuthContext;
}

interface SessionClaims {
  sub: number;
  jti: string;
}

export function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure:
      process.env.NODE_ENV === "production" &&
      process.env.COOKIE_SECURE !== "false",
    path: "/api",
  };
}

function readToken(headers: IncomingHttpHeaders): string | undefined {
  const match = headers.authorization?.match(/^Bearer (\S+)$/i);
  if (match) return match[1];
  return headers.cookie?.match(/(?:^|;\s*)workscape_session=([^;]+)/)?.[1];
}

@Injectable()
export class SessionAccess {
  constructor(
    private readonly jwt: JwtService,
    @InjectRepository(AuthSession)
    private readonly sessions: Repository<AuthSession>,
  ) {}

  async authenticate(headers: IncomingHttpHeaders): Promise<AuthContext> {
    const token = readToken(headers);
    if (!token) throw new UnauthorizedException("Sign in to continue.");

    let claims: SessionClaims;
    try {
      claims = await this.jwt.verifyAsync<SessionClaims>(token, {
        algorithms: ["HS256"],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      });
    } catch {
      throw new UnauthorizedException("Sign in again to continue.");
    }
    if (
      !Number.isSafeInteger(claims.sub) ||
      typeof claims.jti !== "string" ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(claims.jti)
    ) {
      throw new UnauthorizedException("Sign in again to continue.");
    }
    return this.activeContext(claims.jti, claims.sub);
  }

  async activeContext(sessionId: string, userId: number): Promise<AuthContext> {
    const session = await this.sessions.findOne({
      where: {
        id: sessionId,
        userId,
        expiresAt: MoreThan(new Date()),
      },
      relations: { membership: { workspace: true, user: true } },
    });
    if (!session?.membership.active)
      throw new UnauthorizedException("Sign in again to continue.");
    const demo = session.membership.workspace.demo;
    if (demo && !universityDemoEnabled())
      throw new UnauthorizedException("Sign in again to continue.");
    return {
      sessionId: session.id,
      userId: session.userId,
      workspaceId: session.workspaceId,
      role: session.membership.role,
      demo,
      executive:
        demo &&
        session.membership.role === Role.Administrator &&
        session.membership.user.username === EXECUTIVE_DEMO_USERNAME,
    };
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly sessions: SessionAccess) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SessionRequest>();
    request.auth = await this.sessions.authenticate(request.headers);
    return true;
  }
}

const ROLES_KEY = "workscape:roles";
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles?.length) return true;
    const { auth } = context.switchToHttp().getRequest<SessionRequest>();
    if (!auth || !roles.includes(auth.role))
      throw new ForbiddenException(
        "Your workspace role cannot perform this action.",
      );
    return true;
  }
}

export const CurrentAuth = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<SessionRequest>().auth,
);
