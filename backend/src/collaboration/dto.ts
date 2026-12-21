import {
  IsIn,
  IsInt,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from "class-validator";
import { TrimText } from "../identity/validation";
import type { Priority } from "./entities";

// Keep multiline text but reject other control characters, including PostgreSQL's forbidden NUL.
const safeText = /^(?:[\t\n\r]|[^\p{Cc}])+$/u;

export class DirectDto {
  @IsInt() @Min(1) @Max(2147483647) userId!: number;
}

export class MessageDto {
  @TrimText()
  @IsString()
  @Length(1, 1000)
  @Matches(safeText, {
    message: "Message contains unsupported control characters.",
  })
  body!: string;
}

export class ReadDto {
  @IsInt() @Min(1) @Max(2147483647) through!: number;
}

export class CreateHelpDto {
  @IsInt() @Min(1) @Max(2147483647) skillId!: number;
  @TrimText()
  @IsString()
  @Length(12, 800)
  @Matches(safeText)
  description!: string;
  @IsIn(["low", "normal", "urgent"]) priority!: Priority;
}

export class HelpActionDto {
  @IsIn(["accept", "reject", "start", "resolve", "cancel"])
  action!: "accept" | "reject" | "start" | "resolve" | "cancel";
}
