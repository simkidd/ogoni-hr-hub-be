import { BadRequestException, Injectable } from "@nestjs/common";
import type { PageQueryDto } from "../../common/dto/page-query.dto";
import type { Prisma } from "../../generated/prisma/client";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import type { AuthUser } from "../../common/types/auth-user.type";
import { found } from "../../common/utils/found";
import { PrismaService } from "../prisma/prisma.service";
import type {
  MyEnquiriesQueryDto,
  SendEnquiryDto,
  UpdateEnquiryDto,
} from "./dto/enquiry.dto";

const sentTo = (userId: string): Prisma.EnquiryWhereInput => ({
  OR: [{ recipientId: userId }, { business: { ownerId: userId } }],
});
const toHub: Prisma.EnquiryWhereInput = { recipientId: null, businessId: null };

@Injectable()
export class EnquiriesService {
  constructor(private readonly db: PrismaService) {}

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
    await this.db.enquiry.create({ data: dto });
  }

  mine(userId: string, { status, ...query }: MyEnquiriesQueryDto) {
    return this.page({ ...sentTo(userId), status }, query);
  }

  hub(query: PageQueryDto) {
    return this.page(toHub, query);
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
