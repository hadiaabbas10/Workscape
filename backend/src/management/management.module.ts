import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { IdentityModule } from "../identity/identity.module";
import { CollaborationModule } from "../collaboration/collaboration.module";
import { WorkspaceModule } from "../workspace/workspace.module";
import { AdminService } from "./admin.service";
import { BookingService } from "./booking.service";
import { FocusService } from "./focus.service";
import { TaskService } from "./task.service";
import { managementEntities } from "./entities";
import {
  AdminController,
  AnnouncementsController,
  FocusController,
  RoomsController,
  TasksController,
} from "./controllers";
@Module({
  imports: [
    IdentityModule,
    WorkspaceModule,
    CollaborationModule,
    TypeOrmModule.forFeature(managementEntities),
  ],
  controllers: [
    AdminController,
    AnnouncementsController,
    FocusController,
    RoomsController,
    TasksController,
  ],
  providers: [AdminService, BookingService, FocusService, TaskService],
  exports: [AdminService, BookingService, TaskService],
})
export class ManagementModule {}
