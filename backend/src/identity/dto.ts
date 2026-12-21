import { PickType, PartialType } from "@nestjs/mapped-types";
import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  IsOptional,
  Min,
  ValidateIf,
} from "class-validator";
import { Role } from "../database/entities";
import {
  BcryptPassword,
  DISPLAY_NAME_PATTERN,
  MatchesField,
  TrimText,
  USERNAME_PATTERN,
} from "./validation";

export class RegisterDto {
  @TrimText()
  @IsString()
  @Length(2, 70)
  @Matches(DISPLAY_NAME_PATTERN, {
    message: "Use letters and ordinary name punctuation.",
  })
  displayName!: string;

  @TrimText(true)
  @IsString()
  @Matches(USERNAME_PATTERN, {
    message:
      "Use 3–20 characters. Start with a letter and use letters, digits or underscores.",
  })
  username!: string;

  @TrimText(true)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @BcryptPassword(true)
  password!: string;

  @IsString()
  @MatchesField("password")
  confirmPassword!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-f\d]{64}$/i, { message: "Use a valid workspace invitation." })
  invitationToken?: string;
}

export class CreateInvitationDto {
  @IsInt()
  @Min(1)
  @Max(168)
  expiresInHours = 72;

  @IsInt()
  @Min(1)
  @Max(50)
  maxUses = 1;
}

export class PreviewInvitationDto {
  @IsString()
  @Matches(/^[a-f\d]{64}$/i, { message: "Use a valid workspace invitation." })
  token!: string;
}

export class LoginDto {
  @TrimText(true)
  @IsString()
  @Length(3, 254)
  @Matches(/^\S+$/, { message: "Enter a username or email without spaces." })
  identifier!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @BcryptPassword(false)
  password!: string;

  @IsIn(["main", "demo"])
  workspace: "main" | "demo" = "main";
}

class ProfileFieldsDto extends PickType(RegisterDto, ["displayName"] as const) {
  @IsInt()
  @Min(0)
  @Max(11)
  avatar!: number;

  @TrimText()
  @IsString()
  @MaxLength(280)
  bio!: string;
}

export class UpdateProfileDto extends PartialType(ProfileFieldsDto, {
  skipNullProperties: false,
}) {}

export class SetSkillsDto {
  @IsArray()
  @ArrayMaxSize(12)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(2147483647, { each: true })
  skillIds!: number[];
}

export class SetRoleDto {
  @IsEnum(Role)
  role!: Role;
}

export class SetAccountStatusDto {
  @IsBoolean()
  active!: boolean;
}

export class DirectoryQuery {
  @ValidateIf((_, value) => value !== undefined)
  @TrimText()
  @IsString()
  @MaxLength(70)
  q?: string;

  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) =>
    typeof value === "string" && /^[1-9]\d*$/.test(value)
      ? Number(value)
      : value,
  )
  @IsInt()
  @Min(1)
  @Max(2147483647)
  skillId?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(Role)
  role?: Role;
}
