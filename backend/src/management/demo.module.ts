import { Body, Controller, Get, Module, Post, UseGuards } from "@nestjs/common";
import { IsIn } from "class-validator";
import { AuthGuard, CurrentAuth } from "../identity/session";
import type { AuthContext } from "../identity/session";
import { IdentityModule } from "../identity/identity.module";
import { WorkspaceModule } from "../workspace/workspace.module";
import { CollaborationModule } from "../collaboration/collaboration.module";
import { ManagementModule } from "./management.module";
import { DemoService } from "./demo.service";
import { DemoRoute } from "./demo-route";
class DemoAction {
  @IsIn(["start", "pause", "reset"]) action!: "start" | "pause" | "reset";
}
@Controller("demo")
@UseGuards(AuthGuard)
class DemoController {
  constructor(private readonly demo: DemoService) {}
  @Get() status(@CurrentAuth() auth: AuthContext) {
    return this.demo.status(auth);
  }
  @Post() control(@CurrentAuth() auth: AuthContext, @Body() input: DemoAction) {
    return this.demo.control(auth, input.action);
  }
}
@Module({
  imports: [
    IdentityModule,
    WorkspaceModule,
    CollaborationModule,
    ManagementModule,
  ],
  providers: [DemoService, DemoRoute],
  controllers: [DemoController],
})
export class DemoModule {}
