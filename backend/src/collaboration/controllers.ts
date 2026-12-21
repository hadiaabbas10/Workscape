import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { AuthGuard, CurrentAuth } from "../identity/session";
import type { AuthContext } from "../identity/session";
import { EmployeeId, PositiveIdPipe } from "../identity/validation";
import { ChatService } from "./chat.service";
import {
  CreateHelpDto,
  DirectDto,
  HelpActionDto,
  MessageDto,
  ReadDto,
} from "./dto";
import { HelpService } from "./help.service";
import { NotificationsService } from "./notifications.service";

@Controller("conversations")
@UseGuards(AuthGuard)
export class ChatController {
  constructor(private readonly chat: ChatService) {}
  @Get() list(
    @CurrentAuth() auth: AuthContext,
    @Query("meetingId") meetingId?: string,
  ) {
    return this.chat.list(
      auth,
      meetingId === undefined
        ? undefined
        : new PositiveIdPipe().transform(meetingId),
    );
  }
  @Post("direct")
  @HttpCode(200)
  direct(@CurrentAuth() auth: AuthContext, @Body() input: DirectDto) {
    return this.chat.direct(auth, input.userId);
  }
  @Get(":id/messages")
  messages(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
    @Query("before") before?: string,
  ) {
    return this.chat.history(
      auth,
      id,
      before === undefined ? undefined : new PositiveIdPipe().transform(before),
    );
  }
  @Post(":id/messages")
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  send(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
    @Body() input: MessageDto,
  ) {
    return this.chat.send(auth, id, input.body);
  }
  @Patch(":id/read")
  @HttpCode(204)
  read(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
    @Body() input: ReadDto,
  ) {
    return this.chat.read(auth, id, input.through);
  }
}

@Controller("help-requests")
@UseGuards(AuthGuard)
export class HelpController {
  constructor(private readonly help: HelpService) {}
  @Get() list(
    @CurrentAuth() auth: AuthContext,
    @Query("before") before?: string,
  ) {
    return this.help.list(
      auth,
      before === undefined ? undefined : new PositiveIdPipe().transform(before),
    );
  }
  @Get("beacons") beacons(@CurrentAuth() auth: AuthContext) {
    return this.help.beacons(auth);
  }
  @Get("matches") matches(
    @CurrentAuth() auth: AuthContext,
    @Query("skillId", PositiveIdPipe) skillId: string,
  ) {
    return this.help.matches(auth, Number(skillId));
  }
  @Get(":id") detail(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
  ) {
    return this.help.detail(auth, id);
  }
  @Post()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 12, ttl: 60000 } })
  create(@CurrentAuth() auth: AuthContext, @Body() input: CreateHelpDto) {
    return this.help.create(auth, input);
  }
  @Patch(":id") action(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
    @Body() input: HelpActionDto,
  ) {
    return this.help.act(auth, id, input.action);
  }
}

@Controller("notifications")
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(private readonly inbox: NotificationsService) {}
  @Get() list(
    @CurrentAuth() auth: AuthContext,
    @Query("before") before?: string,
  ) {
    return this.inbox.list(
      auth,
      before === undefined ? undefined : new PositiveIdPipe().transform(before),
    );
  }
  @Patch("read-all") @HttpCode(204) readAll(@CurrentAuth() auth: AuthContext) {
    return this.inbox.read(auth);
  }
  @Patch(":id/read")
  @HttpCode(204)
  read(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
  ) {
    return this.inbox.read(auth, id);
  }
}
