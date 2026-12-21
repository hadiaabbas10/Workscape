import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Patch,
  Delete,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { Response } from "express";
import { Role } from "../database/entities";
import { AuthService } from "./auth.service";
import { InvitationService } from "./invitation.service";
import {
  DirectoryQuery,
  CreateInvitationDto,
  LoginDto,
  RegisterDto,
  SetAccountStatusDto,
  SetRoleDto,
  SetSkillsDto,
  UpdateProfileDto,
  PreviewInvitationDto,
} from "./dto";
import {
  AuthGuard,
  CurrentAuth,
  Roles,
  RolesGuard,
  SESSION_COOKIE,
  SESSION_SECONDS,
  sessionCookieOptions,
} from "./session";
import type { AuthContext } from "./session";
import { UsersService } from "./users.service";
import { EmployeeId, PositiveIdPipe } from "./validation";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  @Post("register")
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  register(@Body() input: RegisterDto) {
    return this.auth.register(input);
  }

  @Post("login")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  async login(
    @Body() input: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { token } = await this.auth.login(input);
    response.cookie(SESSION_COOKIE, token, {
      ...sessionCookieOptions(),
      maxAge: SESSION_SECONDS * 1000,
    });
    return { message: "Signed in." };
  }

  @Post("logout")
  @UseGuards(AuthGuard)
  @HttpCode(204)
  async logout(
    @CurrentAuth() auth: AuthContext,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.auth.logout(auth);
    response.clearCookie(SESSION_COOKIE, sessionCookieOptions());
  }

  @Get("me")
  @UseGuards(AuthGuard)
  @Header("Cache-Control", "no-store")
  me(@CurrentAuth() auth: AuthContext) {
    return this.users.me(auth);
  }
}

@Controller("invitations")
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.Manager, Role.Administrator)
export class InvitationsController {
  constructor(private readonly invitations: InvitationService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext) {
    return this.invitations.list(auth);
  }

  @Post()
  create(@CurrentAuth() auth: AuthContext, @Body() input: CreateInvitationDto) {
    return this.invitations.create(auth, input);
  }

  @Delete(":id")
  @HttpCode(204)
  async revoke(
    @CurrentAuth() auth: AuthContext,
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
  ) {
    await this.invitations.revoke(auth, id);
  }
}

@Controller("invitations")
export class InvitationPreviewController {
  constructor(private readonly invitations: InvitationService) {}

  @Post("preview")
  @Header("Cache-Control", "no-store")
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  preview(@Body() input: PreviewInvitationDto) {
    return this.invitations.preview(input.token);
  }
}

@Controller("users")
@UseGuards(AuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext, @Query() query: DirectoryQuery) {
    return this.users.list(auth, query);
  }

  @Patch("me")
  update(@CurrentAuth() auth: AuthContext, @Body() input: UpdateProfileDto) {
    return this.users.updateProfile(auth, input);
  }

  @Put("me/skills")
  setSkills(@CurrentAuth() auth: AuthContext, @Body() input: SetSkillsDto) {
    return this.users.setSkills(auth, input.skillIds);
  }

  @Get(":id")
  find(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
  ) {
    return this.users.getUser(auth, id);
  }

  @Patch(":id/role")
  @Roles(Role.Administrator)
  role(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
    @Body() input: SetRoleDto,
  ) {
    return this.users.changeMembership(auth, id, input);
  }

  @Patch(":id/status")
  @Roles(Role.Administrator)
  status(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
    @Body() input: SetAccountStatusDto,
  ) {
    return this.users.changeMembership(auth, id, input);
  }
}

@Controller("skills")
@UseGuards(AuthGuard)
export class SkillsController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list() {
    return this.users.listSkills();
  }
}
