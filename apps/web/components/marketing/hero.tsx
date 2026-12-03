"use client";

import { ArrowRight, Check, ChevronRight, Store, UtensilsCrossed } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PosMockup } from "@/components/marketing/pos-mockup";

const words = ["Run", "your", "business", "beautifully."];

export function Hero() {
  return (
    <section className="relative overflow-hidden px-4 pb-24 pt-20 sm:px-6 sm:pt-28">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[680px] bg-[radial-gradient(55%_42%_at_50%_0%,color-mix(in_oklch,var(--primary),transparent_80%),transparent)]" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-32 -z-10 h-72 w-72 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

      <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
          <span className="size-1.5 animate-pulse rounded-full bg-primary" /> One calm workspace for every sale
        </motion.div>
        <h1 className="flex max-w-4xl flex-wrap justify-center gap-x-3 text-5xl font-semibold tracking-tight text-foreground sm:text-7xl">
          {words.map((word, i) => <motion.span key={word} initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }} className={word === "beautifully." ? "text-primary" : undefined}>{word}</motion.span>)}
        </h1>
        <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.38 }} className="mt-6 max-w-2xl text-balance text-lg leading-8 text-muted-foreground sm:text-xl">
          OrderifySolutions gives restaurants and shops a fast POS, inventory, customer memory, and a branded online ordering experience that feels like their own website.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.5 }} className="mt-9 flex flex-col items-center gap-3 sm:flex-row">
          <Button size="lg" className="h-12 px-6" nativeButton={false} render={<Link href="/signup" />}>Create your workspace <ArrowRight className="size-4" data-icon="inline-end" /></Button>
          <Button variant="outline" size="lg" className="h-12 px-6" nativeButton={false} render={<Link href="/login" />}>Sign in to OrderifySolutions</Button>
        </motion.div>
        <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          {["Branded customer menus", "Mobile-ready ordering", "Restaurant and shop workflows"].map((item) => <span key={item} className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-success" />{item}</span>)}
        </div>
      </div>

      <motion.div initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65, delay: 0.55 }} className="mx-auto mt-16 max-w-6xl sm:mt-20"><PosMockup /></motion.div>

      <div className="mx-auto mt-10 grid max-w-4xl gap-4 sm:grid-cols-2">
        <motion.div whileHover={{ y: -4 }} transition={{ duration: 0.2 }} className="rounded-2xl border border-border bg-card/80 p-5 text-left shadow-sm backdrop-blur">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><UtensilsCrossed className="h-5 w-5" /></div>
          <h2 className="font-semibold text-foreground">For restaurants</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">Manage tables, kitchen tickets, menus, customers, and a public ordering page with your restaurant name and logo.</p><Link href="/signup" className="mt-4 inline-flex items-center text-sm font-medium text-primary">Start a restaurant workspace <ChevronRight className="ml-1 h-4 w-4" /></Link>
        </motion.div>
        <motion.div whileHover={{ y: -4 }} transition={{ duration: 0.2 }} className="rounded-2xl border border-border bg-card/80 p-5 text-left shadow-sm backdrop-blur">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600"><Store className="h-5 w-5" /></div>
          <h2 className="font-semibold text-foreground">For shops</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">Keep checkout, product catalog, stock, customer history, and repeat sales in one simple workspace.</p><Link href="/signup" className="mt-4 inline-flex items-center text-sm font-medium text-primary">Start a shop workspace <ChevronRight className="ml-1 h-4 w-4" /></Link>
        </motion.div>
      </div>
    </section>
  );
}
