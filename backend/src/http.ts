import {
  INestApplication,
  Injectable,
  Logger,
  NestMiddleware,
  ValidationPipe,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { validationError } from "./identity/validation";

@Injectable()
export class RequestLogMiddleware implements NestMiddleware {
  private readonly logger = new Logger(RequestLogMiddleware.name);

  use(request: Request, response: Response, next: NextFunction) {
    const id = randomUUID();
    const start = Date.now();
    response.setHeader("X-Request-Id", id);
    response.on("finish", () => {
      this.logger.log(
        `${id} ${request.method} ${response.statusCode} ${Date.now() - start}ms`,
      );
    });
    next();
  }
}

export function configureHttp(app: INestApplication, origin: string) {
  app.setGlobalPrefix("api");
  app.use(helmet());
  app.use((request: Request, response: Response, next: NextFunction) => {
    response.setHeader("Cache-Control", "no-store");
    const requestOrigin = request.get("origin");
    if (requestOrigin && requestOrigin !== origin) {
      response
        .status(403)
        .json({ statusCode: 403, message: "Origin is not permitted." });
      return;
    }
    next();
  });
  app.enableCors({
    origin,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "OPTIONS"],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      forbidUnknownValues: true,
      exceptionFactory: validationError,
    }),
  );
}
