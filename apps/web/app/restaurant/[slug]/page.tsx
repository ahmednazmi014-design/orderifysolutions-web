"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CheckCircle2, ChevronRight, Leaf, Minus, Plus, ShoppingBag, UtensilsCrossed, X } from "lucide-react";
import { use, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/format";
import { toInclusivePrice } from "@/lib/pricing-preview";

interface StoreItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl?: string | null;
  price: string;
  taxRatePercent: string;
  isVeg: boolean;
  pausedUntil: string | null;
  modifierGroups: { modifierGroup: { id: string; name: string; modifiers: { id: string; name: string; priceAdjustment: string; isDefault: boolean }[] } }[];
}
interface StoreMenu {
  branchName: string;
  restaurantName: string;
  logoUrl: string | null;
  currency: string;
  taxMode: "INCLUSIVE" | "EXCLUSIVE";
  categories: { id: string; name: string; items: StoreItem[] }[];
  ordering: { enabled: boolean; minimum: number };
}
interface CartLine { item: StoreItem; quantity: number }

export default function RestaurantStorefront({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const reduced = useReducedMotion();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [name, setName] = useState("");
  const [placed, setPlaced] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const { data, isLoading, error } = useQuery({ queryKey: ["public-store", slug], queryFn: () => api.get<StoreMenu>(`/public/store/${slug}`), retry: 1 });
  const total = useMemo(() => cart.reduce((sum, line) => sum + toInclusivePrice(Number(line.item.price), Number(line.item.taxRatePercent), data?.taxMode ?? "INCLUSIVE") * line.quantity, 0), [cart, data?.taxMode]);
  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const order = useMutation({
    mutationFn: () => api.post<{ orderNumber: string }>(`/public/store/${slug}/order`, {
      guestName: name.trim(),
      items: cart.map((line) => ({ menuItemId: line.item.id, quantity: line.quantity, modifierIds: [] })),
      idempotencyKey: crypto.randomUUID(),
    }),
    onSuccess: (result) => { setPlaced(result.orderNumber); setCart([]); setCartOpen(false); },
  });
  const add = (item: StoreItem) => setCart((current) => {
    const found = current.find((line) => line.item.id === item.id);
    return found ? current.map((line) => line.item.id === item.id ? { ...line, quantity: line.quantity + 1 } : line) : [...current, { item, quantity: 1 }];
  });
  const change = (id: string, delta: number) => setCart((current) => current.map((line) => line.item.id === id ? { ...line, quantity: line.quantity + delta } : line).filter((line) => line.quantity > 0));
  const orderError = order.error instanceof ApiError ? order.error.message : order.error ? "We could not place your order. Please try again." : null;
  const submitOrder = () => {
    if (!name.trim() || total < (data?.ordering.minimum ?? 0) || order.isPending) return;
    order.mutate();
  };

  if (isLoading) return <div className="flex min-h-screen items-center justify-center bg-[#fffaf5] text-sm text-muted-foreground"><div className="flex items-center gap-3"><span className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary [animation-delay:-.2s]" /><span className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary [animation-delay:-.1s]" /><span className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary" />Loading menu…</div></div>;
  if (error || !data) return <div className="flex min-h-screen items-center justify-center bg-[#fffaf5] px-6 text-center"><div><UtensilsCrossed className="mx-auto mb-3 h-9 w-9 text-primary" /><h1 className="text-xl font-semibold text-foreground">This restaurant page is unavailable</h1><p className="mt-2 text-sm text-muted-foreground">Please check the link or ask the restaurant for a new one.</p></div></div>;
  if (placed) return <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#fffaf5] px-6 text-center"><div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100"><CheckCircle2 className="h-10 w-10 text-emerald-600" /></div><div><p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">Order confirmed</p><h1 className="mt-2 text-3xl font-semibold text-foreground">You’re all set!</h1><p className="mt-2 text-sm text-muted-foreground">{data.restaurantName} has received your takeaway order.</p></div><p className="rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-foreground shadow-sm ring-1 ring-border">Order #{placed}</p><Button variant="outline" onClick={() => setPlaced(null)}>Order more</Button></motion.div>;

  return <main className="min-h-screen bg-[#fffaf5] pb-32 text-foreground">
    <header className="relative overflow-hidden border-b border-orange-100 bg-gradient-to-br from-[#fff7ed] via-white to-[#ffedd5] px-5 pb-9 pt-8 text-center sm:pt-12">
      <div aria-hidden className="pointer-events-none absolute -left-20 top-4 h-48 w-48 rounded-full bg-orange-200/35 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-16 bottom-0 h-56 w-56 rounded-full bg-amber-200/40 blur-3xl" />
      <motion.div initial={reduced ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="relative mx-auto max-w-2xl">
        {data.logoUrl ? <img src={data.logoUrl} alt="" className="mx-auto h-20 w-20 rounded-[1.6rem] object-cover shadow-xl ring-4 ring-white" /> : <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[1.6rem] bg-orange-500 text-white shadow-xl shadow-orange-500/25"><UtensilsCrossed className="h-9 w-9" /></div>}
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.24em] text-orange-600">{data.restaurantName}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{data.branchName}</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">Freshly prepared favourites, ready when you are.</p>
      </motion.div>
    </header>

    <div className="sticky top-0 z-20 border-b border-orange-100/80 bg-[#fffaf5]/90 px-5 py-3 backdrop-blur-xl">
      <div className="mx-auto flex max-w-2xl gap-2 overflow-x-auto pb-0.5 scrollbar-none">{data.categories.map((category) => <a key={category.id} href={`#category-${category.id}`} className="shrink-0 rounded-full bg-white px-4 py-2 text-xs font-semibold text-muted-foreground shadow-sm ring-1 ring-border transition-colors hover:bg-orange-50 hover:text-orange-700">{category.name}</a>)}</div>
    </div>

    <div className="mx-auto max-w-2xl px-5 py-8"><div className="space-y-10">{data.categories.map((category, categoryIndex) => <motion.section key={category.id} id={`category-${category.id}`} initial={reduced ? false : { opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.12 }} transition={{ duration: 0.4, delay: categoryIndex * 0.03 }}>
      <div className="mb-4 flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">Menu</p><h2 className="mt-1 text-2xl font-bold tracking-tight">{category.name}</h2></div><span className="text-xs text-muted-foreground">{category.items.length} items</span></div>
      <div className="space-y-3">{category.items.map((item, itemIndex) => { const quantity = cart.find((line) => line.item.id === item.id)?.quantity ?? 0; const price = toInclusivePrice(Number(item.price), Number(item.taxRatePercent), data.taxMode); return <motion.div key={item.id} initial={reduced ? false : { opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.1 }} transition={{ duration: 0.28, delay: itemIndex * 0.035 }} className="group flex min-h-28 items-center gap-4 rounded-3xl border border-orange-100/80 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-orange-900/5">
        {item.imageUrl ? <img src={item.imageUrl} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" /> : <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-100 to-amber-50 text-orange-500"><UtensilsCrossed className="h-6 w-6" /></div>}
        <div className="min-w-0 flex-1"><div className="flex items-start gap-2"><Leaf className={`mt-1 h-3.5 w-3.5 shrink-0 ${item.isVeg ? "text-emerald-600" : "text-red-500"}`} /><div><p className="font-semibold text-foreground">{item.name}</p>{item.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{item.description}</p>}<p className="mt-2 text-sm font-bold tabular-nums text-orange-700">{formatCurrency(price, data.currency)}</p></div></div></div>
        {quantity ? <div className="flex shrink-0 items-center gap-1 rounded-xl bg-orange-50 p-1"><motion.div whileTap={{ scale: 0.85 }}><Button variant="ghost" size="icon" className="h-8 w-8 text-orange-700 hover:bg-white" onClick={() => change(item.id, -1)} aria-label={`Remove one ${item.name}`}><Minus className="h-3 w-3" /></Button></motion.div><span className="w-5 text-center text-sm font-bold text-orange-800">{quantity}</span><motion.div whileTap={{ scale: 0.85 }}><Button variant="ghost" size="icon" className="h-8 w-8 text-orange-700 hover:bg-white" onClick={() => add(item)} aria-label={`Add one ${item.name}`}><Plus className="h-3 w-3" /></Button></motion.div></div> : <motion.div whileTap={{ scale: 0.94 }}><Button size="sm" className="shrink-0 rounded-xl bg-orange-500 text-white shadow-sm shadow-orange-500/20 hover:bg-orange-600" onClick={() => add(item)} disabled={!!item.pausedUntil}>{item.pausedUntil ? "Sold out" : "Add"}<ChevronRight className="ml-1 h-3.5 w-3.5" /></Button></motion.div>}
      </motion.div>; })}</div>
    </motion.section>)}</div></div>

    <AnimatePresence>{cart.length > 0 && <motion.div initial={reduced ? false : { y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }} className="fixed inset-x-0 bottom-0 z-30 border-t border-orange-200 bg-white/95 p-4 shadow-2xl backdrop-blur-xl"><div className="mx-auto flex max-w-2xl items-center gap-3"><div className="flex min-w-0 flex-1 items-center gap-3"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/25"><ShoppingBag className="h-5 w-5" /></div><div className="min-w-0"><p className="truncate text-sm font-bold">{itemCount} {itemCount === 1 ? "item" : "items"} · {formatCurrency(total, data.currency)}</p><p className="text-xs text-muted-foreground">Takeaway order</p></div></div><Button onClick={() => setCartOpen(true)} className="rounded-xl bg-orange-500 px-5 text-white hover:bg-orange-600">View order</Button></div></motion.div>}</AnimatePresence>

    <AnimatePresence>{cartOpen && <motion.div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/40 p-0 sm:items-center sm:p-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCartOpen(false)}><motion.div role="dialog" aria-modal="true" aria-label="Your order" initial={reduced ? false : { y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} onClick={(event) => event.stopPropagation()} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">Takeaway</p><h2 className="mt-1 text-2xl font-bold">Your order</h2></div><Button variant="ghost" size="icon" onClick={() => setCartOpen(false)} aria-label="Close order"><X className="h-5 w-5" /></Button></div><div className="mt-5 divide-y divide-border rounded-2xl border border-border px-4">{cart.map((line) => <div key={line.item.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{line.item.name}</p><p className="text-xs text-muted-foreground">{line.quantity} × {formatCurrency(toInclusivePrice(Number(line.item.price), Number(line.item.taxRatePercent), data.taxMode), data.currency)}</p></div><div className="flex items-center gap-1"><Button variant="outline" size="icon" className="h-8 w-8" onClick={() => change(line.item.id, -1)}><Minus className="h-3 w-3" /></Button><span className="w-5 text-center text-sm font-semibold">{line.quantity}</span><Button variant="outline" size="icon" className="h-8 w-8" onClick={() => add(line.item)}><Plus className="h-3 w-3" /></Button></div></div>)}</div><div className="mt-5 flex items-center justify-between text-lg font-bold"><span>Total</span><span className="text-orange-700">{formatCurrency(total, data.currency)}</span></div><div className="mt-5 space-y-3"><Input value={name} onChange={(event) => { setName(event.target.value); if (order.error) order.reset(); }} placeholder="Your name" aria-label="Your name" autoComplete="name" className="h-12 rounded-xl" />{total < data.ordering.minimum && <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-800">Add {formatCurrency(data.ordering.minimum - total, data.currency)} more to reach the minimum order.</p>}{orderError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"><p>{orderError}</p><button type="button" className="mt-1 font-semibold underline" onClick={() => order.reset()}>Try again</button></div>}<Button className="h-12 w-full rounded-xl bg-orange-500 text-base text-white hover:bg-orange-600" disabled={!name.trim() || order.isPending || total < data.ordering.minimum} onClick={submitOrder}>{order.isPending ? "Sending your order…" : "Place takeaway order"}</Button><p className="text-center text-xs text-muted-foreground">The restaurant will confirm your order shortly.</p></div></motion.div></motion.div>}</AnimatePresence>
  </main>;
}
