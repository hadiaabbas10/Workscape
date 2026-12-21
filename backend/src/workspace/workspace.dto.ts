import { IsIn, IsInt, IsNumber, IsString, Max, Matches, Min } from "class-validator";

export const Availability = [
  "available",
  "working",
  "focus",
  "break",
  "away",
] as const;
export type Availability = (typeof Availability)[number];

export class JoinWorkspaceDto {
  @IsInt()
  @Min(1)
  @Max(2147483647)
  workspaceId!: number;
}

export class MovementDto {
  @IsNumber()
  @Min(-1)
  @Max(1)
  x!: number;

  @IsNumber()
  @Min(-1)
  @Max(1)
  y!: number;
}

export class ActivityDto {
  @IsIn(["interaction"])
  kind!: "interaction";
}

export class ArcadeDto {
  @IsIn(["join", "leave", "replay", "move"])
  action!: "join" | "leave" | "replay" | "move";
}

export class ArcadeMoveDto {
  @IsInt()
  @Min(0)
  @Max(8)
  index!: number;
}

export class WorkstationSeatDto {
  @IsString()
  @Matches(/^(?:desk-(?:[1-9][0-9]{0,2}|executive)|seat-[1-9][0-9]{0,2})$/)
  deskId!: string;

  @IsIn(["sit", "stand"])
  action!: "sit" | "stand";
}
