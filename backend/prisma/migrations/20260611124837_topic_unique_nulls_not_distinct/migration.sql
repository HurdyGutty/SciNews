-- PostgreSQL 15+ only: make nullable createdByUserId participate in topic uniqueness.
--
-- Prisma schema can express the compound unique key, but cannot currently express
-- PostgreSQL's NULLS NOT DISTINCT option. Without this manual index, duplicate
-- curated topics can bypass the database-level uniqueness guarantee because
-- curated topics have createdByUserId = NULL and normal PostgreSQL unique indexes
-- treat NULL values as distinct.

-- Drop the Prisma-generated unique index and recreate it with identical columns
-- plus NULLS NOT DISTINCT so (normalizedName, visibility, NULL) is unique.
DROP INDEX IF EXISTS "topics_normalizedName_visibility_createdByUserId_key";

CREATE UNIQUE INDEX "topics_normalizedName_visibility_createdByUserId_key"
ON "topics"("normalizedName", "visibility", "createdByUserId") NULLS NOT DISTINCT;