import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Skill } from "../database/entities";
import { IdentityModule } from "../identity/identity.module";
import { WorkspaceModule } from "../workspace/workspace.module";
import { ChatService } from "./chat.service";
import {
  ChatController,
  HelpController,
  NotificationsController,
} from "./controllers";
import { collaborationEntities } from "./entities";
import { HelpService } from "./help.service";
import { NotificationsService } from "./notifications.service";

@Module({
  imports: [
    IdentityModule,
    WorkspaceModule,
    TypeOrmModule.forFeature([...collaborationEntities, Skill]),
  ],
  controllers: [ChatController, HelpController, NotificationsController],
  providers: [ChatService, HelpService, NotificationsService],
  exports: [ChatService, HelpService, NotificationsService],
})
export class CollaborationModule {}
