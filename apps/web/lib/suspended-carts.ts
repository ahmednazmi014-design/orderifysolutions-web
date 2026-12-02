import type { CartLine } from "@/components/pos/cart-line";

export interface SuspendedCart {
  id: string;
  label: string;
  cashier: string;
  note: string;
  orderType: "DINE_IN" | "TAKEAWAY" | "DELIVERY";
  tableId: string;
  delivery: { address: string; pincode: string; phone: string };
  scheduledFor: string;
  lines: CartLine[];
  createdAt: string;
  updatedAt: string;
}

const KEY = "orderify:suspended-carts:v1";

export function readSuspendedCarts(): SuspendedCart[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeSuspendedCarts(carts: SuspendedCart[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(carts.slice(0, 30)));
  } catch {
    // Local storage can be unavailable in locked-down browser profiles.
  }
}

export function createSuspendedCart(input: Omit<SuspendedCart, "id" | "createdAt" | "updatedAt">): SuspendedCart {
  const now = new Date().toISOString();
  return { ...input, id: crypto.randomUUID(), createdAt: now, updatedAt: now };
}
