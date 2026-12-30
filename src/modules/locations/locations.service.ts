import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class LocationsService {
  constructor(private readonly db: PrismaService) {}

  /** Every LGA with its communities. */
  list() {
    return this.db.lga.findMany({
      orderBy: { name: "asc" },
      include: {
        communities: {
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        },
      },
    });
  }
}
