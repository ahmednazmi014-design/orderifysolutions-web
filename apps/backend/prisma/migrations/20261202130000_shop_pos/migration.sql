-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "shop_accounts" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'PK',
    "currency" TEXT NOT NULL DEFAULT 'PKR',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Karachi',
    "taxMode" TEXT NOT NULL DEFAULT 'CUSTOM',
    "taxRatePercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "taxConfig" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_users" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'OWNER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_signup_codes" (
    "id" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "consumedAt" TIMESTAMP(3),

    CONSTRAINT "shop_signup_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_products" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "barcode" TEXT,
    "category" TEXT,
    "price" DECIMAL(12,2) NOT NULL,
    "stock" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "taxConfig" JSONB,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shop_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_tills" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_tills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_carts" (
    "id" TEXT NOT NULL,
    "tillId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_carts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_cart_items" (
    "id" TEXT NOT NULL,
    "cartId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitPrice" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "shop_cart_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_pairings" (
    "id" TEXT NOT NULL,
    "tillId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "claimedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_pairings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_scanner_sessions" (
    "id" TEXT NOT NULL,
    "tillId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_scanner_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_scan_events" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_scan_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_sales" (
    "id" TEXT NOT NULL,
    "tillId" TEXT NOT NULL,
    "cartId" TEXT NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "taxAmount" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_sale_items" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "barcode" TEXT,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "lineTotal" DECIMAL(12,2) NOT NULL,
    "taxAmount" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "shop_sale_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shop_users_email_key" ON "shop_users"("email");

-- CreateIndex
CREATE INDEX "shop_users_shopId_idx" ON "shop_users"("shopId");

-- CreateIndex
CREATE UNIQUE INDEX "shop_sessions_tokenHash_key" ON "shop_sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "shop_sessions_userId_expiresAt_idx" ON "shop_sessions"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "shop_signup_codes_codeHash_key" ON "shop_signup_codes"("codeHash");

-- CreateIndex
CREATE INDEX "shop_products_shopId_active_name_idx" ON "shop_products"("shopId", "active", "name");

-- CreateIndex
CREATE UNIQUE INDEX "shop_products_shopId_sku_key" ON "shop_products"("shopId", "sku");

-- CreateIndex
CREATE UNIQUE INDEX "shop_products_shopId_barcode_key" ON "shop_products"("shopId", "barcode");

-- CreateIndex
CREATE INDEX "shop_tills_shopId_idx" ON "shop_tills"("shopId");

-- CreateIndex
CREATE INDEX "shop_carts_tillId_status_idx" ON "shop_carts"("tillId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "shop_cart_items_cartId_productId_key" ON "shop_cart_items"("cartId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "shop_pairings_codeHash_key" ON "shop_pairings"("codeHash");

-- CreateIndex
CREATE INDEX "shop_pairings_tillId_expiresAt_idx" ON "shop_pairings"("tillId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "shop_scanner_sessions_tokenHash_key" ON "shop_scanner_sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "shop_scanner_sessions_tillId_expiresAt_idx" ON "shop_scanner_sessions"("tillId", "expiresAt");

-- CreateIndex
CREATE INDEX "shop_scan_events_sessionId_createdAt_idx" ON "shop_scan_events"("sessionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "shop_scan_events_sessionId_eventId_key" ON "shop_scan_events"("sessionId", "eventId");

-- CreateIndex
CREATE UNIQUE INDEX "shop_sales_cartId_key" ON "shop_sales"("cartId");

-- CreateIndex
CREATE INDEX "shop_sales_tillId_createdAt_idx" ON "shop_sales"("tillId", "createdAt");

-- CreateIndex
CREATE INDEX "shop_sale_items_saleId_idx" ON "shop_sale_items"("saleId");

-- AddForeignKey
ALTER TABLE "shop_users" ADD CONSTRAINT "shop_users_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shop_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_sessions" ADD CONSTRAINT "shop_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "shop_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_products" ADD CONSTRAINT "shop_products_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shop_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_tills" ADD CONSTRAINT "shop_tills_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shop_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_carts" ADD CONSTRAINT "shop_carts_tillId_fkey" FOREIGN KEY ("tillId") REFERENCES "shop_tills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_cart_items" ADD CONSTRAINT "shop_cart_items_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "shop_carts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_cart_items" ADD CONSTRAINT "shop_cart_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "shop_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_pairings" ADD CONSTRAINT "shop_pairings_tillId_fkey" FOREIGN KEY ("tillId") REFERENCES "shop_tills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_scanner_sessions" ADD CONSTRAINT "shop_scanner_sessions_tillId_fkey" FOREIGN KEY ("tillId") REFERENCES "shop_tills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_scan_events" ADD CONSTRAINT "shop_scan_events_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "shop_scanner_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_sales" ADD CONSTRAINT "shop_sales_tillId_fkey" FOREIGN KEY ("tillId") REFERENCES "shop_tills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_sale_items" ADD CONSTRAINT "shop_sale_items_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "shop_sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_sale_items" ADD CONSTRAINT "shop_sale_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "shop_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
