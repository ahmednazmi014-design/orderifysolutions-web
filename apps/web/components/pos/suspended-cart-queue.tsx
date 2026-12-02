"use client";

import { ArrowRightLeft, ClipboardList, RotateCcw, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SuspendedCart } from "@/lib/suspended-carts";

export function SuspendedCartQueue({
  carts,
  canSuspend,
  onSuspend,
  onResume,
  onRemove,
}: {
  carts: SuspendedCart[];
  canSuspend: boolean;
  onSuspend: (cashier: string, note: string) => void;
  onResume: (cart: SuspendedCart) => void;
  onRemove: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cashier, setCashier] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    try {
      setCashier(window.localStorage.getItem("orderify:cashier-name") ?? "");
    } catch { /* browser storage may be disabled */ }
  }, []);

  const suspend = () => {
    if (!canSuspend) return;
    try { window.localStorage.setItem("orderify:cashier-name", cashier.trim()); } catch { /* ignore */ }
    onSuspend(cashier.trim() || "Cashier", note.trim());
    setNote("");
    setOpen(false);
  };

  return (
    <div className="rounded-xl border border-border/80 bg-secondary/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <ClipboardList className="h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">Suspended carts</p>
            <p className="truncate text-xs text-muted-foreground">Pause a ticket and hand it to the next cashier.</p>
          </div>
          {carts.length > 0 && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">{carts.length}</span>}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen((v) => !v)}>
          {open ? "Close" : "Open queue"}
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 space-y-2 border-t border-border/70 pt-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input value={cashier} onChange={(e) => setCashier(e.target.value)} placeholder="Cashier name" aria-label="Cashier name" />
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Handoff note (optional)" aria-label="Handoff note" />
              </div>
              <Button type="button" className="w-full" disabled={!canSuspend} onClick={suspend}>
                <ArrowRightLeft className="mr-2 h-4 w-4" /> Suspend current cart
              </Button>
              {carts.length === 0 ? (
                <p className="py-2 text-center text-xs text-muted-foreground">No tickets waiting for handoff.</p>
              ) : (
                <div className="max-h-48 space-y-2 overflow-y-auto" aria-label="Suspended cart queue">
                  <AnimatePresence initial={false}>
                    {carts.map((cart) => (
                      <motion.div key={cart.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card p-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-foreground">{cart.label} · {cart.lines.reduce((n, line) => n + line.quantity, 0)} items</p>
                          <p className="truncate text-[11px] text-muted-foreground">{cart.cashier}{cart.note ? ` · ${cart.note}` : ""}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button type="button" size="sm" onClick={() => onResume(cart)}><RotateCcw className="mr-1 h-3.5 w-3.5" /> Resume</Button>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Delete ${cart.label}`} onClick={() => onRemove(cart.id)}><Trash2 className="h-3.5 w-3.5 text-muted-foreground" /></Button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
