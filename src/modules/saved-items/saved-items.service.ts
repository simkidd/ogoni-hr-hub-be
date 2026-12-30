import { BadRequestException, Injectable } from "@nestjs/common";
import { found } from "../../common/utils/found";
import { publicName } from "../../common/utils/public-name";
import { PrismaService } from "../prisma/prisma.service";
import type { SaveItemDto } from "./dto/saved-item.dto";

@Injectable()
export class SavedItemsService {
  constructor(private readonly db: PrismaService) {}

  async list(userId: string) {
    const rows = await this.db.savedItem.findMany({
      where: { userId },
      select: {
        id: true,
        createdAt: true,
        job: {
          select: {
            id: true,
            title: true,
            location: true,
            status: true,
            closesAt: true,
            employer: { select: { name: true } },
          },
        },
        savedUser: {
          select: {
            id: true,
            fullName: true,
            workerProfile: { select: { occupation: true } },
            professionalProfile: { select: { occupation: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(({ job, savedUser: p, ...row }) => ({
      ...row,
      job: job && { ...job, employer: job.employer.name },
      person: p && {
        id: p.id,
        name: publicName(p.fullName),
        occupation:
          (p.workerProfile ?? p.professionalProfile)?.occupation ?? null,
      },
    }));
  }

  async save(userId: string, { jobId, personId }: SaveItemDto) {
    if (!jobId === !personId)
      throw new BadRequestException("Choose one job or one person.");
    if (jobId)
      found(
        await this.db.job.findFirst({
          where: { id: jobId, status: { not: "DRAFT" } },
        }),
        "Job",
      );
    if (personId)
      found(
        await this.db.user.findFirst({
          where: {
            id: personId,
            status: "ACTIVE",
            OR: [
              { workerProfile: { isPublic: true } },
              { professionalProfile: { isPublic: true } },
            ],
          },
        }),
        "Profile",
      );
    const data = { userId, jobId, savedUserId: personId };
    await this.db.savedItem.createMany({ data, skipDuplicates: true });
    return this.db.savedItem.findFirstOrThrow({
      where: data,
      select: { id: true },
    });
  }

  async remove(userId: string, id: string) {
    found(
      (await this.db.savedItem.deleteMany({ where: { id, userId } })).count ||
        null,
      "Saved item",
    );
  }
}
