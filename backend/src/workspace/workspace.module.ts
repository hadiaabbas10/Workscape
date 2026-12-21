import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { User } from "../database/entities";
import { IdentityModule } from "../identity/identity.module";
import { OfficeMap } from "./office-map";
import { PresenceService } from "./presence.service";
import { WorkspaceGateway } from "./workspace.gateway";
import { OfficePolicies } from "./office-policies";
import { ArcadeService } from "./arcade.service";
import { CallsService } from "./calls.service";
import { CallsController } from "./calls.controller";

@Module({
  controllers: [CallsController],
  imports: [IdentityModule, TypeOrmModule.forFeature([User])],
  providers: [
    OfficeMap,
    OfficePolicies,
    PresenceService,
    ArcadeService,
    CallsService,
    WorkspaceGateway,
  ],
  exports: [OfficeMap, OfficePolicies, PresenceService],
})
export class WorkspaceModule {}
