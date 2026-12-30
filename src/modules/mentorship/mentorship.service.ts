import {
  BadRequestException,
  ConflictException,
  Injectable,
} from "@nestjs/common";
import type { PageQueryDto } from "../../common/dto/page-query.dto";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import { found } from "../../common/utils/found";
import { placeSelect, toPlace } from "../../common/utils/place";
import { publicName } from "../../common/utils/public-name";
import { PrismaService } from "../prisma/prisma.service";
import type {
  AnswerRequestDto,
  RequestMentorDto,
  SaveMentorDto,
} from "./dto/mentorship.dto";

const profileSelect = {
  id: true,
  expertise: true,
  bio: true,
  isAcceptingRequests: true,
} as const;
const contact = {
  select: { id: true, fullName: true, phone: true, email: true },
} as const;

@Injectable()
export class MentorshipService {
  constructor(private readonly db: PrismaService) {}

  async mentors(userId: string, { page, limit }: PageQueryDto) {
    const where = {
      isAcceptingRequests: true,
      userId: { not: userId },
      user: {
        status: "ACTIVE" as const,
        verificationStatus: "VERIFIED" as const,
      },
    };
    const [rows, total] = await Promise.all([
      this.db.mentorProfile.findMany({
        where,
        select: {
          ...profileSelect,
          user: {
            select: {
              fullName: true,
              community: placeSelect,
              diasporaProfile: {
                select: { city: true, country: true, profession: true },
              },
            },
          },
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        ...paginate(page, limit),
      }),
      this.db.mentorProfile.count({ where }),
    ]);
    return new Paginated(
      rows.map(({ user, ...mentor }) => ({
        ...mentor,
        name: publicName(user.fullName),
        ...toPlace(user.community),
        basedIn: user.diasporaProfile,
      })),
      total,
      page,
      limit,
    );
  }

  profile(userId: string) {
    return this.db.mentorProfile.findUnique({
      where: { userId },
      select: profileSelect,
    });
  }

  save(userId: string, dto: SaveMentorDto) {
    return this.db.mentorProfile.upsert({
      where: { userId },
      create: { ...dto, userId },
      update: dto,
      select: profileSelect,
    });
  }

  /** Contact details are shared only after the mentor accepts. */
  async requests(userId: string) {
    const fields = {
      id: true,
      topic: true,
      message: true,
      status: true,
      createdAt: true,
    } as const;
    const orderBy = { createdAt: "desc" } as const;
    const [sent, received] = await Promise.all([
      this.db.mentorshipRequest.findMany({
        where: { menteeId: userId },
        select: { ...fields, mentor: { select: { user: contact } } },
        orderBy,
      }),
      this.db.mentorshipRequest.findMany({
        where: { mentor: { userId } },
        select: { ...fields, mentee: contact },
        orderBy,
      }),
    ]);
    const person = (
      status: string,
      {
        id,
        fullName,
        phone,
        email,
      }: { id: string; fullName: string; phone: string; email: string },
    ) =>
      status === "ACCEPTED"
        ? { id, name: fullName, phone, email }
        : { id, name: publicName(fullName) };
    return {
      sent: sent.map(({ mentor, ...r }) => ({
        ...r,
        mentor: person(r.status, mentor.user),
      })),
      received: received.map(({ mentee, ...r }) => ({
        ...r,
        mentee: person(r.status, mentee),
      })),
    };
  }

  async request(menteeId: string, { mentorId, ...dto }: RequestMentorDto) {
    const mentor = found(
      await this.db.mentorProfile.findFirst({
        where: {
          id: mentorId,
          isAcceptingRequests: true,
          user: { status: "ACTIVE" },
        },
      }),
      "Mentor",
    );
    if (mentor.userId === menteeId)
      throw new BadRequestException("You cannot ask yourself.");
    if (
      await this.db.mentorshipRequest.count({
        where: { mentorId, menteeId, status: { in: ["PENDING", "ACCEPTED"] } },
      })
    )
      throw new ConflictException(
        "You already have a request with this mentor.",
      );
    return this.db.mentorshipRequest.create({
      data: { ...dto, mentorId, menteeId },
      select: { id: true, topic: true, status: true, createdAt: true },
    });
  }

  async answer(userId: string, id: string, { status }: AnswerRequestDto) {
    const { count } = await this.db.mentorshipRequest.updateMany({
      // The mentor accepts or declines. Either side can end it.
      where:
        status === "ENDED"
          ? {
              id,
              status: "ACCEPTED",
              OR: [{ menteeId: userId }, { mentor: { userId } }],
            }
          : { id, status: "PENDING", mentor: { userId } },
      data: { status },
    });
    found(count || null, "Request");
    return { id, status };
  }
}
