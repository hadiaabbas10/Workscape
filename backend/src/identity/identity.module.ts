import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { TypeOrmModule } from "@nestjs/typeorm";
import { identityEntities } from "../database/entities";
import { AuthService } from "./auth.service";
import {
  AuthController,
  InvitationPreviewController,
  InvitationsController,
  SkillsController,
  UsersController,
} from "./controllers";
import { AuthGuard, RolesGuard, SessionAccess } from "./session";
import { UsersService } from "./users.service";
import { InvitationService } from "./invitation.service";

@Module({
  imports: [
    TypeOrmModule.forFeature(identityEntities),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.getOrThrow<string>("JWT_SECRET");
        if (
          Buffer.byteLength(secret, "utf8") < 32 ||
          secret.includes("replace-")
        ) {
          throw new Error(
            "Set JWT_SECRET to a locally generated random value of at least 32 bytes.",
          );
        }
        return { secret };
      },
    }),
  ],
  controllers: [AuthController, InvitationsController, InvitationPreviewController, UsersController, SkillsController],
  providers: [AuthService, InvitationService, UsersService, AuthGuard, RolesGuard, SessionAccess],
  exports: [AuthGuard, SessionAccess],
})
export class IdentityModule {}
