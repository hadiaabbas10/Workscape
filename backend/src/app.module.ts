import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerModule } from "@nestjs/throttler";
import { TypeOrmModule } from "@nestjs/typeorm";
import { databaseOptions } from "./database/options";
import { RequestLogMiddleware } from "./http";
import { IdentityModule } from "./identity/identity.module";
import { WorkspaceModule } from "./workspace/workspace.module";
import { RealtimeEventsModule } from "./workspace/realtime-events";
import { CollaborationModule } from "./collaboration/collaboration.module";
import { ManagementModule } from "./management/management.module";
import { DemoModule } from "./management/demo.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({ ...databaseOptions(process.env), retryAttempts: 1 }),
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 15 }]),
    IdentityModule,
    WorkspaceModule,
    RealtimeEventsModule,
    CollaborationModule,
    ManagementModule,
    DemoModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLogMiddleware).forRoutes("{*path}");
  }
}
