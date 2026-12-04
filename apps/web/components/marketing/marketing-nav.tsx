"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";

const links = [
  { href: "#features", label: "Features" },
  { href: "#security", label: "Security" },
  { href: "#get-started", label: "Get started" },
];

export function MarketingNav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo size={30} />
          <span className="text-[15px] font-semibold tracking-tight text-foreground">
            OrderifySolutions
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <div className="flex items-center gap-1 rounded-xl border border-border/70 bg-card/70 p-1 shadow-sm">
            <span className="px-2 text-xs font-semibold text-foreground">Restaurant</span>
            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }}>
              <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/login/restaurant" />}>
                Sign in
              </Button>
            </motion.div>
            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }}>
              <Button variant="default" size="sm" nativeButton={false} render={<Link href="/signup/restaurant" />}>
                Sign up
              </Button>
            </motion.div>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-border/70 bg-card/70 p-1 shadow-sm">
            <span className="px-2 text-xs font-semibold text-foreground">Shop</span>
            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }}>
              <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/login/shop" />}>
                Sign in
              </Button>
            </motion.div>
            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }}>
              <Button variant="default" size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" nativeButton={false} render={<Link href="/signup/shop" />}>
                Sign up
              </Button>
            </motion.div>
          </div>
        </div>

        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          className="inline-flex size-9 items-center justify-center rounded-lg text-foreground md:hidden"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-border/60 px-4 pb-4 md:hidden">
          <nav className="flex flex-col gap-1 pt-2">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {l.label}
              </a>
            ))}
            <div className="mt-2 flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" nativeButton={false} render={<Link href="/login/restaurant" />}>
                  Restaurant sign in
                </Button>
                <Button variant="default" nativeButton={false} render={<Link href="/signup/restaurant" />}>
                  Restaurant sign up
                </Button>
                <Button variant="outline" nativeButton={false} render={<Link href="/login/shop" />}>
                  Shop sign in
                </Button>
                <Button variant="default" className="bg-emerald-600 text-white hover:bg-emerald-700" nativeButton={false} render={<Link href="/signup/shop" />}>
                  Shop sign up
                </Button>
              </div>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
