import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";

// Shown at "/" once this instance is set up. It is an entry-point chooser only:
// Restaurant authentication stays on its existing routes and Shop authentication
// stays in the separate /shop experience.
export function ClaimedLanding() {
  return (
    <main className="flex min-h-full flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
      <Logo size={48} />
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
        OrderifySolutions
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        Choose your workspace
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
        Sign in or create an account for the type of business you run. Restaurant and Shop accounts, signup codes, and data are separate.
      </p>

      <div className="mt-9 grid w-full max-w-4xl gap-5 text-left md:grid-cols-2">
        <section className="flex flex-col rounded-3xl border border-border bg-card p-7 shadow-sm sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Restaurant</p>
          <h2 className="mt-3 text-2xl font-semibold text-foreground">Restaurant management</h2>
          <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">
            Continue to the existing Restaurant workspace for your menu, staff, orders, and operations.
          </p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <Button size="lg" className="w-full" nativeButton={false} render={<Link href="/login" />}>
              Sign in to Restaurant
            </Button>
            <Button variant="outline" size="lg" className="w-full" nativeButton={false} render={<Link href="/signup" />}>
              Restaurant sign up
            </Button>
          </div>
          <p className="mt-4 text-xs leading-5 text-muted-foreground">
            Restaurant signup availability and codes follow the existing Restaurant rules.
          </p>
        </section>

        <section className="flex flex-col rounded-3xl border border-emerald-950/10 bg-[#0e402c] p-7 text-white shadow-sm sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">Shop POS</p>
          <h2 className="mt-3 text-2xl font-semibold">Retail till and scanner</h2>
          <p className="mt-3 flex-1 text-sm leading-6 text-emerald-50/85">
            Open the independent Shop till: manage a retail catalog, pair a phone scanner, and complete bills on desktop.
          </p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <Button size="lg" className="w-full bg-emerald-600 text-white hover:bg-emerald-500" nativeButton={false} render={<Link href="/shop" />}>
              Sign in to Shop
            </Button>
            <Button variant="outline" size="lg" className="w-full border-white/40 bg-white text-emerald-950 hover:bg-emerald-50" nativeButton={false} render={<Link href="/shop?mode=signup" />}>
              Register a Shop
            </Button>
          </div>
          <p className="mt-4 text-xs leading-5 text-emerald-100/80">
            Shop registration requires a Shop-only code; Restaurant codes are not accepted here.
          </p>
        </section>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <Link href="/docs" className="font-medium hover:text-foreground hover:underline">View documentation</Link>
        <span aria-hidden="true">·</span>
        <span>Developed by Ahmed</span>
      </div>
    </main>
  );
}
