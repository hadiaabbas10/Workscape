import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { configureHttp } from "./http";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, new ExpressAdapter());
  const origin = process.env.FRONTEND_ORIGIN ?? "http://localhost:3000";
  if (new URL(origin).origin !== origin || !/^https?:\/\//.test(origin)) {
    throw new Error(
      "FRONTEND_ORIGIN must be one exact HTTP or HTTPS origin without a trailing slash.",
    );
  }
  configureHttp(app, origin);
  app.enableShutdownHooks();
  await app.listen(
    Number(process.env.PORT ?? 3001),
    process.env.HOST ?? "127.0.0.1",
  );
}

void bootstrap().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "API startup failed.");
  process.exitCode = 1;
});
