import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { AuthUser } from "../../common/types/auth-user.type";
import { found } from "../../common/utils/found";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService } from "../storage/storage.service";
import type { ReviewDocumentDto, UploadDocumentDto } from "./dto/document.dto";

export interface UploadedDocument {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

/** The storage path stays on the server. */
const select = {
  id: true,
  type: true,
  fileName: true,
  mimeType: true,
  sizeBytes: true,
  status: true,
  businessId: true,
  fundingApplicationId: true,
  createdAt: true,
} as const;

@Injectable()
export class DocumentsService {
  constructor(
    private readonly db: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  mine(ownerId: string) {
    return this.db.document.findMany({
      where: { ownerId },
      select,
      orderBy: { createdAt: "desc" },
    });
  }

  async upload(
    ownerId: string,
    { type, businessId, fundingApplicationId }: UploadDocumentDto,
    file: UploadedDocument,
  ) {
    if (businessId)
      found(
        await this.db.business.findFirst({
          where: { id: businessId, ownerId },
        }),
        "Business",
      );
    if (fundingApplicationId) {
      const application = found(
        await this.db.fundingApplication.findFirst({
          where: { id: fundingApplicationId, applicantId: ownerId },
        }),
        "Application",
      );
      if (application.status !== "DRAFT")
        throw new ConflictException(
          "This application has already been submitted.",
        );
    }
    const storagePath = await this.storage.upload(
      ownerId,
      file.buffer,
      file.mimetype,
    );
    return this.db.document.create({
      data: {
        ownerId,
        businessId,
        fundingApplicationId,
        type,
        storagePath,
        fileName: file.originalname.slice(0, 200),
        mimeType: file.mimetype,
        sizeBytes: file.size,
      },
      select,
    });
  }

  async link(user: AuthUser, id: string) {
    const document = found(
      await this.db.document.findUnique({
        where: { id },
        include: { fundingApplication: { select: { status: true } } },
      }),
      "Document",
    );
    const has = (...roles: string[]) =>
      roles.some((r) => user.roles.includes(r));
    const allowed =
      document.ownerId === user.id ||
      has("ADMIN", "VERIFICATION_OFFICER") ||
      // Reviewers see only what came with a submitted application.
      (has("FUNDING_REVIEWER") &&
        document.fundingApplication &&
        document.fundingApplication.status !== "DRAFT");
    // The same answer as a wrong id, so ids cannot be tested.
    found(allowed ? document : null, "Document");
    if (document.ownerId !== user.id)
      await this.audit.record({
        actorId: user.id,
        action: "document.view",
        entity: "Document",
        entityId: id,
      });
    return { url: await this.storage.signedUrl(document.storagePath) };
  }

  async review(reviewerId: string, id: string, { status }: ReviewDocumentDto) {
    const { ownerId, owner } = found(
      await this.db.document.findUnique({
        where: { id },
        include: { owner: { select: { registeredById: true } } },
      }),
      "Document",
    );
    if (ownerId === reviewerId || owner.registeredById === reviewerId)
      throw new ForbiddenException("Another officer must check this document.");
    const document = await this.db.document.update({
      where: { id },
      data: { status, reviewedById: reviewerId, reviewedAt: new Date() },
      select,
    });
    await this.audit.record({
      actorId: reviewerId,
      action: `document.${status.toLowerCase()}`,
      entity: "Document",
      entityId: id,
    });
    return document;
  }

  async remove(ownerId: string, id: string) {
    const document = found(
      await this.db.document.findFirst({
        where: { id, ownerId },
        include: { fundingApplication: { select: { status: true } } },
      }),
      "Document",
    );
    if (
      document.status === "VERIFIED" ||
      (document.fundingApplication &&
        document.fundingApplication.status !== "DRAFT")
    )
      throw new ConflictException(
        "This document is part of a review, so it cannot be deleted.",
      );
    await this.storage.remove(document.storagePath);
    await this.db.document.delete({ where: { id } });
  }
}
