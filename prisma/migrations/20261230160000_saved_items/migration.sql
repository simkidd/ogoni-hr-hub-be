-- CreateTable
CREATE TABLE "saved_items" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "jobId" UUID,
    "savedUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "saved_items_jobId_idx" ON "saved_items"("jobId");

-- CreateIndex
CREATE INDEX "saved_items_savedUserId_idx" ON "saved_items"("savedUserId");

-- CreateIndex
CREATE UNIQUE INDEX "saved_items_userId_jobId_key" ON "saved_items"("userId", "jobId");

-- CreateIndex
CREATE UNIQUE INDEX "saved_items_userId_savedUserId_key" ON "saved_items"("userId", "savedUserId");

-- AddForeignKey
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_savedUserId_fkey" FOREIGN KEY ("savedUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Exactly one of the two is set. Prisma cannot express this in the schema.
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_one_item_check" CHECK (num_nonnulls("jobId", "savedUserId") = 1);

ALTER TABLE "saved_items" ENABLE ROW LEVEL SECURITY;
