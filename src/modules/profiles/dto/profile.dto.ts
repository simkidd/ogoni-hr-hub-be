import { Availability, JobType } from "../../../generated/prisma/client";
import {
  BooleanField,
  EnumField,
  IntField,
  PhoneField,
  TextField,
  TextListField,
  UuidField,
} from "../../../common/decorators/fields.decorator";

export class PersonalDetailsDto {
  @UuidField({ optional: true }) communityId?: string;
  @PhoneField({ optional: true }) phone?: string;
  @TextField(30, { nullable: true }) gender?: string | null;
  @TextField(120, { nullable: true }) currentLocation?: string | null;
}

export class WorkDetailsDto {
  @TextField(80) occupation: string;
  @TextListField(15, 40) skills: string[];
  @IntField(0, 70, { nullable: true }) yearsExperience?: number | null;
  @TextField(200, { nullable: true }) education?: string | null;
  @TextField(200, { nullable: true }) certification?: string | null;
  @TextField(3000, { nullable: true }) workHistory?: string | null;
  @TextField(1000, { nullable: true }) bio?: string | null;
  @EnumField(JobType, { nullable: true }) employmentPreference?: JobType | null;
  @EnumField(Availability, { optional: true }) availability?: Availability;
  /** Shows the profile in the public talent directory. */
  @BooleanField({ optional: true }) isPublic?: boolean;
}

export class DiasporaDetailsDto {
  @TextField(80) country: string;
  @TextField(80, { nullable: true }) city?: string | null;
  @TextField(80, { nullable: true }) profession?: string | null;
  @TextField(120, { nullable: true }) organisation?: string | null;
  @TextField(1000, { nullable: true }) bio?: string | null;
  @TextListField(10, 40, { optional: true }) interests?: string[];
}
