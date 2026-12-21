import React from "react";
import { LogIn, ShieldCheck } from "lucide-react";
import { topLevelShops } from "./lib/shopRoute.js";

/* The landing page. Staff sign in once and are taken to their own shop, so no list of
   shops is shown to them. Customers choose a parts list from one small dropdown, which
   leads to the public list only, never a sign-in. */
export default function ShopPicker({ shops = [], onStaff, onBrowse, onOwner = null }) {
  return (
    <div className="min-h-screen bg-[#070B12] flex items-center justify-center p-4">
      <div className="w-full max-w-xs text-center bp-pop">
        <h1 className="text-white text-2xl font-extrabold uppercase tracking-wide mb-6">Spare parts</h1>
        <button onClick={onStaff}
          className="w-full rounded-xl bg-gradient-to-r from-[#2563EB] to-[#06B6D4] text-white font-bold py-3 flex items-center justify-center gap-2">
          <LogIn size={18} /> Staff sign in
        </button>
        <select aria-label="Customer: see a parts list" defaultValue=""
          onChange={(e) => { const s = shops.find((x) => x.slug === e.target.value); if (s) onBrowse(s); }}
          className="mt-3 w-full rounded-xl bg-[#101A2E] ring-1 ring-white/15 text-[#C7D6E8] px-3 py-3 text-sm">
          <option value="" disabled>Customer? See a parts list…</option>
          {topLevelShops(shops).filter((s) => s.ready !== false).map((s) => (
            <option key={s.slug} value={s.slug}>{s.name}</option>
          ))}
        </select>
        {onOwner && (
          <button onClick={onOwner} className="mt-6 text-[#6F8299] text-xs inline-flex items-center gap-1">
            <ShieldCheck size={13} /> Owner&apos;s console
          </button>
        )}
      </div>
    </div>
  );
}
