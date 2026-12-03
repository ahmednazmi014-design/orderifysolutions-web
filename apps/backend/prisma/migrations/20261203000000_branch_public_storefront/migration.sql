-- Stable opaque public storefront token for each branch.
ALTER TABLE "branches" ADD COLUMN "publicSlug" TEXT;

UPDATE "branches"
SET "publicSlug" = md5(random()::text || clock_timestamp()::text || id)
WHERE "publicSlug" IS NULL;

ALTER TABLE "branches" ALTER COLUMN "publicSlug" SET NOT NULL;
ALTER TABLE "branches" ALTER COLUMN "publicSlug" SET DEFAULT gen_random_uuid()::text;
CREATE UNIQUE INDEX "branches_publicSlug_key" ON "branches"("publicSlug");
