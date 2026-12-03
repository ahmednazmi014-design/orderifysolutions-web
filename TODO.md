# Shop POS implementation checklist

> Status: Local Shop implementation and automated checks are complete for the current scope. No production migration, deployment, code activation, commit, or push has occurred. Twenty unique signup codes and their hash provisioning line are stored outside the repository with mode 0600; they are not active until a release is separately authorized and the hashes are provisioned.

## Isolated Shop signup and accounts — locally implemented; activation/release pending

- Add the separate `/shop` area on the existing OrderifySolutions deployment for Shops; keep Restaurant signup, Restaurant accounts, Restaurant routes and Restaurant data unchanged.
- Create a distinct secure pool of 20 new single-use Shop signup codes; never reuse Restaurant codes or expose any Restaurant code value.
- Give Shop users Shop-only workspace access and sessions; prevent a Shop account from reading or changing Restaurant data.
- Keep user-supplied Orderify logo use confined to the Shop experience; show “Developed by Ahmed” and retain OrderifySolutions identity/credit.

## Shop catalog, mobile scan-to-bill and checkout — locally implemented; device-level validation open

- Create a product catalog for normal shops, separate from Restaurant menu items, with product name, SKU, barcode/QR value, category, price, stock quantity and active status.
- Let the authenticated desktop Shop till display a short-lived, one-use pairing QR; let a phone scan/claim it and pair as a remote scanner scoped to that Shop till.
- Let the paired phone camera scan a product barcode/QR, resolve it to that Shop's product and add one unit to the desktop's current bill/cart in real time; separate scans increase quantity, while retrying the same scan event must not double-count.
- Provide manual search/code entry when the phone camera is unavailable or permission is denied.
- Keep checkout and bill completion on desktop only; the paired phone is a scanner and cannot finalize a bill. Complete Shop receipts and stock handling without using Restaurant tables, kitchen tickets, recipes, or Restaurant order workflows.
- Use server-side product/price/stock authority at checkout; do not trust a scanned client price or let barcode collisions silently select the wrong product.

## Pakistan Shop localization — locally implemented; device-level validation open

- Default new Shop workspaces to Pakistan (PK), PKR and Asia/Karachi; allow owner configuration without changing Restaurant region settings.
- Add Urdu language support and RTL layout to Shop screens only.
- Leave tax configurable and Custom; invent no Pakistan tax rates.
- Do not claim or implement live Raast, JazzCash, Easypaisa or bank integration without provider documentation and merchant credentials; the user currently has no payment API credentials.

## Restaurant isolation and live-change boundary — source reviewed; production release remains blocked

- Do not alter, migrate, relabel, convert, or delete existing Restaurant workspaces, codes, orders, menu/catalog data, stored currency/tax settings, or workflows.
- Keep repository copyright, trademark and AGPL notices intact.
- Do not run a database migration against Render or deploy/release Shop code or Shop signup codes until the user separately authorizes those live actions.
