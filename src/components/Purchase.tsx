import { createContext, useContext, useEffect, useState } from "react";
import { checkoutStatus, previewSnapshot, startCheckout } from "../lib/api";

export const PaymentsEnabled = createContext(false);

export interface Offer {
  collectionItemId: string;
  priceCents: number;
  currency: string;
  sold: boolean;
}

function price(item: Pick<Offer, "currency" | "priceCents">) {
  return item.currency.toUpperCase() + " " + (item.priceCents / 100).toFixed(2);
}

export function Purchase({ offer }: { offer: Offer }) {
  const enabled = useContext(PaymentsEnabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function buy() {
    setBusy(true);
    setError("");
    try {
      await startCheckout(offer.collectionItemId);
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : "Please try again later.");
    }
  }
  return <div className="flex flex-wrap items-center justify-center gap-2 py-2 text-sm">
    <strong>{price(offer)}</strong>
    {offer.sold ? <span>Sold</span> : (enabled || previewSnapshot) &&
      <button type="button" disabled={busy || !!previewSnapshot} onClick={buy}
        className="rounded-full px-4 py-2 bg-black text-white border border-white cursor-pointer disabled:opacity-60">
        {busy ? "Opening checkout…" : "Buy now"}
      </button>}
    {error && <p className="w-full text-center" role="alert">{error}</p>}
  </div>;
}

export function CheckoutReturn() {
  const [session, setSession] = useState(() => previewSnapshot || typeof window === "undefined"
    ? null : new URLSearchParams(window.location.search).get("checkout_session"));
  const [message, setMessage] = useState("Confirming payment…");
  useEffect(() => {
    if (!session) return;
    let active = true;
    let timer: number;
    async function check(id: string, attempts = 0) {
      try {
        const order = await checkoutStatus(id);
        if (!active) return;
        if (order.status === "paid") {
          setMessage(`Thank you! Payment confirmed for ${order.itemTitle} · ${price({ ...order, priceCents: order.amountCents })}.` +
            (order.receiptSent ? " Your receipt has been emailed." : ""));
          return;
        }
        if (order.status === "pending" && attempts < 10) {
          timer = window.setTimeout(() => check(id, attempts + 1), 2000);
          return;
        }
      } catch { /* Do not report success without a verified order. */ }
      if (active) setMessage("Payment hasn’t been confirmed yet. Check your email before trying again.");
    }
    void check(session);
    return () => { active = false; window.clearTimeout(timer); };
  }, [session]);
  if (!session) return null;
  return <section role="status" className="text-center p-6">
    <p>{message}</p>
    <button className="underline mt-2" onClick={() => {
      window.history.replaceState(null, "", window.location.pathname);
      setSession(null);
    }}>Continue shopping</button>
  </section>;
}
