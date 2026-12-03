"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/marketing/reveal";

export function InstallSection() {
  return (
    <section id="get-started" className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
      <Reveal className="mx-auto max-w-3xl rounded-3xl border border-primary/20 bg-primary/5 p-8 text-center sm:p-12">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">OrderifySolutions</p>
        <h2 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Ready to simplify your restaurant operations?
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
          Get a complete POS, ordering, kitchen, inventory, and team workspace built for your business.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button size="lg" nativeButton={false} render={<Link href="/signup" />}>
            Start your business workspace <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
          <Button size="lg" variant="outline" nativeButton={false} render={<Link href="/login" />}>
            Sign in to OrderifySolutions
          </Button>
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
          {['Restaurant-ready workflows', 'Branded customer ordering', 'Secure business workspace'].map((item) => (
            <span key={item} className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-primary" />{item}</span>
          ))}
        </div>
      </Reveal>
    </section>
  );
}
