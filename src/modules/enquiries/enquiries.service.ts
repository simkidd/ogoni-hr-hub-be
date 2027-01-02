import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import type { PageQueryDto } from "../../common/dto/page-query.dto";
import type { Prisma } from "../../generated/prisma/client";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import type { AuthUser } from "../../common/types/auth-user.type";
import { found } from "../../common/utils/found";
import { startOfDay } from "../../common/utils/start-of-day";
import { MailService } from "../mail/mail.service";
import { PrismaService } from "../prisma/prisma.service";
import type {
  EnquiriesQueryDto,
  SendEnquiryDto,
  UpdateEnquiryDto,
} from "./dto/enquiry.dto";

const sentTo = (userId: string): Prisma.EnquiryWhereInput => ({
  OR: [{ recipientId: userId }, { business: { ownerId: userId } }],
});
/** Messages to the hub itself, not to a business or a person. */
export const toHub: Prisma.EnquiryWhereInput = {
  recipientId: null,
  businessId: null,
};

@Injectable()
export class EnquiriesService {
  private readonly logger = new Logger(EnquiriesService.name);

  constructor(
    private readonly db: PrismaService,
    private readonly mail: MailService,
  ) {}

  async send(dto: SendEnquiryDto) {
    if (!dto.email && !dto.phone)
      throw new BadRequestException(["Enter an email or a phone number."]);
    if (dto.businessId && dto.recipientId)
      throw new BadRequestException("Choose a business or a person, not both.");
    // Only what the public pages show can be contacted.
    if (dto.businessId)
      found(
        await this.db.business.findFirst({
          where: {
            id: dto.businessId,
            isPublic: true,
            verificationStatus: { not: "REJECTED" },
          },
        }),
        "Business",
      );
    if (dto.recipientId)
      found(
        await this.db.user.findFirst({
          where: {
            id: dto.recipientId,
            status: "ACTIVE",
            verificationStatus: { not: "REJECTED" },
            OR: [
              { workerProfile: { isPublic: true } },
              { professionalProfile: { isPublic: true } },
            ],
          },
        }),
        "Profile",
      );
    const { id } = await this.db.enquiry.create({ data: dto });
    // Not awaited: the message is saved, so the sender does not wait for the email.
    void this.tell(id).catch((error: Error) =>
      this.logger.error(`No message email sent. ${error.message}`),
    );
  }

  /**
   * Tells the reader that a message is waiting. Not who wrote it or what it says: anyone can
   * send one without an account, so they could use our emails to spread links.
   */
  private async tell(id: string) {
    const person = {
      select: { id: true, email: true, fullName: true, status: true },
    };
    const { createdAt, business, recipient } =
      await this.db.enquiry.findUniqueOrThrow({
        where: { id },
        select: {
          createdAt: true,
          business: { select: { name: true, owner: person } },
          recipient: person,
        },
      });
    const reader = business?.owner ?? recipient;
    if (!reader || reader.status !== "ACTIVE") return;
    // Once a day, until they have read the earlier ones.
    const alreadyTold = await this.db.enquiry.count({
      where: {
        ...sentTo(reader.id),
        status: "NEW",
        createdAt: { gte: startOfDay(), lt: createdAt },
      },
    });
    if (alreadyTold) return;
    await this.mail.send({
      to: reader.email,
      subject: business
        ? `New message for ${business.name}`
        : "You have a new message",
      lines: [
        `Hello ${reader.fullName},`,
        `Someone sent a message to ${business ? business.name : "you"} on OGONI HR HUB. Open your dashboard to read it and see how to reply.`,
        "If more messages come today, we will not email you again until you have read this one.",
      ],
      action: {
        label: "Open your dashboard",
        url: this.mail.siteUrl("/login"),
      },
    });
  }

  mine(userId: string, { status, ...query }: EnquiriesQueryDto) {
    return this.page({ ...sentTo(userId), status }, query);
  }

  hub({ status, ...query }: EnquiriesQueryDto) {
    return this.page({ ...toHub, status }, query);
  }

  async update(user: AuthUser, id: string, dto: UpdateEnquiryDto) {
    const { count } = await this.db.enquiry.updateMany({
      where: {
        id,
        OR: [sentTo(user.id), ...(user.roles.includes("ADMIN") ? [toHub] : [])],
      },
      data: dto,
    });
    found(count || null, "Enquiry");
    return { id, ...dto };
  }

  private async page(
    where: Prisma.EnquiryWhereInput,
    { page, limit }: PageQueryDto,
  ) {
    const [rows, total] = await Promise.all([
      this.db.enquiry.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          message: true,
          status: true,
          createdAt: true,
          business: { select: { id: true, name: true } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...paginate(page, limit),
      }),
      this.db.enquiry.count({ where }),
    ]);
    return new Paginated(rows, total, page, limit);
  }
}
