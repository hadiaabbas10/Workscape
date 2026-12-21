import { PartialType } from "@nestjs/mapped-types";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsISO8601,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from "class-validator";
import { TrimText } from "../identity/validation";
import type { TaskPriority, TaskStatus } from "./entities";

const text = /^(?:[\t\n\r]|[^\p{Cc}])*$/u;
export class AssignmentQueryDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(2147483647) skillId!: number;
}
export class TaskDto {
  @TrimText() @IsString() @Length(3, 110) @Matches(text) title!: string;
  @IsOptional()
  @TrimText()
  @IsString()
  @MaxLength(1200)
  @Matches(text)
  description?: string;
  @IsIn(["low", "normal", "urgent"]) priority!: TaskPriority;
  @IsOptional() @IsInt() @Min(1) @Max(2147483647) assigneeId?: number | null;
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/(?:Z|[+-]\d\d:\d\d)$/)
  dueAt?: string | null;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,23}$/u, { each: true })
  labels?: string[];
}
export class UpdateTaskDto extends PartialType(TaskDto, {
  skipNullProperties: false,
}) {
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(["todo", "in_progress", "in_review", "done"])
  status?: TaskStatus;
}
export class TaskCommentDto {
  @TrimText() @IsString() @Length(1, 1200) @Matches(text) body!: string;
}

export class BookingDto {
  @TrimText() @IsString() @Length(3, 110) @Matches(text) title!: string;
  @IsOptional() @TrimText() @IsString() @Length(0, 600) @Matches(text) agenda?: string;
  @IsISO8601({ strict: true })
  @Matches(/(?:Z|[+-]\d\d:\d\d)$/)
  startAt!: string;
  @IsISO8601({ strict: true }) @Matches(/(?:Z|[+-]\d\d:\d\d)$/) endAt!: string;
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(24)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(2147483647, { each: true })
  participants!: number[];
  @IsBoolean() private!: boolean;
}
export class RoomDto {
  @TrimText() @IsString() @Length(3, 80) @Matches(text) name!: string;
  @IsInt() @Min(2) @Max(24) capacity!: number;
  @IsBoolean() enabled!: boolean;
}
export class FocusDto {
  @IsInt() @Min(1) @Max(2147483647) taskId!: number;
  @IsInt() @Min(1) @Max(180) minutes!: number;
}
export class FocusActionDto {
  @IsIn(["pause", "resume", "complete", "cancel"]) action!:
    "pause" | "resume" | "complete" | "cancel";
}
export class AnnouncementDto {
  @TrimText() @IsString() @Length(3, 100) @Matches(text) title!: string;
  @TrimText() @IsString() @Length(3, 500) @Matches(text) body!: string;
}
