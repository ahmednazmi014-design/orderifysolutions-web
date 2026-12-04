CREATE TABLE "shop_khata_entries" (
  "id" TEXT NOT NULL,
  "shopId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "saleId" TEXT,
  "type" TEXT NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "note" TEXT,
  "clientRequestId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "shop_khata_entries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "shop_khata_entries_clientRequestId_key" ON "shop_khata_entries"("clientRequestId");
CREATE INDEX "shop_khata_entries_shopId_customerId_createdAt_idx" ON "shop_khata_entries"("shopId", "customerId", "createdAt");
CREATE INDEX "shop_khata_entries_shopId_createdAt_idx" ON "shop_khata_entries"("shopId", "createdAt");
ALTER TABLE "shop_khata_entries" ADD CONSTRAINT "shop_khata_entries_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shop_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "shop_khata_entries" ADD CONSTRAINT "shop_khata_entries_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "shop_customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "shop_khata_entries" ADD CONSTRAINT "shop_khata_entries_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "shop_sales"("id") ON DELETE SET NULL ON UPDATE CASCADE;
