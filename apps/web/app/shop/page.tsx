"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ShopBarcodeCamera } from "@/components/retail/shop-scanner";

type ShopAccount = { id: string; name: string; country?: string; currency?: string; timezone?: string; taxRatePercent?: string | number };
type ShopUser = { id: string; name: string; email: string; role: string };
type Product = {
  id: string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  category?: string | null;
  price: string | number;
  stock: string | number;
  active: boolean;
};
type CartItem = {
  productId: string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  quantity: string | number;
  unitPrice: string | number;
  lineTotal: string | number;
  stockOnHand: string | number;
};
type ShopCart = {
  id: string;
  items: CartItem[];
  subtotal: string | number;
  taxAmount: string | number;
  total: string | number;
  currency?: string;
};
type ShopSession = { account: ShopAccount; user: ShopUser };
type Sale = {
  id: string;
  createdAt: string;
  subtotal: string | number;
  taxAmount: string | number;
  total: string | number;
  currency: string;
  paymentMethod: string;
  till?: { name: string };
  items: Array<{ id: string; name: string; sku?: string | null; quantity: number; returnedQuantity?: number; unitPrice: string | number; lineTotal: string | number }>;
};
type ShopCustomer = { id: string; name: string; phone?: string | null; email?: string | null };
type ShopSupplier = { id: string; name: string; phone?: string | null; email?: string | null };
type ShopStockMovement = { id: string; productId: string; product?: { name: string; sku?: string | null }; quantityDelta: string | number; reason: string; note?: string | null };
type ShopStaff = { id: string; name: string; email: string; role: string };
type ShopShift = { id: string; openedAt: string; closedAt?: string | null; till?: { name: string }; opener?: { name: string } };
type ShopPurchase = { id: string; reference?: string | null; total: string | number; createdAt: string; supplier?: { name: string } | null; items?: Array<{ id: string; quantity: string | number; product?: { name: string } }> };
type ShopRecords = { customers: ShopCustomer[]; suppliers: ShopSupplier[]; movements: ShopStockMovement[]; staff: ShopStaff[]; shifts: ShopShift[]; purchases: ShopPurchase[] };
type ShopReport = { salesCount: number; revenue: number; refunds: number; netRevenue: number; lowStockProducts: number; totalProducts: number; topProducts: Array<{ id: string; name: string; quantity: number }> };
type KhataEntry = { id: string; type: "CREDIT" | "PAYMENT"; amount: number; note?: string | null; saleId?: string | null; createdAt: string };
type KhataCustomer = { id: string; name: string; phone?: string | null; email?: string | null; balance: number; entries: KhataEntry[] };

async function shopRequest<T>(path: string, body?: unknown, method?: string): Promise<T> {
  const response = await fetch(`/api/v1/shop${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    credentials: "include",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof payload.message === "string" ? payload.message : "Shop request failed";
    throw new Error(Array.isArray(payload.message) ? payload.message.join(", ") : message);
  }
  return payload as T;
}

function money(value: string | number, currency: string) {
  return new Intl.NumberFormat("en-PK", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value || 0));
}

export default function ShopPage() {
  const [session, setSession] = useState<ShopSession | null>(null);
  const [mode, setMode] = useState<"login" | "signup">(() => {
    if (typeof window === "undefined") return "login";
    return new URLSearchParams(window.location.search).get("mode") === "signup" ? "signup" : "login";
  });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signupCode, setSignupCode] = useState("");
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [tillId, setTillId] = useState("");
  const [cart, setCart] = useState<ShopCart | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [productSearch, setProductSearch] = useState("");
  const [pairCode, setPairCode] = useState("");
  const [pairExpires, setPairExpires] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [language, setLanguage] = useState<"en" | "ur">("en");
  const [settingsDraft, setSettingsDraft] = useState({ country: "", currency: "", timezone: "", taxRatePercent: "" });
  const [newProduct, setNewProduct] = useState({ name: "", sku: "", barcode: "", category: "", price: "", stockOnHand: "" });
  const [section, setSection] = useState("POS");
  const [records, setRecords] = useState<ShopRecords>({ customers: [], suppliers: [], movements: [], staff: [], shifts: [], purchases: [] });
  const [khata, setKhata] = useState<KhataCustomer[]>([]);
  const [report, setReport] = useState<ShopReport | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [customerId, setCustomerId] = useState("");

  const currency = session?.account.currency || "PKR";
  const filteredProducts = useMemo(() => {
    const needle = productSearch.trim().toLocaleLowerCase();
    if (!needle) return products;
    return products.filter((product) => [product.name, product.sku, product.barcode, product.category].some((v) => v?.toLocaleLowerCase().includes(needle)));
  }, [productSearch, products]);

  const refreshCart = useCallback(async (id: string) => {
    const current = await shopRequest<ShopCart>(`/tills/${encodeURIComponent(id)}/cart`);
    setCart(current);
  }, []);

  const refreshProducts = useCallback(async () => {
    const result = await shopRequest<Product[]>("/products");
    setProducts(result);
  }, []);

  const refreshSales = useCallback(async () => {
    setSales(await shopRequest<Sale[]>("/sales"));
  }, []);

  const refreshCustomers = useCallback(async () => {
    const customers = await shopRequest<ShopCustomer[]>("/customers");
    setRecords((current) => ({ ...current, customers }));
  }, []);

  const refreshKhata = useCallback(async () => {
    setKhata(await shopRequest<KhataCustomer[]>("/khata"));
  }, []);

  const enterTill = useCallback(async () => {
    const savedId = window.localStorage.getItem("orderify-shop-till");
    if (savedId) {
      try {
        await refreshCart(savedId);
        setTillId(savedId);
        return;
      } catch {
        window.localStorage.removeItem("orderify-shop-till");
      }
    }
    const till = await shopRequest<{ id: string; name?: string; cart?: ShopCart }>("/tills", { name: "Main Till" });
    setTillId(till.id);
    window.localStorage.setItem("orderify-shop-till", till.id);
    if (till.cart) setCart(till.cart);
    else await refreshCart(till.id);
  }, [refreshCart]);

  const loadSession = useCallback(async () => {
    let current: ShopSession;
    try {
      current = await shopRequest<ShopSession>("/auth/me");
    } catch {
      setSession(null);
      setLoading(false);
      return;
    }
    setSession(current);
    try {
      await Promise.all([enterTill(), refreshProducts(), refreshSales(), refreshCustomers()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Shop data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [enterTill, refreshProducts, refreshSales, refreshCustomers]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadSession(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadSession]);

  useEffect(() => {
    if (!tillId) return;
    const timer = window.setInterval(() => { void refreshCart(tillId).catch(() => undefined); }, 1000);
    return () => window.clearInterval(timer);
  }, [refreshCart, tillId]);

  async function submitAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const path = mode === "login" ? "/auth/login" : "/auth/register";
      const body = mode === "login"
        ? { email: email.trim(), password }
        : { shopName: shopName.trim(), ownerName: ownerName.trim(), email: email.trim(), password, signupCode: signupCode.trim() };
      const result = await shopRequest<ShopSession>(path, body);
      setSession(result);
      await Promise.all([enterTill(), refreshProducts(), refreshSales(), refreshCustomers()]);
      setNotice(labels.saleReady);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in. Check the connection and try again.");
    } finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true);
    try { await shopRequest("/auth/logout", {}); } catch { /* clear local view even if the network is interrupted */ }
    window.localStorage.removeItem("orderify-shop-till");
    setSession(null); setCart(null); setTillId(""); setPairCode(""); setBusy(false);
  }

  async function createProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    try {
      await shopRequest<Product>("/products", {
        name: newProduct.name.trim(), sku: newProduct.sku.trim() || undefined,
        barcode: newProduct.barcode.trim() || undefined, category: newProduct.category.trim() || undefined,
        price: Number(newProduct.price), stock: Number(newProduct.stockOnHand),
      });
      setNewProduct({ name: "", sku: "", barcode: "", category: "", price: "", stockOnHand: "" });
      await refreshProducts(); setNotice(labels.productSaved);
    } catch (err) { setError(err instanceof Error ? err.message : "Product could not be saved."); }
    finally { setBusy(false); }
  }

  async function toggleProduct(product: Product) {
    setError(""); setNotice(""); setBusy(true);
    try {
      await shopRequest<Product>(`/products/${encodeURIComponent(product.id)}`, { active: !product.active }, "PATCH");
      await refreshProducts();
      setNotice(product.active ? labels.productInactive : labels.productActive);
    } catch (err) { setError(err instanceof Error ? err.message : "Product status could not be updated."); }
    finally { setBusy(false); }
  }

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    try {
      const result = await shopRequest<{ account: ShopAccount }>("/settings", {
        country: (settingsDraft.country || session?.account.country || "PK").trim().toUpperCase(),
        currency: (settingsDraft.currency || session?.account.currency || "PKR").trim().toUpperCase(),
        timezone: (settingsDraft.timezone || session?.account.timezone || "Asia/Karachi").trim(),
        taxRatePercent: settingsDraft.taxRatePercent === "" ? Number(session?.account.taxRatePercent ?? 0) : Number(settingsDraft.taxRatePercent),
      }, "PATCH");
      setSession((current) => current ? { ...current, account: result.account } : current);
      setNotice(labels.settingsSaved);
    } catch (err) { setError(err instanceof Error ? err.message : "Settings could not be saved."); }
    finally { setBusy(false); }
  }

  async function makePairing() {
    if (!tillId) return;
    setError(""); setNotice(""); setBusy(true);
    try {
      const result = await shopRequest<{ code: string; expiresAt: string }>(`/tills/${encodeURIComponent(tillId)}/pairings`, {});
      setPairCode(result.code); setPairExpires(result.expiresAt);
      setNotice(labels.pairingReady);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create a pairing QR."); }
    finally { setBusy(false); }
  }

  async function checkout() {
    if (!tillId || !cart?.items.length) return;
    if (paymentMethod === "KHATA" && !customerId) {
      setError(labels.selectKhataCustomer);
      return;
    }
    if (!window.confirm(`${labels.confirmCheckout} ${money(cart.total, currency)}? ${labels.manualPayment}`)) return;
    setError(""); setNotice(""); setBusy(true);
    try {
      const sale = await shopRequest<Sale>(`/tills/${encodeURIComponent(tillId)}/checkout`, { paymentMethod, ...(customerId ? { customerId } : {}) });
      setNotice(labels.checkoutDone);
      setSelectedSale(sale);
      await Promise.all([refreshCart(tillId), refreshSales(), paymentMethod === "KHATA" ? refreshKhata() : Promise.resolve()]);
    } catch (err) { setError(err instanceof Error ? err.message : "Checkout failed. Please review stock and retry."); }
    finally { setBusy(false); }
  }

  const loadPanel = useCallback(async (tab: string) => {
    if (tab === "Reports") {
      const now = new Date(), from = new Date(now); from.setDate(from.getDate() - 30);
      setReport(await shopRequest<ShopReport>(`/reports/summary?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(now.toISOString())}`));
    } else if (tab === "Inventory") {
      const movements = await shopRequest<ShopStockMovement[]>("/inventory/movements");
      setRecords((v) => ({ ...v, movements }));
    } else if (tab === "Suppliers") {
      const suppliers = await shopRequest<ShopSupplier[]>("/suppliers");
      setRecords((v) => ({ ...v, suppliers }));
    } else if (tab === "Purchases") {
      const [purchases, suppliers] = await Promise.all([
        shopRequest<ShopPurchase[]>("/purchases"),
        shopRequest<ShopSupplier[]>("/suppliers"),
      ]);
      setRecords((v) => ({ ...v, purchases, suppliers }));
    } else if (tab === "Customers") {
      const customers = await shopRequest<ShopCustomer[]>("/customers");
      setRecords((v) => ({ ...v, customers }));
    } else if (tab === "Khata") {
      await refreshKhata();
    } else if (tab === "Sales") {
      await refreshSales();
    } else if (tab === "Staff") {
      const staff = await shopRequest<ShopStaff[]>("/staff");
      setRecords((v) => ({ ...v, staff }));
    } else if (tab === "Settings") {
      const shifts = await shopRequest<ShopShift[]>("/shifts");
      setRecords((v) => ({ ...v, shifts }));
    }
  }, [refreshSales, refreshKhata]);
  useEffect(() => {
    if (!session || section === "POS") return;
    const timer = window.setTimeout(() => {
      void loadPanel(section).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load Shop data."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [section, session, loadPanel]);

  async function submitPanel(event: React.FormEvent<HTMLFormElement>, endpoint: string, body: unknown, refresh = section) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try { await shopRequest(endpoint, body); setForm({}); await loadPanel(refresh); if (["Inventory", "Purchases"].includes(refresh)) await refreshProducts(); setNotice(labels.saved); }
    catch (e) { setError(e instanceof Error ? e.message : labels.failed); } finally { setBusy(false); }
  }
  async function addCartProduct(productId: string) { if (!tillId) return; setBusy(true); setError(""); try { await shopRequest(`/tills/${encodeURIComponent(tillId)}/cart/items`, { productId, quantity: 1 }); await refreshCart(tillId); } catch(e) { setError(e instanceof Error ? e.message : labels.failed); } finally { setBusy(false); } }
  async function changeCartQty(productId: string, quantity: number) { if (!tillId) return; setBusy(true); try { const path = `/tills/${encodeURIComponent(tillId)}/cart/items/${encodeURIComponent(productId)}`; if (quantity <= 0) await shopRequest(path, undefined, "DELETE"); else await shopRequest(path, { quantity }, "PATCH"); await refreshCart(tillId); } catch(e) { setError(e instanceof Error ? e.message : labels.failed); } finally { setBusy(false); } }

  const qrValue = pairCode && typeof window !== "undefined" ? `${window.location.origin}/shop/scan#${pairCode}` : "";
  const labels = language === "en"
    ? {
      title: "Shop Till", products: "Products", cart: "Current bill", pair: "Pair phone scanner", logout: "Sign out", checkout: "Complete bill",
      scanHelp: "Pair a phone to scan items into this bill. Checkout stays here on desktop.", language: "اردو", tagline: "Retail, made simple.", intro: "Independent shop catalog, stock and checkout — with a paired phone scanner that adds directly to your desktop bill.",
      login: "Shop login", register: "Register shop", shopName: "Shop name", ownerName: "Owner name", signupCode: "Single-use Shop signup code", email: "Email", password: "Password", wait: "Please wait…", signIn: "Sign in to Shop", createAccount: "Create Shop account", restaurantSeparate: "Restaurant accounts and signup codes are separate and unaffected.",
      search: "Search name, SKU or barcode", noProducts: "No products yet. Add the first product below.", noCode: "No SKU or barcode", active: "Active", inactive: "Inactive", activate: "Activate", deactivate: "Deactivate", addProduct: "Add a catalog product", productName: "Product name", sku: "SKU (optional)", barcode: "Barcode or QR value (optional)", scanBarcode: "Open camera to scan barcode", category: "Category (optional)", price: "Price", stock: "Stock quantity", saveProduct: "Save product", desktopBill: "Desktop till bill", lines: "lines", pairToStart: "Pair a phone scanner to start adding items.", subtotal: "Subtotal", tax: "Tax (configured by owner)", total: "Total", recordPayment: "Record payment as (manual)", cash: "Cash", cardManual: "Card — manual record", otherManual: "Other — manual record", khata: "Khata — customer credit", selectKhataCustomer: "Select a customer before using Khata.", noProvider: "No bank, Raast, JazzCash or Easypaisa provider is connected.",
      remoteScanner: "Remote scanner", pairingHelp: "Open the phone camera or Shop scanner and scan this pairing QR.", singleUse: "single-use", freshQr: "Generate a fresh pairing QR", showQr: "Show pairing QR", qrOnDemand: "Pairing QR is created on demand and expires shortly after use.", settings: "Shop region and tax settings", country: "Country (ISO code)", currency: "Currency", timezone: "Timezone", taxRate: "Custom tax rate (%) — set only the rate your business is required to use", saveSettings: "Save Shop settings", footerTax: "Custom tax",
      receipt: "Receipt", printReceipt: "Print receipt", closeReceipt: "Close", sale: "Sale", payment: "Payment", developed: "Developed by Ahmed", expires: "Expires", soon: "soon", history: "Recent sales and receipts", noSales: "No completed sales yet.", openReceipt: "View receipt", saleReady: "Shop till ready.", productSaved: "Product saved to the Shop catalog.", productInactive: "Product deactivated; it will no longer appear in scanner search.", productActive: "Product activated and available to scan.", settingsSaved: "Shop settings saved. No tax rate is preconfigured.", pairingReady: "Pairing QR is ready. Scan it with the Shop scanner on your phone.", confirmCheckout: "Complete this bill for", manualPayment: "Payment is recorded manually; no payment provider is connected.", checkoutDone: "Sale completed. Payment was recorded manually.", noTaxRates: "No tax rate is preconfigured.", saved: "Saved successfully.", failed: "Request failed.", nav: ["POS", "Inventory", "Suppliers", "Purchases", "Customers", "Khata", "Sales", "Reports", "Staff", "Settings"], add: "Add", name: "Name", phone: "Phone", notes: "Notes", reason: "Reason", product: "Product", quantity: "Quantity", unitCost: "Unit cost", supplier: "Supplier", reference: "Reference", adjust: "Adjust stock", receivePurchase: "Receive purchase", create: "Create", returnSale: "Return items", refundMethod: "Refund method", from: "From", to: "To", openShift: "Open shift", closeShift: "Close shift", openingCash: "Opening cash", closingCash: "Closing cash", role: "Role", staffName: "Staff name", emailStaff: "Email", staffPassword: "Password", reportSales: "Sales", revenue: "Revenue", refunds: "Refunds", net: "Net revenue", lowStock: "Low stock (≤ 5)", topProducts: "Top products", selectProduct: "Select product", selectSale: "Select sale", remaining: "left", returnReason: "Return reason", customer: "Customer", manualAdd: "Add to bill", qty: "Qty",
    }
    : {
      title: "دکان کا کاؤنٹر", products: "مصنوعات", cart: "موجودہ بل", pair: "فون اسکینر جوڑیں", logout: "سائن آؤٹ", checkout: "بل مکمل کریں",
      scanHelp: "اشیا اسکین کرنے کے لیے فون جوڑیں۔ ادائیگی ڈیسک ٹاپ پر مکمل ہوگی۔", language: "English", tagline: "آسان دکان، آسان حساب۔", intro: "اپنی دکان کی مصنوعات، اسٹاک اور بل سنبھالیں۔ فون اسکینر سے اشیا براہِ راست ڈیسک ٹاپ بل میں شامل کریں۔",
      login: "دکان لاگ اِن", register: "دکان رجسٹر کریں", shopName: "دکان کا نام", ownerName: "مالک کا نام", signupCode: "ایک بار استعمال ہونے والا دکان کوڈ", email: "ای میل", password: "پاس ورڈ", wait: "براہِ کرم انتظار کریں…", signIn: "دکان میں داخل ہوں", createAccount: "دکان اکاؤنٹ بنائیں", restaurantSeparate: "ریستوران کے اکاؤنٹس اور کوڈ الگ ہیں؛ ان میں کوئی تبدیلی نہیں ہوئی۔",
      search: "نام، SKU یا بارکوڈ تلاش کریں", noProducts: "ابھی مصنوعات موجود نہیں۔ نیچے پہلی پروڈکٹ شامل کریں۔", noCode: "SKU یا بارکوڈ نہیں", active: "فعال", inactive: "غیر فعال", activate: "فعال کریں", deactivate: "غیر فعال کریں", addProduct: "کیٹلاگ میں پروڈکٹ شامل کریں", productName: "پروڈکٹ کا نام", sku: "SKU (اختیاری)", barcode: "بارکوڈ یا QR (اختیاری)", scanBarcode: "کیمرہ کھول کر بارکوڈ اسکین کریں", category: "زمرہ (اختیاری)", price: "قیمت", stock: "اسٹاک کی مقدار", saveProduct: "پروڈکٹ محفوظ کریں", desktopBill: "ڈیسک ٹاپ کاؤنٹر کا بل", lines: "اشیا", pairToStart: "اشیا شامل کرنے کے لیے فون اسکینر جوڑیں۔", subtotal: "ذیلی مجموعہ", tax: "ٹیکس (مالک کی ترتیب کے مطابق)", total: "کل", recordPayment: "ادائیگی درج کریں (دستی)", cash: "نقد", cardManual: "کارڈ — دستی اندراج", otherManual: "دیگر — دستی اندراج", khata: "کھاتا — گاہک کا ادھار", selectKhataCustomer: "کھاتا استعمال کرنے سے پہلے گاہک منتخب کریں۔", noProvider: "بینک، Raast، JazzCash یا Easypaisa کی کوئی سروس منسلک نہیں ہے۔",
      remoteScanner: "ریموٹ اسکینر", pairingHelp: "فون کیمرہ یا Shop اسکینر کھولیں اور یہ QR اسکین کریں۔", singleUse: "صرف ایک بار", freshQr: "نیا pairing QR بنائیں", showQr: "pairing QR دکھائیں", qrOnDemand: "QR ضرورت پر بنایا جاتا ہے اور جلد ختم ہو جاتا ہے۔", settings: "دکان کا علاقہ اور ٹیکس", country: "ملک (ISO کوڈ)", currency: "کرنسی", timezone: "ٹائم زون", taxRate: "حسبِ ضرورت ٹیکس شرح (%) — صرف اپنے کاروبار پر لاگو شرح درج کریں", saveSettings: "دکان کی ترتیبات محفوظ کریں", footerTax: "حسبِ ضرورت ٹیکس",
      receipt: "رسید", printReceipt: "رسید پرنٹ کریں", closeReceipt: "بند کریں", sale: "فروخت", payment: "ادائیگی", developed: "احمد کی جانب سے تیار کردہ", expires: "میعاد", soon: "جلد", history: "حالیہ فروخت اور رسیدیں", noSales: "ابھی کوئی فروخت مکمل نہیں ہوئی۔", openReceipt: "رسید دیکھیں", saleReady: "دکان کا کاؤنٹر تیار ہے۔", productSaved: "پروڈکٹ دکان کے کیٹلاگ میں محفوظ ہوگئی۔", productInactive: "پروڈکٹ غیر فعال ہوگئی؛ اب اسکینر تلاش میں ظاہر نہیں ہوگی۔", productActive: "پروڈکٹ فعال ہے اور اسکین کی جا سکتی ہے۔", settingsSaved: "دکان کی ترتیبات محفوظ ہوگئیں۔ کوئی ٹیکس شرح پہلے سے مقرر نہیں۔", pairingReady: "Pairing QR تیار ہے۔ اسے فون کے Shop اسکینر سے اسکین کریں۔", confirmCheckout: "اس بل کو مکمل کریں، رقم", manualPayment: "ادائیگی دستی درج ہوگی؛ کوئی ادائیگی سروس منسلک نہیں۔", checkoutDone: "فروخت مکمل؛ ادائیگی دستی درج ہوئی۔", noTaxRates: "کوئی ٹیکس شرح پہلے سے مقرر نہیں۔", saved: "کامیابی سے محفوظ ہوگیا۔", failed: "درخواست مکمل نہیں ہوئی۔", nav: ["POS", "اسٹاک", "سپلائر", "خریداری", "گاہک", "کھاتا", "فروخت", "رپورٹس", "عملہ", "ترتیبات"], add: "شامل کریں", name: "نام", phone: "فون", notes: "نوٹس", reason: "وجہ", product: "پروڈکٹ", quantity: "مقدار", unitCost: "فی یونٹ لاگت", supplier: "سپلائر", reference: "حوالہ", adjust: "اسٹاک درست کریں", receivePurchase: "خریداری وصول کریں", create: "بنائیں", returnSale: "اشیا واپس کریں", refundMethod: "رقم واپسی کا طریقہ", from: "سے", to: "تک", openShift: "شفٹ شروع کریں", closeShift: "شفٹ بند کریں", openingCash: "ابتدائی نقد", closingCash: "اختتامی نقد", role: "کردار", staffName: "عملے کا نام", emailStaff: "ای میل", staffPassword: "پاس ورڈ", reportSales: "فروخت", revenue: "آمدنی", refunds: "واپسی", net: "خالص آمدنی", lowStock: "کم اسٹاک (≤ 5)", topProducts: "زیادہ فروخت مصنوعات", selectProduct: "پروڈکٹ منتخب کریں", selectSale: "فروخت منتخب کریں", remaining: "باقی", returnReason: "واپسی کی وجہ", customer: "گاہک", manualAdd: "بل میں شامل کریں", qty: "تعداد",
    };

  const field = (key: string, placeholder: string, type = "text") => <Input aria-label={placeholder} placeholder={placeholder} type={type} required={key === "name" || key === "password" || key === "quantity" || key === "unitCost" || key === "openingCash" || key === "closingCash" || (key === "email" && section === "Staff") || (key === "reason" && section === "Inventory")} min={type === "number" && section !== "Inventory" ? (key === "openingCash" || key === "closingCash" ? 0 : 0.001) : undefined} step={type === "number" && key === "unitCost" ? "0.01" : type === "number" && section === "Purchases" && key === "quantity" ? "0.001" : undefined} value={form[key] || ""} onChange={e => setForm(v => ({ ...v, [key]: e.target.value }))} />;
  const canManageShop = ["OWNER", "MANAGER"].includes(session?.user.role || "");
  const settingsForm = canManageShop && <form onSubmit={saveSettings} className="mt-4 grid gap-3 sm:grid-cols-2">
    <label className="space-y-1 text-xs text-zinc-500"><span>{labels.country}</span><Input maxLength={2} value={settingsDraft.country || session?.account.country || "PK"} onChange={(e) => setSettingsDraft({ ...settingsDraft, country: e.target.value })} /></label>
    <label className="space-y-1 text-xs text-zinc-500"><span>{labels.currency}</span><Input maxLength={3} value={settingsDraft.currency || session?.account.currency || "PKR"} onChange={(e) => setSettingsDraft({ ...settingsDraft, currency: e.target.value })} /></label>
    <label className="space-y-1 text-xs text-zinc-500 sm:col-span-2"><span>{labels.timezone}</span><Input value={settingsDraft.timezone || session?.account.timezone || "Asia/Karachi"} onChange={(e) => setSettingsDraft({ ...settingsDraft, timezone: e.target.value })} /></label>
    <label className="space-y-1 text-xs text-zinc-500 sm:col-span-2"><span>{labels.taxRate}</span><Input type="number" min="0" max="100" step="0.01" value={settingsDraft.taxRatePercent === "" ? session?.account.taxRatePercent ?? 0 : settingsDraft.taxRatePercent} onChange={(e) => setSettingsDraft({ ...settingsDraft, taxRatePercent: e.target.value })} /></label>
    <Button disabled={busy} type="submit" className="sm:col-span-2 bg-[#11633e] hover:bg-[#0e5435]">{labels.saveSettings}</Button>
  </form>;
  const productOptions = <select required aria-label={labels.selectProduct} className="min-h-11 rounded-lg border px-3" value={form.productId || ""} onChange={e => setForm(v => ({...v, productId:e.target.value}))}><option value="">{labels.selectProduct}</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} · {p.stock}</option>)}</select>;
  const panelContent = section === "Customers" ? <><form onSubmit={e=>submitPanel(e,"/customers",{name:form.name,phone:form.phone||undefined,email:form.email||undefined,notes:form.notes||undefined})} className="grid gap-3 sm:grid-cols-2">{field("name",labels.name)}{field("phone",labels.phone,"tel")}{field("email",labels.email,"email")}{field("notes",labels.notes)}<Button disabled={busy} className="min-h-11">{labels.create}</Button></form><div className="divide-y">{records.customers.map((r)=><p key={r.id} className="py-3">{r.name} · {r.phone || r.email || ""}</p>)}</div></>
  : section === "Suppliers" ? <>{canManageShop && <form onSubmit={e=>submitPanel(e,"/suppliers",{name:form.name,phone:form.phone||undefined,email:form.email||undefined,notes:form.notes||undefined})} className="grid gap-3 sm:grid-cols-2">{field("name",labels.name)}{field("phone",labels.phone,"tel")}{field("email",labels.email,"email")}{field("notes",labels.notes)}<Button disabled={busy} className="min-h-11">{labels.create}</Button></form>}<div className="divide-y">{records.suppliers.map((r)=><p key={r.id} className="py-3">{r.name} · {r.phone || r.email || ""}</p>)}</div></>
  : section === "Inventory" ? <>{canManageShop && <form onSubmit={e=>submitPanel(e,"/inventory/adjustments",{productId:form.productId,quantityDelta:Number(form.quantity),reason:form.reason,note:form.notes||undefined})} className="grid gap-3 sm:grid-cols-2">{productOptions}{field("quantity",labels.quantity,"number")}{field("reason",labels.reason)}{field("notes",labels.notes)}<Button disabled={busy} className="min-h-11">{labels.adjust}</Button></form>}<div className="divide-y">{records.movements.map((r,i)=><p key={r.id||i} className="py-3">{r.product?.name || r.productId} · {r.quantityDelta} · {r.reason}</p>)}</div></>
  : section === "Purchases" ? <>{canManageShop && <form onSubmit={e=>submitPanel(e,"/purchases",{supplierId:form.supplierId||undefined,reference:form.reference||undefined,items:[{productId:form.productId,quantity:Number(form.quantity),unitCost:Number(form.unitCost)}]})} className="grid gap-3 sm:grid-cols-2"><select aria-label={labels.supplier} className="min-h-11 rounded-lg border px-3" value={form.supplierId||""} onChange={e=>setForm(v=>({...v,supplierId:e.target.value}))}><option value="">{labels.supplier}</option>{records.suppliers.map((r)=><option key={r.id} value={r.id}>{r.name}</option>)}</select>{field("reference",labels.reference)}{productOptions}{field("quantity",labels.quantity,"number")}{field("unitCost",labels.unitCost,"number")}<Button disabled={busy} className="min-h-11">{labels.receivePurchase}</Button></form>}<div className="divide-y">{records.purchases?.map((purchase)=><article key={purchase.id} className="py-3"><p className="font-medium">{purchase.reference || purchase.id.slice(-8)} · {money(purchase.total,currency)}</p><p className="text-xs text-zinc-500">{purchase.supplier?.name || labels.supplier} · {new Date(purchase.createdAt).toLocaleString()}</p>{purchase.items?.map((item)=><p key={item.id} className="text-sm">{item.product?.name} × {item.quantity}</p>)}</article>)}</div></>
  : section === "Staff" ? <><form onSubmit={e=>submitPanel(e,"/staff",{name:form.name,email:form.email,password:form.password,role:form.role})} className="grid gap-3 sm:grid-cols-2">{field("name",labels.staffName)}{field("email",labels.emailStaff,"email")}{field("password",labels.staffPassword,"password")}<select required aria-label={labels.role} className="min-h-11 rounded-lg border px-3" value={form.role||"STAFF"} onChange={e=>setForm(v=>({...v,role:e.target.value}))}><option>STAFF</option><option>CASHIER</option><option>MANAGER</option></select><Button disabled={busy} className="min-h-11">{labels.create}</Button></form><div className="divide-y">{records.staff.map((r)=><p key={r.id} className="py-3">{r.name} · {r.email} · {r.role}</p>)}</div></>
  : section === "Khata" ? <div className="space-y-5"><div className="grid gap-3 sm:grid-cols-2"><form onSubmit={e=>submitPanel(e,"/khata/credit",{customerId:form.khataCustomerId,amount:Number(form.khataAmount),note:form.khataNote||undefined},"Khata")} className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4"><h2 className="font-semibold text-amber-950">Record credit sale</h2><select required aria-label="Khata customer" className="min-h-11 w-full rounded-lg border px-3" value={form.khataCustomerId||""} onChange={e=>setForm(v=>({...v,khataCustomerId:e.target.value}))}><option value="">{labels.customer}</option>{records.customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><Input required min="0.01" step="0.01" type="number" placeholder="Amount" value={form.khataAmount||""} onChange={e=>setForm(v=>({...v,khataAmount:e.target.value}))}/><Input placeholder="Note (optional)" value={form.khataNote||""} onChange={e=>setForm(v=>({...v,khataNote:e.target.value}))}/><Button disabled={busy} className="min-h-11 w-full bg-amber-700 hover:bg-amber-800">Add to Khata</Button></form><form onSubmit={e=>submitPanel(e,"/khata/payment",{customerId:form.khataCustomerId,amount:Number(form.khataAmount),note:form.khataNote||undefined},"Khata")} className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"><h2 className="font-semibold text-emerald-950">Record payment</h2><select required aria-label="Khata customer" className="min-h-11 w-full rounded-lg border px-3" value={form.khataCustomerId||""} onChange={e=>setForm(v=>({...v,khataCustomerId:e.target.value}))}><option value="">{labels.customer}</option>{records.customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><Input required min="0.01" step="0.01" type="number" placeholder="Amount" value={form.khataAmount||""} onChange={e=>setForm(v=>({...v,khataAmount:e.target.value}))}/><Input placeholder="Note (optional)" value={form.khataNote||""} onChange={e=>setForm(v=>({...v,khataNote:e.target.value}))}/><Button disabled={busy} className="min-h-11 w-full bg-emerald-700 hover:bg-emerald-800">Record payment</Button></form></div><div className="divide-y rounded-xl border">{khata.length ? khata.map(customer=><details key={customer.id} className="group p-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-3"><span><strong>{customer.name}</strong><small className="ml-2 text-zinc-500">{customer.phone || customer.email || ""}</small></span><span className={`font-bold ${customer.balance > 0 ? "text-amber-700" : "text-emerald-700"}`}>{money(customer.balance,currency)}</span></summary><div className="mt-3 space-y-2 border-t pt-3">{customer.entries.length ? customer.entries.map(entry=><div key={entry.id} className="flex justify-between gap-3 text-sm"><span>{entry.type === "CREDIT" ? "Credit sale" : "Payment"}{entry.note ? ` · ${entry.note}` : ""}<small className="block text-xs text-zinc-500">{new Date(entry.createdAt).toLocaleString()}</small></span><span className={entry.amount > 0 ? "text-amber-700" : "text-emerald-700"}>{entry.amount > 0 ? "+" : ""}{money(entry.amount,currency)}</span></div>) : <p className="text-sm text-zinc-500">No ledger entries yet.</p>}</div></details>) : <p className="p-6 text-center text-sm text-zinc-500">Create a Shop customer to start a Khata ledger.</p>}</div></div>
  : section === "Sales" ? <div className="divide-y">{sales.map(s=><article key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p>{labels.sale} #{s.id.slice(-8)} · {money(s.total,s.currency||currency)}</p><p className="text-xs text-zinc-500">{new Date(s.createdAt).toLocaleString()}</p></div><Button type="button" variant="outline" onClick={()=>{setSelectedSale(s);setForm({refundMethod:"CASH"});}}>{labels.openReceipt}</Button></article>)}{selectedSale && <form onSubmit={e=>submitPanel(e,`/sales/${encodeURIComponent(selectedSale.id)}/returns`,{items:[{saleItemId:form.saleItemId,quantity:Number(form.quantity)}],reason:form.reason||undefined,refundMethod:form.refundMethod||"CASH"},"Sales")} className="grid gap-3 sm:grid-cols-2"><select required aria-label={labels.returnSale} className="min-h-11 rounded-lg border px-3" value={form.saleItemId||""} onChange={e=>setForm(v=>({...v,saleItemId:e.target.value}))}><option value="">{labels.returnSale}</option>{selectedSale.items.map(item=><option key={item.id} value={item.id}>{item.name} × {Math.max(0,item.quantity-(item.returnedQuantity||0))} {labels.remaining}</option>)}</select>{field("quantity",labels.quantity,"number")}{field("reason",labels.returnReason)}<select aria-label={labels.refundMethod} className="min-h-11 rounded-lg border px-3" value={form.refundMethod||"CASH"} onChange={e=>setForm(v=>({...v,refundMethod:e.target.value}))}><option value="CASH">{labels.cash}</option><option value="CARD">{labels.cardManual}</option><option value="OTHER">{labels.otherManual}</option></select><Button disabled={busy} className="min-h-11">{labels.returnSale}</Button></form>}</div>
  : section === "Reports" ? <div className="grid gap-3 sm:grid-cols-2">{report ? <>{[[labels.reportSales,report.salesCount],[labels.revenue,money(report.revenue||0,currency)],[labels.refunds,money(report.refunds||0,currency)],[labels.net,money(report.netRevenue||0,currency)],[labels.lowStock,report.lowStockProducts],[labels.product,report.totalProducts]].map(([k,v])=><div key={k} className="rounded-xl bg-zinc-50 p-4"><p className="text-sm text-zinc-500">{k}</p><p className="mt-1 text-xl font-semibold">{v}</p></div>)}<div className="sm:col-span-2"><h2 className="font-semibold">{labels.topProducts}</h2>{report.topProducts?.map((p,i)=><p key={p.id||p.name||i} className="py-2">{p.name} · {p.quantity}</p>)}</div></> : <p>{labels.wait}</p>}</div>
  : section === "Settings" ? <>{!records.shifts.some((shift)=>!shift.closedAt) && <form onSubmit={e=>submitPanel(e,`/tills/${encodeURIComponent(tillId)}/shifts/open`,{cash:Number(form.openingCash)},"Settings")} className="flex flex-wrap gap-3">{field("openingCash",labels.openingCash,"number")}<Button disabled={busy} className="min-h-11">{labels.openShift}</Button></form>}<div className="divide-y">{records.shifts.map((r)=><div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span>{language === "ur" ? (r.closedAt ? "بند" : "کھلی") : (r.closedAt ? "Closed" : "Open")} · {r.till?.name || "Till"} · {r.openedAt ? new Date(r.openedAt).toLocaleString() : ""}{r.opener?.name ? ` · ${r.opener.name}` : ""}</span>{r.id && !r.closedAt && <form onSubmit={e=>submitPanel(e,`/shifts/${encodeURIComponent(r.id)}/close`,{cash:Number(form.closingCash)},"Settings")} className="flex gap-2">{field("closingCash",labels.closingCash,"number")}<Button disabled={busy} className="min-h-11">{labels.closeShift}</Button></form>}</div>)}</div>{canManageShop && <details className="rounded-xl border border-zinc-200 p-4"><summary className="cursor-pointer font-medium">{labels.settings}</summary>{settingsForm}</details>}</> : null;

  if (loading) return <main lang={language === "ur" ? "ur" : "en"} dir={language === "ur" ? "rtl" : "ltr"} className="min-h-screen bg-[#f4f6f4] p-8 text-center text-sm text-zinc-600">{labels.wait}</main>;

  if (!session) return (
    <main lang={language === "ur" ? "ur" : "en"} dir={language === "ur" ? "rtl" : "ltr"} className="min-h-screen bg-[#f4f6f4] px-4 py-8 text-zinc-900">
      <div className="mx-auto flex min-h-[85vh] max-w-5xl flex-col items-center justify-center">
        <div className="mb-7 flex w-full items-center justify-between">
          <a href="/shop" className="flex items-center gap-3"><Image src="/shop/orderify-logo.png" alt="OrderifySolutions" width={1408} height={768} priority className="h-12 w-auto object-contain" /><span className="text-sm font-semibold tracking-wide">ORDERIFY SHOP</span></a>
          <button onClick={() => setLanguage(language === "en" ? "ur" : "en")} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm" aria-label="Change language">{labels.language}</button>
        </div>
        <div className="grid w-full overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-xl md:grid-cols-[1fr_1fr]">
          <section className="flex flex-col justify-between bg-[#0e402c] p-8 text-white md:p-12">
            <div><p className="text-xs font-bold uppercase tracking-[0.24em] text-emerald-200">OrderifySolutions</p><h1 className="mt-8 text-4xl font-semibold leading-tight">{labels.title}<br /><span className="text-emerald-300">{labels.tagline}</span></h1><p className="mt-5 max-w-sm text-sm leading-6 text-emerald-50/85">{labels.intro}</p></div>
            <p className="mt-12 text-xs text-emerald-100/80">{labels.developed} · PKR · Asia/Karachi</p>
          </section>
          <section className="p-6 md:p-10">
            <div className="mb-6 flex gap-2 rounded-xl bg-zinc-100 p-1">
              <button className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-medium ${mode === "login" ? "bg-white shadow-sm" : "text-zinc-500"}`} onClick={() => { setMode("login"); setError(""); }}>{labels.login}</button>
              <button className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-medium ${mode === "signup" ? "bg-white shadow-sm" : "text-zinc-500"}`} onClick={() => { setMode("signup"); setError(""); }}>{labels.register}</button>
            </div>
            <form className="space-y-4" onSubmit={submitAuth}>
              {mode === "signup" && <>
                <label className="block space-y-1.5 text-sm"><span>{labels.shopName}</span><Input required value={shopName} onChange={(e) => setShopName(e.target.value)} autoComplete="organization" /></label>
                <label className="block space-y-1.5 text-sm"><span>{labels.ownerName}</span><Input required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} autoComplete="name" /></label>
                <label className="block space-y-1.5 text-sm"><span>{labels.signupCode}</span><Input required value={signupCode} onChange={(e) => setSignupCode(e.target.value)} autoComplete="one-time-code" /></label>
              </>}
              <label className="block space-y-1.5 text-sm"><span>{labels.email}</span><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></label>
              <label className="block space-y-1.5 text-sm"><span>{labels.password}</span><Input type="password" required minLength={mode === "signup" ? 10 : 1} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
              {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
              <Button type="submit" disabled={busy} className="h-11 w-full bg-[#11633e] hover:bg-[#0e5435]">{busy ? labels.wait : mode === "login" ? labels.signIn : labels.createAccount}</Button>
            </form>
            <p className="mt-7 text-center text-xs text-zinc-500">{labels.restaurantSeparate}</p>
          </section>
        </div>
      </div>
    </main>
  );

  return (
    <main lang={language === "ur" ? "ur" : "en"} dir={language === "ur" ? "rtl" : "ltr"} className="min-h-screen bg-[#f4f6f4] text-zinc-900">
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-3"><Image src="/shop/orderify-logo.png" alt="OrderifySolutions" width={1408} height={768} className="h-10 w-auto object-contain" /><div><p className="font-bold tracking-wide">{session.account.name || labels.title}</p><p className="text-xs text-zinc-500">{session.user.name} · {currency} · {session.account.timezone || "Asia/Karachi"}</p></div></div>
          <div className="flex items-center gap-2"><button onClick={() => setLanguage(language === "en" ? "ur" : "en")} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm">{labels.language}</button><Button variant="outline" onClick={logout} disabled={busy}>{labels.logout}</Button></div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 md:px-8">
        {(error || notice) && <div role={error ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>{error || notice}</div>}
        <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]"><nav aria-label="Shop sections" className="h-fit rounded-2xl border border-zinc-200 bg-white p-2 shadow-sm lg:sticky lg:top-24"><p className="px-3 py-2 text-xs font-bold uppercase tracking-[0.18em] text-zinc-400">Shop workspace</p>{["POS", "Inventory", "Suppliers", "Purchases", "Customers", "Khata", "Sales", "Reports", "Staff", "Settings"].filter((tab) => tab !== "Staff" || session.user.role === "OWNER").map((tab) => <button key={tab} onClick={() => { setSection(tab); setError(""); }} className={`mb-1 flex min-h-11 w-full items-center rounded-lg px-3 text-start text-sm font-medium ${section === tab ? "bg-[#11633e] text-white" : "text-zinc-700 hover:bg-zinc-100"}`}>{labels.nav[["POS", "Inventory", "Suppliers", "Purchases", "Customers", "Khata", "Sales", "Reports", "Staff", "Settings"].indexOf(tab)]}</button>)}</nav><div className="min-w-0">
        {section !== "POS" && <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm md:p-6"><h1 className="text-2xl font-semibold">{labels.nav[["POS","Inventory","Suppliers","Purchases","Customers","Khata","Sales","Reports","Staff","Settings"].indexOf(section)]}</h1>{panelContent}</section>}
        {section === "POS" && <><div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.8fr)]">
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm md:p-6">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">{labels.title}</p><h1 className="mt-1 text-2xl font-semibold">{labels.products}</h1></div><Input className="max-w-xs" value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder={labels.search} /></div>
            <div className="max-h-[38vh] min-h-40 overflow-auto rounded-xl border border-zinc-100">
              {filteredProducts.length ? filteredProducts.map((product) => <div key={product.id} className="flex items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3 last:border-b-0"><div className="min-w-0"><p className="truncate font-medium">{product.name}</p><p className="truncate text-xs text-zinc-500">{product.sku || product.barcode || product.category || labels.noCode} · {labels.stock}: {product.stock}</p></div><div className="flex shrink-0 flex-col items-end gap-1"><p className="font-semibold">{money(product.price, currency)}</p><button disabled={busy || !product.active} onClick={() => void addCartProduct(product.id)} className="min-h-10 rounded-lg bg-emerald-700 px-3 text-xs text-white disabled:opacity-50">{labels.manualAdd}</button>{canManageShop && <button disabled={busy} onClick={() => void toggleProduct(product)} className={`text-[11px] underline disabled:opacity-50 ${product.active ? "text-emerald-800" : "text-zinc-500"}`}>{product.active ? labels.deactivate : labels.activate}</button>}</div></div>) : <p className="p-6 text-center text-sm text-zinc-500">{labels.noProducts}</p>}
            </div>
            {canManageShop && <details className="mt-5 rounded-xl border border-zinc-200 p-4"><summary className="cursor-pointer font-medium">{labels.addProduct}</summary><form onSubmit={createProduct} className="mt-4 grid gap-3 sm:grid-cols-2">
              <Input required placeholder={labels.productName} value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} />
              <Input placeholder={labels.sku} value={newProduct.sku} onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })} />
              <div className="space-y-2"><Input placeholder={labels.barcode} value={newProduct.barcode} onChange={(e) => setNewProduct({ ...newProduct, barcode: e.target.value })} /><ShopBarcodeCamera label={labels.scanBarcode} onDetected={(value) => setNewProduct((current) => ({ ...current, barcode: value }))} /></div>
              <Input placeholder={labels.category} value={newProduct.category} onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })} />
              <label className="space-y-1 text-xs text-zinc-500"><span>{labels.price} ({currency})</span><Input required min="0" step="0.01" type="number" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} /></label>
              <label className="space-y-1 text-xs text-zinc-500"><span>{labels.stock}</span><Input required min="0" step="0.001" type="number" value={newProduct.stockOnHand} onChange={(e) => setNewProduct({ ...newProduct, stockOnHand: e.target.value })} /></label>
              <Button disabled={busy} type="submit" className="sm:col-span-2 bg-[#11633e] hover:bg-[#0e5435]">{labels.saveProduct}</Button>
            </form></details>}
          </section>

          <aside className="space-y-5">
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm md:p-6">
              <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">{labels.cart}</p><h2 className="mt-1 text-xl font-semibold">{labels.desktopBill}</h2></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">{cart?.items?.length ?? 0} {labels.lines}</span></div>
              <div className="mt-4 max-h-[30vh] min-h-28 overflow-auto rounded-xl border border-zinc-100">
                {cart?.items?.length ? cart.items.map((item) => <div key={item.productId} className="flex justify-between gap-3 border-b border-zinc-100 px-3 py-3 last:border-0"><div><p className="font-medium">{item.name}</p><p className="text-xs text-zinc-500">{item.quantity} × {money(item.unitPrice, currency)}</p><div className="mt-1 flex items-center gap-2"><button aria-label="Decrease quantity" className="h-9 w-9 rounded border" onClick={() => void changeCartQty(item.productId, Math.max(0, Number(item.quantity)-1))}>−</button><span>{item.quantity}</span><button aria-label="Increase quantity" className="h-9 w-9 rounded border" onClick={() => void changeCartQty(item.productId, Number(item.quantity)+1)}>+</button></div></div><p className="font-semibold">{money(item.lineTotal, currency)}</p></div>) : <p className="p-6 text-center text-sm text-zinc-500">{labels.pairToStart}</p>}
              </div>
              <dl className="mt-4 space-y-2 text-sm"><div className="flex justify-between"><dt className="text-zinc-500">{labels.subtotal}</dt><dd>{money(cart?.subtotal ?? 0, currency)}</dd></div><div className="flex justify-between"><dt className="text-zinc-500">{labels.tax}</dt><dd>{money(cart?.taxAmount ?? 0, currency)}</dd></div><div className="flex justify-between border-t border-zinc-200 pt-3 text-lg font-bold"><dt>{labels.total}</dt><dd>{money(cart?.total ?? 0, currency)}</dd></div></dl>
              <label className="mt-4 block space-y-1.5 text-sm"><span>{labels.customer}</span><select value={customerId} onChange={e => setCustomerId(e.target.value)} className="h-11 w-full rounded-lg border px-3"><option value="">—</option>{records.customers.map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button type="button" className="mt-1 min-h-10 text-sm underline" onClick={() => { setSection("Customers"); void loadPanel("Customers").catch(e=>setError(e.message)); }}>+ {labels.add}</button></label><label className="mt-4 block space-y-1.5 text-sm"><span>{labels.recordPayment}</span><select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3"><option value="CASH">{labels.cash}</option><option value="CARD">{labels.cardManual}</option><option value="OTHER">{labels.otherManual}</option><option value="KHATA">{labels.khata}</option></select></label>
              <Button onClick={checkout} disabled={busy || !cart?.items?.length} className="mt-4 h-11 w-full bg-[#11633e] hover:bg-[#0e5435]">{labels.checkout}</Button>
              <p className="mt-3 text-center text-xs text-zinc-500">{labels.noProvider}</p>
            </section>
            <section className="rounded-2xl border border-emerald-900/10 bg-[#0e402c] p-5 text-white shadow-sm md:p-6">
              <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">{labels.remoteScanner}</p><h2 className="mt-1 text-xl font-semibold">{labels.pair}</h2><p className="mt-2 text-sm leading-5 text-emerald-50/80">{labels.scanHelp}</p></div><span className="rounded-lg bg-white/10 p-2 text-2xl" aria-hidden>⌁</span></div>
              {pairCode && qrValue ? <div className="mt-4 flex flex-col items-center rounded-xl bg-white p-4 text-zinc-900"><QRCodeSVG value={qrValue} size={192} level="M" includeMargin /><p className="mt-3 text-center text-xs text-zinc-600">{labels.pairingHelp}</p><p className="mt-1 text-[11px] text-zinc-500">{labels.expires} {pairExpires ? new Date(pairExpires).toLocaleTimeString() : labels.soon} · {labels.singleUse}</p></div> : <div className="mt-4 rounded-xl border border-white/15 bg-white/5 p-4 text-sm text-emerald-50/80">{labels.qrOnDemand}</div>}
              <Button onClick={makePairing} disabled={busy} variant="secondary" className="mt-4 w-full">{pairCode ? labels.freshQr : labels.showQr}</Button>
            </section>
          </aside>
        </div>
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm md:p-6">
          <h2 className="text-lg font-semibold">{labels.history}</h2>
          {sales.length ? <div className="mt-3 divide-y divide-zinc-100">{sales.slice(0, 10).map((sale) => <div key={sale.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{labels.sale} #{sale.id.slice(-8).toUpperCase()} · {money(sale.total, sale.currency || currency)}</p><p className="text-xs text-zinc-500">{new Date(sale.createdAt).toLocaleString(language === "ur" ? "ur-PK" : "en-PK", { timeZone: session.account.timezone || "Asia/Karachi" })} · {sale.paymentMethod}</p></div><Button type="button" variant="outline" onClick={() => setSelectedSale(sale)}>{labels.openReceipt}</Button></div>)}</div> : <p className="mt-3 text-sm text-zinc-500">{labels.noSales}</p>}
        </section>
        {canManageShop && <details className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm md:p-6"><summary className="cursor-pointer font-semibold">{labels.settings}</summary>{settingsForm}</details>}
        </>}
        </div></div>
        <footer className="flex flex-wrap justify-between gap-2 px-1 text-xs text-zinc-500"><span>OrderifySolutions · {labels.developed}</span><span>{session.account.country || "PK"} · {currency} · {session.account.timezone || "Asia/Karachi"} · {labels.footerTax}</span></footer>
      </div>
      {selectedSale && <div className="shop-print-root fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="shop-receipt-title"><section className="shop-receipt-card w-full max-w-sm rounded-2xl bg-white p-6 text-zinc-900 shadow-2xl"><div className="text-center"><p className="font-bold tracking-wide">OrderifySolutions</p><h2 id="shop-receipt-title" className="mt-1 text-xl font-semibold">{labels.receipt}</h2><p className="mt-1 text-xs text-zinc-500">{labels.sale} #{selectedSale.id.slice(-8).toUpperCase()}</p><p className="mt-1 text-xs text-zinc-500">{new Date(selectedSale.createdAt).toLocaleString(language === "ur" ? "ur-PK" : "en-PK", { timeZone: session.account.timezone || "Asia/Karachi" })}</p></div><div className="my-4 border-t border-dashed border-zinc-300" />{selectedSale.items.map((item, i) => <div key={`${selectedSale.id}-${i}`} className="flex justify-between gap-3 py-1 text-sm"><span>{item.name} × {item.quantity}<span className="block text-xs text-zinc-500">{money(item.unitPrice, selectedSale.currency || currency)} / {labels.price.toLowerCase()}</span></span><span className="font-medium">{money(item.lineTotal, selectedSale.currency || currency)}</span></div>)}<dl className="mt-3 space-y-1 border-t border-dashed border-zinc-300 pt-3 text-sm"><div className="flex justify-between"><dt>{labels.subtotal}</dt><dd>{money(selectedSale.subtotal, selectedSale.currency || currency)}</dd></div><div className="flex justify-between"><dt>{labels.tax}</dt><dd>{money(selectedSale.taxAmount, selectedSale.currency || currency)}</dd></div><div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-bold"><dt>{labels.total}</dt><dd>{money(selectedSale.total, selectedSale.currency || currency)}</dd></div></dl><p className="mt-3 text-xs text-zinc-500">{labels.payment}: {selectedSale.paymentMethod}</p><p className="mt-4 text-center text-xs text-zinc-500">{labels.developed}</p><div className="shop-no-print mt-5 flex gap-2"><Button type="button" variant="outline" className="flex-1" onClick={() => setSelectedSale(null)}>{labels.closeReceipt}</Button><Button type="button" className="flex-1 bg-[#11633e]" onClick={() => window.print()}>{labels.printReceipt}</Button></div></section></div>}
      <style jsx global>{`@media print { body * { visibility: hidden !important; } .shop-print-root { position: fixed !important; inset: 0 !important; display: block !important; overflow: visible !important; padding: 0 !important; background: #fff !important; visibility: visible !important; } .shop-receipt-card, .shop-receipt-card * { visibility: visible !important; } .shop-receipt-card { position: absolute !important; top: 0 !important; left: 0 !important; width: 80mm !important; max-width: none !important; margin: 0 !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; } .shop-no-print { display: none !important; } }`}</style>
    </main>
  );
}
