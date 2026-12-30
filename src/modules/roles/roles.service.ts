import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class RolesService {
  constructor(private readonly db: PrismaService) {}
  list() {
    return this.db.role.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  }
}
