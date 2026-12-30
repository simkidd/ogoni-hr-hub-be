import { Injectable } from "@nestjs/common";
import type { SearchQueryDto } from "../../common/dto/page-query.dto";
import { Paginated } from "../../common/types/api-response.type";
import { paginate } from "../../common/utils/paginate";
import { contains } from "../../common/utils/contains";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class SkillsService {
  constructor(private readonly db: PrismaService) {}

  async list({ q, page, limit }: SearchQueryDto) {
    const where = q ? { name: contains(q) } : {};
    const [skills, total] = await Promise.all([
      this.db.skill.findMany({
        where,
        orderBy: { name: "asc" },
        ...paginate(page, limit),
      }),
      this.db.skill.count({ where }),
    ]);
    return new Paginated(skills, total, page, limit);
  }
}
