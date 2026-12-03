# Shop POS — approved implementation plan

## Confirmed scope and boundary

Add a dedicated Shop POS at `/shop` on the existing OrderifySolutions deployment. Create 20 new, separate, single-use Shop signup codes. Do not convert, relabel, delete, migrate, or otherwise alter existing Restaurant workspaces, Restaurant signup codes, orders, menus, settings, tax/currency values, or workflows. Restaurant and Shop codes are separate pools; never reuse restaurant code values or include any code values in guides.

Create Shop-only workspaces, accounts/sessions, product catalog and sales records. Keep them isolated by explicit authorization and ownership checks. Add only Shop-owned database tables; do not modify restaurant rows or stored settings. No production migration or deployment without separate explicit approval.

## Shop workflow

A Shop workspace has a product catalog separate from restaurant menu items. Products include name, SKU, barcode/QR value, selling price, stock quantity, category and active status. Shop checkout creates a retail bill and receipt without restaurant tables, kitchen tickets, recipes, or restaurant menu changes. Re-scanning a product adds another unit to the current bill; products without registered codes remain searchable manually. The desktop Shop till resolves current product, price and stock and is authoritative for checkout.

The desktop Shop till is the primary cart and checkout device. It displays a short-lived, one-use QR pairing code; the phone opens `/shop/scan` and scans/claims that QR to pair as a remote scanner. The paired phone scans product barcodes/QRs using its camera, and each accepted scan adds one unit to the desktop's current Shop bill/cart in real time. Checkout remains on desktop; the phone is not a till and cannot finalize the bill. A responsive mobile scanner must provide a clear manual-code/search fallback when camera scanning is unavailable or denied. Pairing credentials are scoped to the Shop till, expire, and can be revoked; they do not grant Shop owner/catalog/checkout access.

## Pakistan and branding

Use Pakistan (PK), PKR and Asia/Karachi as Shop defaults, while allowing an owner to configure them. Tax remains Custom/configurable; do not invent rates. Urdu/RTL changes are confined to Shop screens and do not alter Restaurant language settings or layouts. No live Raast, JazzCash, Easypaisa or bank connection will be claimed without a provider, merchant account and API documentation; the user currently has no provider API/credentials, so do not build or represent one as integrated.

Use the uploaded Orderify logo for the Shop experience while retaining the OrderifySolutions name/credit and adding “Developed by Ahmed” in Shop-facing branding. Leave Restaurant branding and restaurant-uploaded logos unchanged. Preserve repository copyright, trademark and AGPL notices.

## Project structure and implementation approach

- `apps/backend/src/modules/retail/`: isolated Shop signup/code redemption, Shop accounts/sessions, till/cart lifecycle, short-lived one-use pairing and scanner credentials, products, sales, checkout and receipt API with Shop-specific guards and tenant scope validation.
- `apps/backend/prisma/schema.prisma` and a forward-only migration: additive Shop-owned tables only; no edits to Restaurant rows or stored settings.
- `apps/web/app/shop/` and `apps/web/components/retail/`: Shop-only login/signup, desktop till/cart/checkout, QR pairing display, phone scanner/pairing, catalog, bill history and receipts. Keep Shop outside the Restaurant dashboard layout and give the phone scanner no checkout controls.
- `packages/types/`: new Shop request/response schemas isolated from Restaurant order types where feasible.
- Use camera scanning in the responsive Shop phone scanner with manual search/entry fallback; poll or subscribe to the Shop till cart for near-real-time updates; preserve existing restaurant scanner and mobile POS code.

## Design direction

Use the supplied logo as the Shop-specific visual reference: high-contrast black/white wordmark with a restrained Pakistan-green accent and existing accessible component patterns. Make desktop cart/checkout and phone pairing/scanning clear on each device. Every successful scan gets immediate feedback; idempotency must prevent network retries from double-counting while separate scans intentionally add units. Respect reduced motion and support Urdu RTL typography on Shop screens only. Do not redesign Restaurant screens.

## Delivery boundary

The user separately authorized the Shop production migration, deployment, and signup-hash provisioning on 2026-12-03; the Shop release was pushed as commit `7c1e03f`. That authorization applies to the isolated Shop tables, Shop routes, and `SHOP_SIGNUP_CODE_HASHES` only.

The root Restaurant-versus-Shop portal is a separately requested, minimal entry-point change. Keep Restaurant sign-in and signup on their existing `/login` and `/signup` routes, preserve the existing signed-in redirect, and keep Shop authentication within `/shop`.

Do not migrate or alter Restaurant tables, codes, accounts, settings, orders, branding, or workflows. Preserve repository copyright, trademark, and AGPL notices.
