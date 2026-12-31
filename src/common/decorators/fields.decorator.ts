import { applyDecorators } from "@nestjs/common";
import { ApiProperty } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDate,
  IsEmail,
  IsEnum,
  IsInt,
  IsISO8601,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from "class-validator";
import { normalizeEmail } from "../utils/normalize-email";
import { normalizePhone, PHONE, PHONE_MESSAGE } from "../utils/normalize-phone";

interface Options {
  /** May be left out. */
  optional?: boolean;
  /** May be left out, or sent as null or "" to clear it. Only for columns that allow null. */
  nullable?: boolean;
}

/** Runs on strings only. Other types pass through so validation can reject them. */
const onString = (fn: (s: string) => unknown) =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? fn(value) : value,
  );

const base = (
  { optional, nullable }: Options,
  api: object,
  fn: (s: string) => string = (s) => s.trim(),
) => [
  ApiProperty({ required: !optional && !nullable, nullable, ...api }),
  onString((s) => fn(s) || (nullable ? null : "")),
  ValidateIf(
    (_, v) =>
      !(v === undefined && (optional || nullable)) && !(v === null && nullable),
  ),
];

export const TextField = (max: number, options: Options = {}) =>
  applyDecorators(
    ...base(options, { type: String, maxLength: max }),
    IsString(),
    MinLength(1),
    MaxLength(max),
  );

export const EmailField = (options: Options = {}) =>
  applyDecorators(
    ...base(options, { type: String }, normalizeEmail),
    IsEmail(),
  );

export const PhoneField = (options: Options = {}) =>
  applyDecorators(
    ...base(options, { type: String }, normalizePhone),
    Matches(PHONE, { message: PHONE_MESSAGE }),
  );

export const UuidField = (options: Options = {}) =>
  applyDecorators(...base(options, { type: String, format: "uuid" }), IsUUID());

export const EnumField = (values: object, options: Options = {}) =>
  applyDecorators(...base(options, { enum: values }), IsEnum(values));

export const IntField = (min: number, max: number, options: Options = {}) =>
  applyDecorators(
    ApiProperty({
      type: Number,
      required: !options.optional && !options.nullable,
      nullable: options.nullable,
      minimum: min,
      maximum: max,
    }),
    // Query strings arrive as text.
    onString((s) => (s.trim() ? Number(s) : options.nullable ? null : NaN)),
    ValidateIf(
      (_, v) =>
        !(v === undefined && (options.optional || options.nullable)) &&
        !(v === null && options.nullable),
    ),
    IsInt(),
    Min(min),
    Max(max),
  );

export const BooleanField = (options: Options = {}) =>
  applyDecorators(
    ApiProperty({ type: Boolean, required: !options.optional }),
    ValidateIf((_, v) => !(v === undefined && options.optional)),
    IsBoolean(),
  );

export const DateField = (options: Options = {}) =>
  applyDecorators(
    ApiProperty({
      type: String,
      format: "date-time",
      required: !options.optional && !options.nullable,
      nullable: options.nullable,
    }),
    ValidateIf(
      (_, v) =>
        (v !== undefined && !(v === null && options.nullable)) ||
        (!options.optional && !options.nullable),
    ),
    Type(() => Date),
    IsDate(),
  );

/** A day without a time, for example "2026-12-31". */
export const DayField = (options: Options = {}) =>
  applyDecorators(
    ...base(options, { type: String, format: "date" }),
    Matches(/^\d{4}-\d{2}-\d{2}$/),
    IsISO8601({ strict: true }),
  );

/** A list of short texts, trimmed, with no blanks or repeats. */
export const TextListField = (
  maxItems: number,
  maxLength: number,
  options: Options = {},
) =>
  applyDecorators(
    ApiProperty({ type: [String], required: !options.optional, maxItems }),
    Transform(({ value }: { value: unknown }) =>
      Array.isArray(value)
        ? value.map((v) =>
            typeof v === "string" ? v.trim().replace(/\s+/g, " ") : v,
          )
        : value,
    ),
    ValidateIf((_, v) => !(v === undefined && options.optional)),
    IsArray(),
    ArrayMaxSize(maxItems),
    ArrayUnique((v) => String(v).toLowerCase()),
    IsString({ each: true }),
    MinLength(1, { each: true }),
    MaxLength(maxLength, { each: true }),
  );
