import {
  BadRequestException,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  PipeTransform,
  ValidationError,
} from "@nestjs/common";
import { Transform } from "class-transformer";
import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from "class-validator";

export const USERNAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]{2,19}$/;
export const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])\S{8,64}$/;
export const DISPLAY_NAME_PATTERN =
  /^(?=.*\p{L})[\p{L}\p{M}\p{N} .'\u2019-]+$/u;
export const PASSWORD_RULE =
  "Use 8–64 characters with uppercase, lowercase, a digit and a symbol, no spaces, and at most 72 UTF-8 bytes.";

export function fitsBcrypt(value: unknown): value is string {
  return (
    typeof value === "string" &&
    Buffer.byteLength(value, "utf8") <= 72 &&
    !value.includes("\0")
  );
}

export function validNewPassword(value: unknown): boolean {
  // Comparing the whole match also rejects a trailing newline, which JS $ can skip.
  return fitsBcrypt(value) && PASSWORD_PATTERN.exec(value)?.[0] === value;
}

export function TrimText(lowercase = false) {
  return Transform(({ value }) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    return lowercase ? trimmed.toLowerCase() : trimmed;
  });
}

export function BcryptPassword(strong: boolean, options?: ValidationOptions) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: strong ? "strongPassword" : "bcryptInput",
      target: target.constructor,
      propertyName,
      options,
      validator: {
        validate: strong ? validNewPassword : fitsBcrypt,
        defaultMessage: () =>
          strong
            ? PASSWORD_RULE
            : "Enter a valid password no longer than 72 UTF-8 bytes.",
      },
    });
}

export function MatchesField(field: string) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: "matchesField",
      target: target.constructor,
      propertyName,
      validator: {
        validate: (value: unknown, args: ValidationArguments) =>
          typeof value === "string" &&
          value === (args.object as Record<string, unknown>)[field],
        defaultMessage: () => "Passwords must match.",
      },
    });
}

export function validationError(errors: ValidationError[]) {
  const fields = Object.fromEntries(
    errors.map((error) => [
      error.property,
      Object.values(error.constraints ?? {}),
    ]),
  );
  return new BadRequestException({
    message: "Check the submitted fields.",
    fields,
  });
}

// Extract the raw path text so the global pipe cannot coerce inputs such as 1e2 before validation.
export const EmployeeId = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<{ params: { id: string } }>().params.id,
);

@Injectable()
export class PositiveIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = Number(value);
    if (!/^[1-9]\d*$/.test(value) || !Number.isInteger(id) || id > 2147483647) {
      throw new BadRequestException("The ID must be a positive integer.");
    }
    return id;
  }
}
