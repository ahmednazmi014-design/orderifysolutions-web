"use client";

import { ArrowRight, Store } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/layout/logo";
import { api, ApiError } from "@/lib/api";

export default function ShopLoginPage() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      await api.post("/shop/auth/login", { email, password });
      router.push("/shop");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in to your Shop workspace.");
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="relative flex min-h-full flex-1 items-center justify-center overflow-hidden bg-[#f2fbf8] px-4 py-10 text-slate-900">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,#99f6e4_0,transparent_38%),radial-gradient(circle_at_bottom_left,#d1fae5_0,transparent_34%)] opacity-70" />
      <motion.div initial={reduced ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="relative w-full max-w-md">
        <div className="mb-7 text-center">
          <Link href="/" className="inline-flex items-center gap-2"><Logo size={42} /><span className="font-semibold tracking-tight">OrderifySolutions</span></Link>
          <div className="mx-auto mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/25"><Store className="h-7 w-7" /></div>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-emerald-700">Shop workspace</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Welcome back</h1>
          <p className="mt-2 text-sm text-slate-600">Sign in to manage your products, stock, scanner, and sales.</p>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-5 rounded-3xl border border-emerald-100 bg-white/90 p-6 shadow-xl shadow-emerald-900/10 backdrop-blur sm:p-8">
          <div className="flex flex-col gap-2"><Label htmlFor="shop-email">Email</Label><Input id="shop-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" /></div>
          <div className="flex flex-col gap-2"><Label htmlFor="shop-password">Password</Label><PasswordInput id="shop-password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="h-11" /></div>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
          <Button type="submit" disabled={pending} className="h-12 bg-emerald-600 text-base text-white hover:bg-emerald-700">{pending ? "Signing in…" : "Sign in to Shop"}<ArrowRight className="ml-2 h-4 w-4" /></Button>
          <p className="text-center text-sm text-slate-600">New Shop business? <Link href="/signup/shop" className="font-semibold text-emerald-700 hover:underline">Create a Shop workspace</Link></p>
          <p className="text-center text-xs text-slate-500"><Link href="/login/restaurant" className="hover:text-emerald-700 hover:underline">Restaurant sign in instead</Link></p>
        </form>
      </motion.div>
    </main>
  );
}
