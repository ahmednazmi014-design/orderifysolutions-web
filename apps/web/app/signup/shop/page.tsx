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

export default function ShopSignupPage() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [form, setForm] = useState({ shopName: "", ownerName: "", email: "", password: "", signupCode: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      await api.post("/shop/auth/register", form);
      router.push("/shop");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create your Shop workspace.");
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="relative flex min-h-full flex-1 items-center justify-center overflow-hidden bg-[#f2fbf8] px-4 py-10 text-slate-900">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,#99f6e4_0,transparent_38%),radial-gradient(circle_at_bottom_left,#d1fae5_0,transparent_34%)] opacity-70" />
      <motion.div initial={reduced ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="relative w-full max-w-lg">
        <div className="mb-7 text-center"><Link href="/" className="inline-flex items-center gap-2"><Logo size={42} /><span className="font-semibold tracking-tight">OrderifySolutions</span></Link><div className="mx-auto mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/25"><Store className="h-7 w-7" /></div><p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-emerald-700">Shop workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Start selling smarter</h1><p className="mt-2 text-sm text-slate-600">Create your independent Shop POS workspace.</p></div>
        <form onSubmit={submit} className="grid gap-5 rounded-3xl border border-emerald-100 bg-white/90 p-6 shadow-xl shadow-emerald-900/10 backdrop-blur sm:grid-cols-2 sm:p-8">
          <div className="flex flex-col gap-2 sm:col-span-2"><Label htmlFor="shop-name">Shop name</Label><Input id="shop-name" required value={form.shopName} onChange={update("shopName")} className="h-11" /></div>
          <div className="flex flex-col gap-2"><Label htmlFor="shop-owner">Owner name</Label><Input id="shop-owner" required value={form.ownerName} onChange={update("ownerName")} className="h-11" /></div>
          <div className="flex flex-col gap-2"><Label htmlFor="shop-signup-email">Email</Label><Input id="shop-signup-email" type="email" required value={form.email} onChange={update("email")} className="h-11" /></div>
          <div className="flex flex-col gap-2"><Label htmlFor="shop-signup-password">Password</Label><PasswordInput id="shop-signup-password" required minLength={10} value={form.password} onChange={update("password")} className="h-11" /></div>
          <div className="flex flex-col gap-2"><Label htmlFor="shop-code">Shop signup code</Label><Input id="shop-code" required value={form.signupCode} onChange={update("signupCode")} className="h-11" /><p className="text-xs text-slate-500">Use the Shop code supplied with your OrderifySolutions plan.</p></div>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 sm:col-span-2">{error}</p>}
          <div className="sm:col-span-2"><Button type="submit" disabled={pending} className="h-12 w-full bg-emerald-600 text-base text-white hover:bg-emerald-700">{pending ? "Creating workspace…" : "Create Shop workspace"}<ArrowRight className="ml-2 h-4 w-4" /></Button></div>
          <p className="text-center text-sm text-slate-600 sm:col-span-2">Already have a Shop? <Link href="/login/shop" className="font-semibold text-emerald-700 hover:underline">Sign in</Link></p>
        </form>
      </motion.div>
    </main>
  );
}
