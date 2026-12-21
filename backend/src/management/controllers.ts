import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { Role } from "../database/entities";
import { AuthGuard, CurrentAuth, Roles, RolesGuard } from "../identity/session";
import type { AuthContext } from "../identity/session";
import { EmployeeId, PositiveIdPipe } from "../identity/validation";
import { Param } from "@nestjs/common";
import { AdminService } from "./admin.service";
import { BookingService } from "./booking.service";
import {
  AnnouncementDto,
  AssignmentQueryDto,
  BookingDto,
  FocusActionDto,
  FocusDto,
  RoomDto,
  TaskDto,
  TaskCommentDto,
  UpdateTaskDto,
} from "./dto";
import { FocusService } from "./focus.service";
import { TaskService } from "./task.service";

@Controller("tasks")
@UseGuards(AuthGuard, RolesGuard)
export class TasksController {
  constructor(private readonly tasks: TaskService) {}
  @Get() list(@CurrentAuth() auth: AuthContext) {
    return this.tasks.list(auth);
  }
  @Get(":id/comments")
  comments(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
  ) {
    return this.tasks.comments(auth, id);
  }
  @Post(":id/comments")
  comment(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
    @Body() input: TaskCommentDto,
  ) {
    return this.tasks.comment(auth, id, input.body);
  }
  @Post() create(@CurrentAuth() auth: AuthContext, @Body() input: TaskDto) {
    return this.tasks.create(auth, input);
  }
  @Get("recommendations")
  @Roles(Role.Manager, Role.Administrator)
  recommend(
    @CurrentAuth() auth: AuthContext,
    @Query() input: AssignmentQueryDto,
  ) {
    return this.tasks.recommendations(auth, input.skillId);
  }
  @Post(":id/review")
  @HttpCode(200)
  @Roles(Role.Manager, Role.Administrator)
  review(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
  ) {
    return this.tasks.review(auth, id);
  }
  @Patch(":id") update(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
    @Body() input: UpdateTaskDto,
  ) {
    return this.tasks.update(auth, id, input);
  }
  @Delete(":id") @HttpCode(204) remove(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
  ) {
    return this.tasks.remove(auth, id);
  }
}

@Controller("rooms")
@UseGuards(AuthGuard, RolesGuard)
export class RoomsController {
  constructor(private readonly bookings: BookingService) {}
  @Get() list(@CurrentAuth() auth: AuthContext) {
    return this.bookings.list(auth);
  }
  @Post(":id/bookings") create(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
    @Body() input: BookingDto,
  ) {
    return this.bookings.save(auth, id, input);
  }
  @Patch(":id/bookings/:bookingId") update(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) room: number,
    @Param("bookingId", PositiveIdPipe) booking: string,
    @Body() input: BookingDto,
  ) {
    return this.bookings.save(auth, room, input, Number(booking));
  }
  @Delete(":id/bookings/:bookingId") @HttpCode(204) cancel(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) room: number,
    @Param("bookingId", PositiveIdPipe) booking: string,
  ) {
    return this.bookings.cancel(auth, room, Number(booking));
  }
  @Patch(":id")
  @Roles(Role.Administrator)
  updateRoom(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
    @Body() input: RoomDto,
  ) {
    return this.bookings.updateRoom(auth, id, input);
  }
}

@Controller("focus")
@UseGuards(AuthGuard)
export class FocusController {
  constructor(private readonly focus: FocusService) {}
  @Get() list(@CurrentAuth() auth: AuthContext) {
    return this.focus.list(auth);
  }
  @Post() start(@CurrentAuth() auth: AuthContext, @Body() input: FocusDto) {
    return this.focus.start(auth, input);
  }
  @Patch(":id") act(
    @CurrentAuth() auth: AuthContext,
    @EmployeeId(PositiveIdPipe) id: number,
    @Body() input: FocusActionDto,
  ) {
    return this.focus.act(auth, id, input.action);
  }
}

@Controller("announcements")
@UseGuards(AuthGuard, RolesGuard)
export class AnnouncementsController {
  constructor(private readonly admin: AdminService) {}
  @Get() list(@CurrentAuth() auth: AuthContext) {
    return this.admin.list(auth);
  }
  @Post() @Roles(Role.Manager, Role.Administrator) create(
    @CurrentAuth() auth: AuthContext,
    @Body() input: AnnouncementDto,
  ) {
    return this.admin.announce(auth, input);
  }
}

@Controller("admin")
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.Manager, Role.Administrator)
export class AdminController {
  constructor(private readonly admin: AdminService) {}
  @Get("analytics") analytics(@CurrentAuth() auth: AuthContext) {
    return this.admin.analytics(auth);
  }
}
