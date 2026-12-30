import { MentorshipStatus } from "../../../generated/prisma/client";
import {
  BooleanField,
  EnumField,
  TextField,
  TextListField,
  UuidField,
} from "../../../common/decorators/fields.decorator";

const answers = [
  "ACCEPTED",
  "DECLINED",
  "ENDED",
] as const satisfies MentorshipStatus[];

export class SaveMentorDto {
  @TextListField(10, 60) expertise: string[];
  @TextField(1000, { nullable: true }) bio?: string | null;
  @BooleanField({ optional: true }) isAcceptingRequests?: boolean;
}

export class RequestMentorDto {
  @UuidField() mentorId: string;
  @TextField(120) topic: string;
  @TextField(1000, { nullable: true }) message?: string | null;
}

export class AnswerRequestDto {
  @EnumField(answers) status: (typeof answers)[number];
}
