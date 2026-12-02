"use client";

import { FileScan, ImagePlus, Loader2, Sparkles, WandSparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useBranch } from "@/hooks/use-branch";
import { useCategories, useCreateCategory, useCreateMenuItem } from "@/hooks/use-menu";

interface DraftItem { name: string; price: string; category: string; description: string; isVeg: boolean }

function parseMenuText(text: string): DraftItem[] {
  return text.split(/\r?\n/).map((raw) => raw.trim()).filter(Boolean).flatMap((line) => {
    const cells = line.includes("|") ? line.split("|") : line.split(",");
    const clean = cells.map((cell) => cell.trim());
    const priceIndex = clean.findIndex((cell) => /^(?:₹|\$|€|£)?\s*\d+(?:\.\d+)?$/.test(cell));
    const price = priceIndex >= 0 ? clean[priceIndex].replace(/[^\d.]/g, "") : "";
    const name = (clean[0] ?? "").replace(/^[-*•]\s*/, "");
    if (!name || !price) return [];
    return [{ name, price, category: clean[2] || "Scanned menu", description: priceIndex > 0 ? clean.slice(1, priceIndex).join(" · ") : "", isVeg: /veg|vegetarian/i.test(line) }];
  });
}

export default function MenuScannerPage() {
  const { branchId } = useBranch();
  const { data: categories } = useCategories(branchId);
  const createCategory = useCreateCategory(branchId);
  const createItem = useCreateMenuItem(branchId);
  const [source, setSource] = useState("");
  const [drafts, setDrafts] = useState<DraftItem[]>([]);
  const [fileName, setFileName] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  const categoryNames = useMemo(() => Array.from(new Set(drafts.map((item) => item.category))), [drafts]);
  const scan = () => {
    const parsed = parseMenuText(source);
    setDrafts(parsed);
    setStatus(parsed.length ? `Found ${parsed.length} menu items. Review before publishing.` : "No priced items found yet. Use one item per line: Dish name | description | 12.50");
  };
  const update = (index: number, patch: Partial<DraftItem>) => setDrafts((items) => items.map((item, i) => i === index ? { ...item, ...patch } : item));
  const importFile = async (file: File) => {
    setFileName(file.name);
    if (file.type.startsWith("text/") || /\.(csv|txt|json)$/i.test(file.name)) {
      const text = await file.text();
      setSource(text);
      setDrafts(parseMenuText(text));
      return;
    }
    setStatus("Image captured. Paste the visible menu text below to keep scanning fully local and private.");
  };
  const publish = async () => {
    if (!branchId || drafts.length === 0) return;
    setStatus("Publishing menu items…");
    const existing = new Map((categories ?? []).map((category) => [category.name.toLowerCase(), category.id]));
    const ids = new Map(existing);
    for (const name of categoryNames) {
      if (!ids.has(name.toLowerCase())) {
        const created = await createCategory.mutateAsync({ name, sortOrder: categories?.length ?? 0, isActive: true, showOnWebsite: true }) as { id: string };
        ids.set(name.toLowerCase(), created.id);
      }
    }
    for (const item of drafts) {
      await createItem.mutateAsync({ categoryId: ids.get(item.category.toLowerCase())!, name: item.name, description: item.description || undefined, price: Number(item.price), taxRatePercent: 0, isVeg: item.isVeg, isVegan: false, isJain: false, isHalal: false, isGlutenFree: false, spiceLevel: "NONE", allergens: [], isActive: true, modifierGroupIds: [] });
    }
    setStatus(`${drafts.length} items published to your menu.`);
    setDrafts([]);
    setSource("");
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/15 via-card to-card p-6 ring-1 ring-primary/15 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-primary/15 blur-3xl" />
        <div className="relative max-w-3xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"><Sparkles className="h-3.5 w-3.5" /> Private, local menu builder</div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Menu Scanner</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Turn a menu photo, pasted list, or CSV into a polished, editable menu draft. Nothing leaves this browser: review every item, then publish it to the selected branch.</p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><FileScan className="h-5 w-5 text-primary" /> 1. Scan a source</CardTitle><CardDescription>Drop a CSV/TXT file or paste one menu item per line.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/35 bg-primary/5 px-4 py-8 text-sm font-medium text-primary transition-colors hover:bg-primary/10"><ImagePlus className="h-5 w-5" />{fileName || "Choose menu file or image"}<input type="file" accept=".csv,.txt,.json,image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && void importFile(e.target.files[0])} /></label>
            <Textarea value={source} onChange={(e) => setSource(e.target.value)} placeholder={"Example:\nChicken Tikka | smoky yogurt marinade | 12.50\nMango Lassi | chilled mango drink | 5.00 | Drinks"} className="min-h-52 resize-y font-mono text-xs" />
            <div className="flex flex-wrap gap-2"><Button type="button" onClick={scan}><WandSparkles className="mr-2 h-4 w-4" /> Scan & preview</Button><Button type="button" variant="outline" onClick={() => { setSource(""); setDrafts([]); setStatus(null); }}>Clear</Button></div>
            {status && <p role="status" className="rounded-xl bg-secondary/70 px-3 py-2 text-xs text-muted-foreground">{status}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>2. Review & publish</CardTitle><CardDescription>Edit names, prices, and categories before anything is written to the database.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {drafts.length === 0 ? <div className="flex min-h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-border text-center text-sm text-muted-foreground"><WandSparkles className="mb-2 h-7 w-7 opacity-40" /><p>Your scanned menu will appear here.</p></div> : <div className="max-h-[30rem] space-y-2 overflow-y-auto pr-1"> <AnimatePresence initial={false}>{drafts.map((item, index) => <motion.div key={`${item.name}-${index}`} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="grid gap-2 rounded-xl border border-border bg-secondary/20 p-3 sm:grid-cols-[1.2fr_0.55fr_0.8fr]"><Input value={item.name} onChange={(e) => update(index, { name: e.target.value })} aria-label="Item name" /><Input value={item.price} onChange={(e) => update(index, { price: e.target.value })} inputMode="decimal" aria-label="Item price" /><Input value={item.category} onChange={(e) => update(index, { category: e.target.value })} aria-label="Item category" /><Input className="sm:col-span-3" value={item.description} onChange={(e) => update(index, { description: e.target.value })} placeholder="Description (optional)" aria-label="Item description" /></motion.div>)}</AnimatePresence></div>}
            <Button type="button" className="w-full" disabled={!drafts.length || createItem.isPending || createCategory.isPending} onClick={() => void publish()}>{(createItem.isPending || createCategory.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Publish {drafts.length || ""} items to menu</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
