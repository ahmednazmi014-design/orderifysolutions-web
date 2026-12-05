"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Search, ScanLine, X } from "lucide-react";
import Image from "next/image";
import { nativePlatform, plugin } from "@/lib/native";
import type { IScannerControls } from "@zxing/browser";

type Session = { tillId: string; tillName: string; expiresAt: string };
type Product = { id: string; name: string; sku?: string | null; barcode?: string | null; price?: number | string; stockOnHand?: number | string };
type Detector = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> };
type DetectorCtor = new (options?: { formats?: string[] }) => Detector;
type ScannerWindow = Window & { BarcodeDetector?: DetectorCtor };
type BarcodePlugin = {
  checkPermissions: () => Promise<{ camera: string }>;
  requestPermissions: () => Promise<{ camera: string }>;
  startScan: (options: { formats: string[]; lensFacing: "BACK" }) => Promise<void>;
  stopScan: () => Promise<void>;
  addListener: (event: "barcodesScanned", callback: (event: { barcodes: Array<{ rawValue?: string; displayValue?: string }> }) => void) => Promise<{ remove: () => Promise<void> }>;
  openSettings: () => Promise<void>;
};
const API = "/api/v1/shop";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, credentials: "include", headers: { "Content-Type": "application/json", ...init?.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data?.message === "string" ? data.message : `Request failed (${response.status})`);
  return data as T;
}
const eventId = () => crypto.randomUUID();
let scanAudioContext: AudioContext | null = null;

function playScanBeep() {
  if (typeof window === "undefined") return;
  const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return;
  scanAudioContext ??= new AudioContextClass();
  const context = scanAudioContext;
  if (context.state === "suspended") void context.resume();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "square";
  oscillator.frequency.value = 880;
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.16, context.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.12);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.13);
}

export function ShopScanner() {
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [code, setCode] = useState("");
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [rtl, setRtl] = useState(false);
  const [camera, setCamera] = useState(false);
  const [settingsAvailable, setSettingsAvailable] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeListenerRef = useRef<{ remove: () => Promise<void> } | null>(null);
  const nativePluginRef = useRef<BarcodePlugin | null>(null);
  const browserControlsRef = useRef<IScannerControls | null>(null);
  const scanActiveRef = useRef(false);
  const loopTimerRef = useRef<number | null>(null);
  const scanLock = useRef(false);
  const lastSeen = useRef<string | null>(null);
  const t = (en: string, ur: string) => rtl ? ur : en;

  const recover = useCallback(async () => {
    try { setSession(await request<Session>(`${API}/scanner/me`)); }
    catch { setSession(null); }
  }, []);

  useEffect(() => {
    let active = true;
    const fragment = window.location.hash.slice(1);
    if (fragment) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
      request<Session>(`${API}/pairings/claim`, { method: "POST", body: JSON.stringify({ code: decodeURIComponent(fragment) }) })
        .then((s) => { if (active) { setSession(s); setError(""); setNotice("Phone paired. Scan products to add them to the desktop bill."); } })
        .catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : "Pairing failed"); })
        .finally(() => { if (active) setBusy(false); });
    } else { void Promise.resolve().then(() => { if (active) return recover(); }); }
    return () => { active = false; };
  }, [recover]);

  const submitCode = async (value: string) => {
    const normalized = value.trim();
    if (!normalized || scanLock.current) return;
    scanLock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      await request(`${API}/scan/events`, { method: "POST", body: JSON.stringify({ eventId: eventId(), code: normalized }) });
      setNotice(t("Added to desktop bill", "ڈیسک ٹاپ بل میں شامل ہوگیا")); setCode("");
    } catch (e) { setError(e instanceof Error ? e.message : t("Could not add this scan", "اس اسکین کو شامل نہیں کیا جا سکا")); }
    finally { setBusy(false); scanLock.current = false; }
  };

  const submitProduct = async (product: Product) => {
    if (scanLock.current) return;
    scanLock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      await request(`${API}/scan/events`, { method: "POST", body: JSON.stringify({ eventId: eventId(), productId: product.id }) });
      setNotice(`${product.name} — ${t("added to desktop bill", "ڈیسک ٹاپ بل میں شامل ہوگیا")}`); setQuery(""); setProducts([]);
    } catch (e) { setError(e instanceof Error ? e.message : t("Could not add product", "پروڈکٹ شامل نہیں ہو سکا")); }
    finally { setBusy(false); scanLock.current = false; }
  };

  const lookup = async () => {
    const term = query.trim(); if (!term) return;
    setBusy(true); setError("");
    try {
      const result = await request<Product[] | { products: Product[] }>(`${API}/scanner/products?q=${encodeURIComponent(term)}`);
      setProducts(Array.isArray(result) ? result : result.products);
      if ((Array.isArray(result) ? result : result.products).length === 0) setNotice(t("No matching products", "کوئی مماثل پروڈکٹ نہیں ملی"));
    } catch (e) { setError(e instanceof Error ? e.message : t("Product search failed", "پروڈکٹ تلاش ناکام")); }
    finally { setBusy(false); }
  };

  const stopCamera = useCallback(() => {
    scanActiveRef.current = false;
    if (loopTimerRef.current !== null) window.clearTimeout(loopTimerRef.current);
    loopTimerRef.current = null;
    document.body.classList.remove("shop-native-scan-active");
    document.documentElement.classList.remove("shop-native-scan-active");
    streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    const listener = nativeListenerRef.current; nativeListenerRef.current = null;
    const native = nativePluginRef.current; nativePluginRef.current = null;
    if (listener) void listener.remove().catch(() => undefined);
    if (native) void native.stopScan().catch(() => undefined);
    browserControlsRef.current?.stop(); browserControlsRef.current = null;
    setCamera(false);
  }, []);
  useEffect(() => () => {
    scanActiveRef.current = false;
    if (loopTimerRef.current !== null) window.clearTimeout(loopTimerRef.current);
    document.body.classList.remove("shop-native-scan-active");
    document.documentElement.classList.remove("shop-native-scan-active");
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    const listener = nativeListenerRef.current;
    if (listener) void listener.remove().catch(() => undefined);
    if (nativePluginRef.current) void nativePluginRef.current.stopScan().catch(() => undefined);
    browserControlsRef.current?.stop();
    nativeListenerRef.current = null; nativePluginRef.current = null;
    browserControlsRef.current = null;
  }, []);

  const startCamera = async () => {
    setError(""); setNotice(""); setSettingsAvailable(false);
    if (nativePlatform() === "ANDROID") {
      const scanner = plugin<BarcodePlugin>("BarcodeScanner");
      if (!scanner) { setError(t("Native scanner is unavailable. Enter the barcode manually instead.", "اسکینر دستیاب نہیں۔ بارکوڈ دستی درج کریں۔")); return; }
      nativePluginRef.current = scanner;
      try {
        let permission = await scanner.checkPermissions();
        if (permission.camera !== "granted" && permission.camera !== "limited") permission = await scanner.requestPermissions();
        if (permission.camera !== "granted" && permission.camera !== "limited") {
          nativePluginRef.current = null;
          setSettingsAvailable(true);
          setError(t("Camera permission was denied. Retry or open app settings to allow camera access; manual entry is still available.", "کیمرے کی اجازت نہیں ملی۔ دوبارہ کوشش کریں یا ترتیبات میں اجازت دیں؛ دستی اندراج دستیاب ہے۔")); return;
        }
        scanActiveRef.current = true;
        nativeListenerRef.current = await scanner.addListener("barcodesScanned", (event) => {
          if (!scanActiveRef.current || scanLock.current) return;
          const value = event.barcodes.map((barcode) => (barcode.rawValue || barcode.displayValue)?.trim()).find(Boolean);
          if (!value) { lastSeen.current = null; return; }
          if (value !== lastSeen.current) {
            lastSeen.current = value;
            playScanBeep();
            void submitCode(value);
          }
        });
        document.documentElement.classList.add("shop-native-scan-active");
        document.body.classList.add("shop-native-scan-active");
        await scanner.startScan({ formats: ["EAN_13", "EAN_8", "UPC_A", "UPC_E", "CODE_128", "CODE_39", "QR_CODE", "ITF", "CODABAR", "DATA_MATRIX"], lensFacing: "BACK" });
        setCamera(true);
      } catch (e) {
        stopCamera();
        const denied = e instanceof Error && /permission|denied/i.test(e.message);
        setSettingsAvailable(denied);
        setError(denied ? t("Camera permission was denied. Allow it in app settings or enter the barcode manually.", "کیمرے کی اجازت نہیں ملی۔ ترتیبات میں اجازت دیں یا بارکوڈ دستی درج کریں۔") : t("Native camera could not start. Enter the barcode manually.", "کیمرہ شروع نہیں ہو سکا۔ بارکوڈ دستی درج کریں۔"));
      }
      return;
    }
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError(t("Camera requires HTTPS (or localhost) and browser camera support. Enter a barcode below instead.", "کیمرہ کے لیے HTTPS (یا localhost) اور براؤزر سپورٹ ضروری ہے۔ نیچے بارکوڈ درج کریں۔")); return;
    }
    try {
      scanActiveRef.current = true; setCamera(true);
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      const video = videoRef.current;
      if (!video) throw new Error("Camera preview could not be opened");
      const DetectorClass = (window as ScannerWindow).BarcodeDetector;
      if (!DetectorClass) {
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
        const reader = new BrowserMultiFormatReader(new Map<any, any>([
          [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.QR_CODE, BarcodeFormat.DATA_MATRIX, BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.ITF, BarcodeFormat.CODABAR]],
          [DecodeHintType.TRY_HARDER, true],
        ]));
        browserControlsRef.current = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } }, audio: false },
          video,
          (result) => {
            const value = result?.getText()?.trim();
            if (value && value !== lastSeen.current && !scanLock.current) {
              lastSeen.current = value;
              playScanBeep();
              void submitCode(value);
            }
          },
        );
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      const detector = new DetectorClass({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code", "itf", "codabar", "data_matrix"] });
      video.srcObject = stream;
      await video.play();
      const loop = async () => {
        if (!scanActiveRef.current || !streamRef.current) return;
        try {
          const found = await detector.detect(video);
          const current = found.map((item) => item.rawValue?.trim()).find(Boolean) ?? null;
          if (!current) lastSeen.current = null;
          else if (current !== lastSeen.current && !scanLock.current) { lastSeen.current = current; playScanBeep(); void submitCode(current); }
        } catch { /* Unsupported frame: the manual code field remains available. */ }
        if (scanActiveRef.current && streamRef.current) loopTimerRef.current = window.setTimeout(loop, 250);
      };
      loopTimerRef.current = window.setTimeout(loop, 250);
    } catch (e) {
      stopCamera();
      const reason = e instanceof DOMException && e.name === "NotAllowedError" ? t("Camera permission was denied. Allow camera access or enter the barcode manually.", "کیمرے کی اجازت نہیں ملی۔ اجازت دیں یا بارکوڈ دستی درج کریں۔") : t("Camera could not start. Enter the barcode manually.", "کیمرہ شروع نہیں ہو سکا۔ بارکوڈ دستی درج کریں۔");
      setError(reason);
    }
  };

  return <main dir={rtl ? "rtl" : "ltr"} className="min-h-[100svh] bg-slate-50 px-4 py-5 text-slate-900">
    <div className="mx-auto w-full max-w-md">
      <header className="mb-5 flex items-center justify-between">
        <Image src="/shop/orderify-logo.png" alt="Orderify" width={1408} height={768} className="h-10 w-auto max-w-[175px] object-contain" />
        <button type="button" onClick={() => setRtl((v) => !v)} className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold" aria-label="Toggle English and Urdu">{rtl ? "English" : "اردو"}</button>
      </header>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h1 className="text-xl font-bold">{t("Shop scanner", "دکان اسکینر")}</h1>
        <p className="mt-1 text-sm text-slate-600">{t("Scan an item to add it to the desktop bill.", "آئٹم اسکین کریں تاکہ ڈیسک ٹاپ بل میں شامل ہو۔")}</p>
        {session ? <div className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900"><strong>{t("Paired with", "منسلک")}: {session.tillName}</strong><span className="block text-xs">{t("This phone adds items only; the bill stays on the desktop.", "یہ فون صرف آئٹمز شامل کرتا ہے؛ بل ڈیسک ٹاپ پر رہے گا۔")}</span></div> : <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{busy ? t("Connecting…", "رابطہ ہو رہا ہے…") : t("Open this page from the Shop pairing QR on the desktop.", "ڈیسک ٹاپ پر Shop pairing QR سے یہ صفحہ کھولیں۔")}</p>}
        <div className="mt-4 flex gap-2">
          {!camera ? <button disabled={!session || busy} onClick={() => void startCamera()} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-700 px-3 font-semibold text-white disabled:opacity-50"><Camera className="h-5 w-5" />{t("Start camera", "کیمرہ شروع کریں")}</button> : <button onClick={stopCamera} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-slate-800 px-3 font-semibold text-white"><CameraOff className="h-5 w-5" />{t("Stop camera", "کیمرہ بند کریں")}</button>}
        </div>
        {settingsAvailable && <button type="button" onClick={() => { const scanner = plugin<BarcodePlugin>("BarcodeScanner"); if (scanner) void scanner.openSettings().catch(() => setError(t("Could not open app settings. Enter the barcode manually.", "ترتیبات نہیں کھل سکیں۔ بارکوڈ دستی درج کریں۔"))); }} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold">{t("Open app settings", "ایپ کی ترتیبات کھولیں")}</button>}
        {camera && nativePlatform() !== "ANDROID" && <div className="relative mt-3 overflow-hidden rounded-xl bg-black"><video ref={videoRef} muted playsInline className="aspect-[4/3] w-full object-cover"/><div className="pointer-events-none absolute inset-[18%] rounded-2xl border-2 border-white/80" aria-hidden="true"><ScanLine className="absolute -right-2 -top-2 h-5 w-5 text-white"/></div></div>}
        <form className="mt-4" onSubmit={(e) => { e.preventDefault(); void submitCode(code); }}>
          <label htmlFor="barcode" className="mb-1 block text-sm font-semibold">{t("Barcode or product code", "بارکوڈ یا پروڈکٹ کوڈ")}</label>
          <div className="flex gap-2"><input id="barcode" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-indigo-300 px-3 text-base shadow-sm focus:border-indigo-600 focus:outline-none" placeholder={t("Enter or scan code", "کوڈ درج یا اسکین کریں")} /><button disabled={!session || busy || !code.trim()} className="min-h-12 rounded-xl bg-indigo-700 px-4 font-semibold text-white disabled:opacity-50">{t("Add", "شامل کریں")}</button></div>
        </form>
        <div className="my-5 border-t border-slate-200" />
        <form onSubmit={(e) => { e.preventDefault(); void lookup(); }}>
          <label htmlFor="product-search" className="mb-1 block text-sm font-semibold">{t("Unbarcoded product", "بغیر بارکوڈ پروڈکٹ")}</label>
          <div className="flex gap-2"><input id="product-search" value={query} onChange={(e) => setQuery(e.target.value)} className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-base" placeholder={t("Search product name or SKU", "نام یا SKU سے تلاش کریں")} /><button disabled={!session || busy || !query.trim()} aria-label={t("Search products", "پروڈکٹ تلاش کریں")} className="flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 px-3 font-semibold disabled:opacity-50"><Search className="h-4 w-4" />{t("Find", "تلاش")}</button></div>
        </form>
        {products.length > 0 && <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200" aria-label={t("Matching products", "مماثل پروڈکٹس")}>{products.map((p) => <li key={p.id}><button disabled={busy} onClick={() => void submitProduct(p)} className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2 text-start hover:bg-slate-50 disabled:opacity-50"><span><span className="block font-semibold">{p.name}</span><span className="block text-xs text-slate-600">{[p.sku, p.barcode].filter(Boolean).join(" · ") || t("No barcode", "بارکوڈ نہیں")}</span></span><span className="shrink-0 text-sm font-medium">{p.stockOnHand != null ? `${t("Stock", "اسٹاک")}: ${p.stockOnHand}` : ""}<span className="block text-xs text-indigo-700">{t("Add", "شامل کریں")}</span></span></button></li>)}</ul>}
        {notice && <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
        {error && <div role="alert" className="mt-3 flex items-start justify-between gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-900"><span>{error}</span><button aria-label={t("Dismiss", "بند کریں")} onClick={() => setError("")} className="shrink-0"><X className="h-4 w-4" /></button></div>}
        <p className="mt-5 text-center text-xs text-slate-500">OrderifySolutions · Developed by Ahmed</p>
      </section>
    </div>
      {camera && nativePlatform() === "ANDROID" && <button type="button" onClick={stopCamera} className="shop-native-stop fixed right-4 top-4 z-[10000] flex min-h-12 items-center gap-2 rounded-full bg-slate-900/90 px-4 font-semibold text-white shadow-lg"><CameraOff className="h-5 w-5" />{t("Stop camera", "کیمرہ بند کریں")}</button>}
      <style jsx global>{`
        html.shop-native-scan-active,
        html.shop-native-scan-active body { background: transparent !important; }
        body.shop-native-scan-active { visibility: hidden !important; background: transparent !important; }
        body.shop-native-scan-active .shop-native-stop { visibility: visible !important; }
      `}</style>
  </main>;
}

export function ShopBarcodeCamera({ onDetected, label = "Open camera" }: { onDetected: (value: string) => void; label?: string }) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const lastValueRef = useRef<string | null>(null);

  const stop = useCallback(() => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setActive(false);
  }, []);

  useEffect(() => () => { controlsRef.current?.stop(); }, []);

  const start = async () => {
    setError("");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError("Camera requires HTTPS and browser camera support.");
      return;
    }
    try {
      setActive(true);
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      const video = videoRef.current;
      if (!video) throw new Error("Camera preview could not be opened");
      const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
      const reader = new BrowserMultiFormatReader(new Map<any, any>([
        [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.QR_CODE, BarcodeFormat.DATA_MATRIX, BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.ITF, BarcodeFormat.CODABAR]],
        [DecodeHintType.TRY_HARDER, true],
      ]));
      controlsRef.current = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } }, audio: false },
        video,
        (result) => {
          const value = result?.getText()?.trim();
          if (!value || value === lastValueRef.current) return;
          lastValueRef.current = value;
          playScanBeep();
          onDetected(value);
        },
      );
    } catch (cause) {
      stop();
      setError(cause instanceof DOMException && cause.name === "NotAllowedError" ? "Camera permission was denied." : "Camera could not start.");
    }
  };

  return <div className="space-y-2">
    {!active ? <button type="button" onClick={() => void start()} className="min-h-10 rounded-lg border border-emerald-700 px-3 text-sm font-semibold text-emerald-800">{label}</button> : <button type="button" onClick={stop} className="min-h-10 rounded-lg bg-zinc-800 px-3 text-sm font-semibold text-white">Stop camera</button>}
    {active && <video ref={videoRef} muted playsInline autoPlay className="aspect-[4/3] w-full rounded-xl bg-black object-cover" aria-label="Barcode camera preview" />}
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
  </div>;
}
