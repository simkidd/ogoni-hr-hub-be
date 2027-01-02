import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  IsEmail,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { normalizeEmail } from "../../../common/utils/normalize-email";
import { normalizeName } from "../../../common/utils/normalize-name";
import {
  normalizePhone,
  PHONE,
  PHONE_MESSAGE,
} from "../../../common/utils/normalize-phone";
import { SELF_SERVICE_ROLES } from "../../roles/roles.constants";

/** Runs a normaliser on strings. Other types pass through so validation can reject them. */
const clean = (fn: (s: string) => string) =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? fn(value) : value,
  );

export class LoginDto {
  @ApiProperty()
  @clean(normalizeEmail)
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password: string;
}

export class ForgotPasswordDto {
  @ApiProperty()
  @clean(normalizeEmail)
  @IsEmail()
  email: string;
}

export class ResetPasswordDto {
  /** From the link in the email. */
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  token: string;

  @ApiProperty()
  @IsString()
  @MinLength(10)
  @MaxLength(128)
  password: string;
}

export class RegisterDto {
  @ApiProperty()
  @clean(normalizeName)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName: string;

  @ApiProperty()
  @clean(normalizePhone)
  @Matches(PHONE, { message: PHONE_MESSAGE })
  phone: string;

  @ApiProperty()
  @clean(normalizeEmail)
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  @MinLength(10)
  @MaxLength(128)
  password: string;

  @ApiProperty({ enum: SELF_SERVICE_ROLES })
  @IsIn(SELF_SERVICE_ROLES)
  accountType: (typeof SELF_SERVICE_ROLES)[number];
}
