CREATE TABLE "restaurant_signup_codes" (
    "id" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "consumedAt" TIMESTAMP(3),
    "restaurantId" TEXT,

    CONSTRAINT "restaurant_signup_codes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "restaurant_signup_codes_codeHash_key"
    ON "restaurant_signup_codes"("codeHash");
CREATE INDEX "restaurant_signup_codes_consumedAt_expiresAt_idx"
    ON "restaurant_signup_codes"("consumedAt", "expiresAt");
CREATE INDEX "restaurant_signup_codes_restaurantId_idx"
    ON "restaurant_signup_codes"("restaurantId");

ALTER TABLE "restaurant_signup_codes"
    ADD CONSTRAINT "restaurant_signup_codes_restaurantId_fkey"
    FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
