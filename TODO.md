# Shop POS implementation checklist

> Status: The Shop POS production release is live on 2026-12-03. The Shop-only Prisma migration deployed, and backend startup completed with the Shop routes registered. Twenty Shop-only signup hashes were provisioned; raw codes and hashes remain outside the repository with mode 0600. No Restaurant code, account, data, route, setting, or workflow was changed. The separately requested root Restaurant-versus-Shop portal is implemented locally; its separate deployment is pending.

## Isolated Shop signup and accounts — production live; user-flow testing open

- Add the separate `/shop` area on the existing OrderifySolutions deployment for Shops; keep Restaurant signup, Restaurant accounts, Restaurant routes and Restaurant data unchanged.
- Create a distinct secure pool of 20 new single-use Shop signup codes; never reuse Restaurant codes or expose any Restaurant code value.
- Give Shop users Shop-only workspace access and sessions; prevent a Shop account from reading or changing Restaurant data.
- Keep user-supplied Orderify logo use confined to the Shop experience; show “Developed by Ahmed” and retain OrderifySolutions identity/credit.

## Shop catalog, mobile scan-to-bill and checkout — production live; device-level validation open

- Create a product catalog for normal shops, separate from Restaurant menu items, with product name, SKU, barcode/QR value, category, price, stock quantity and active status.
- Let the authenticated desktop Shop till display a short-lived, one-use pairing QR; let a phone scan/claim it and pair as a remote scanner scoped to that Shop till.
- Let the paired phone camera scan a product barcode/QR, resolve it to that Shop's product and add one unit to the desktop's current bill/cart in real time; separate scans increase quantity, while retrying the same scan event must not double-count.
- Provide manual search/code entry when the phone camera is unavailable or permission is denied.
- Keep checkout and bill completion on desktop only; the paired phone is a scanner and cannot finalize a bill. Complete Shop receipts and stock handling without using Restaurant tables, kitchen tickets, recipes, or Restaurant order workflows.
- Use server-side product/price/stock authority at checkout; do not trust a scanned client price or let barcode collisions silently select the wrong product.

## Pakistan Shop localization — production live; device-level validation open

- Default new Shop workspaces to Pakistan (PK), PKR and Asia/Karachi; allow owner configuration without changing Restaurant region settings.
- Add Urdu language support and RTL layout to Shop screens only.
- Leave tax configurable and Custom; invent no Pakistan tax rates.
- Do not claim or implement live Raast, JazzCash, Easypaisa or bank integration without provider documentation and merchant credentials; the user currently has no payment API credentials.

## Production release and Restaurant boundary

- Shop commit `7c1e03f` was pushed to the Render-connected fork; frontend and backend auto-deploys succeeded.
- Live checks returned HTTP 200 for `/shop`, `/shop/scan`, frontend `/api/health`, and backend `/api/health`. The sandbox browser confirmed the Shop login/register UI, Urdu control, PKR/Asia-Karachi defaults, and Restaurant separation notice.
- Render startup logs show the Shop routes registered and NestJS started. Render's read-only SQL query tool could not reach the database because the database IP allowlist is empty; that setting was left unchanged. The backend Docker startup runs `prisma migrate deploy` before NestJS, and startup reached the Shop module bootstrap.
- Do not change Restaurant modules, signup codes, user data, settings, or workflows as part of Shop or portal work. Preserve Nodedr copyright and AGPL notices.

## Root entry portal — implemented locally; separate deployment pending

- Show separate Restaurant and Shop sign-in/sign-up choices on the installed instance's root landing page.
- Keep Restaurant links on the existing `/login` and `/signup` routes. Keep Shop links in `/shop`; support a direct Shop registration link with `?mode=signup`.
- Keep the existing signed-in redirect and unclaimed-install marketing route intact; the portal changes only the already-installed instance's claimed landing.
