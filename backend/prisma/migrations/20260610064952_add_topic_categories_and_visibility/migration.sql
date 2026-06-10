/*
  Warnings:

  - A unique constraint covering the columns `[normalizedName,visibility,createdByUserId]` on the table `topics` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `query` to the `topics` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "TopicVisibility" AS ENUM ('CURATED', 'USER_PRIVATE');

-- DropIndex
DROP INDEX "topics_normalizedName_key";

-- AlterTable
ALTER TABLE "topics" ADD COLUMN     "createdByUserId" TEXT,
ADD COLUMN     "query" TEXT,
ADD COLUMN     "visibility" "TopicVisibility" NOT NULL DEFAULT 'USER_PRIVATE';

-- Backfill existing topics so the new required query column can be enforced safely.
UPDATE "topics"
SET "query" = COALESCE(NULLIF(TRIM("normalizedName"), ''), NULLIF(TRIM("name"), ''), 'research')
WHERE "query" IS NULL;

-- Enforce the required query column after all existing rows have a value.
ALTER TABLE "topics" ALTER COLUMN "query" SET NOT NULL;

-- CreateTable
CREATE TABLE "arxiv_categories" (
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "group" TEXT,

    CONSTRAINT "arxiv_categories_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "topic_categories" (
    "topicId" TEXT NOT NULL,
    "categoryCode" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "topic_categories_pkey" PRIMARY KEY ("topicId","categoryCode")
);

-- CreateIndex
CREATE INDEX "topic_categories_categoryCode_idx" ON "topic_categories"("categoryCode");

-- CreateIndex
CREATE INDEX "topics_visibility_idx" ON "topics"("visibility");

-- CreateIndex
CREATE INDEX "topics_createdByUserId_idx" ON "topics"("createdByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "topics_normalizedName_visibility_createdByUserId_key" ON "topics"("normalizedName", "visibility", "createdByUserId");

-- AddForeignKey
ALTER TABLE "topics" ADD CONSTRAINT "topics_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_categories" ADD CONSTRAINT "topic_categories_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_categories" ADD CONSTRAINT "topic_categories_categoryCode_fkey" FOREIGN KEY ("categoryCode") REFERENCES "arxiv_categories"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
