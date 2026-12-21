import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
export class CallCommandDto {
  @IsIn(["invite", "join", "accept", "decline", "leave", "media", "start"]) action!:
    "invite" | "join" | "accept" | "decline" | "leave" | "media" | "start";
  @IsOptional() @IsInt() @Min(1) @Max(2147483647) userId?: number;
  @IsOptional() @IsInt() @Min(1) @Max(2147483647) meetingId?: number;
  @IsOptional() @IsUUID("4") id?: string;
  @IsOptional() @IsBoolean() mic?: boolean;
  @IsOptional() @IsBoolean() camera?: boolean;
  @IsOptional() @IsBoolean() sharing?: boolean;
}
export class CallSignalDto {
  @IsUUID("4") id!: string;
  @IsInt() @Min(1) @Max(2147483647) to!: number;
  @IsIn(["offer", "answer", "ice"]) kind!: "offer" | "answer" | "ice";
  @IsString() @MaxLength(22500) value!: string;
}
