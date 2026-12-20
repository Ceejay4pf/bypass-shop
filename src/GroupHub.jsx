/* The main shop's own front page: three separate shelves, one tap each.
   Deliberately not the plain customer-or-staff door the other shops open on. */
import React from "react";
import { Store, Warehouse, Building2, ArrowRight, ArrowLeft, BarChart3 } from "lucide-react";

export default function GroupHub({ shop, stores = [], onOpen, onCompare, onBack }) {
  return (
    <div className="min-h-screen bg-[#070B12] flex items-center justify-center p-4">
      <div className="w-full max-w-md bp-pop">
        <div className="rounded-3xl p-6 mb-4 text-center ring-1 ring-white/15"
          style={{ background: "linear-gradient(160deg, rgba(9,20,64,0.95), rgba(37,99,235,0.8) 60%, rgba(6,182,212,0.55))" }}>
          <div className="text-[#BFDBFE] text-[11px] font-bold tracking-[0.25em] uppercase">Main shop</div>
          <h1 className="text-white text-2xl font-extrabold uppercase tracking-wide mt-1.5">{shop?.name || "Jaspare Auto"}</h1>
          <p className="text-[#E6F6FF] text-xs mt-1.5">
            Choose a shelf. Each one has its own stock, sales and books.
          </p>
        </div>

        <button onClick={() => onOpen(shop)} className="w-full text-left rounded-2xl p-4 mb-3 bg-gradient-to-r from-[#2563EB] to-[#06B6D4] text-white shadow-xl flex items-center gap-3.5 active:scale-[0.99] transition-transform">
          <span className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center shrink-0"><Store size={22} /></span>
          <span className="flex-1">
            <span className="block font-extrabold uppercase tracking-wide">Main shop</span>
            <span className="block text-[12px] text-[#E6F6FF]">The main shop's own stock</span>
          </span>
          <ArrowRight size={20} />
        </button>

        {stores.map((s) => (
          <button key={s.slug} onClick={() => onOpen(s)} disabled={s.ready === false}
            className="w-full text-left rounded-2xl p-4 mb-3 bg-[#0C1424] ring-1 ring-white/15 text-white flex items-center gap-3.5 disabled:opacity-60 active:scale-[0.99] transition-transform">
            <span className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              {s.storeNo === 2 ? <Warehouse size={22} /> : <Building2 size={22} />}
            </span>
            <span className="flex-1">
              <span className="block font-extrabold uppercase tracking-wide">{s.name}</span>
              <span className="block text-[12px] text-[#9FB3CC]">
                {s.ready === false ? "Not on the system yet — run migration 16" : "Its own stock, separate from the main shelf"}
              </span>
            </span>
            <ArrowRight size={20} />
          </button>
        ))}

        <button onClick={onCompare} className="w-full rounded-2xl p-3.5 mb-3 bg-[#101A2E] ring-1 ring-white/15 text-[#67E8F9] font-bold text-sm flex items-center justify-center gap-2">
          <BarChart3 size={16} /> Compare stores &amp; people (admins — sign in to the main shop)
        </button>

        {onBack && (
          <button onClick={onBack} className="w-full text-center text-[#9FB3CC] text-xs font-semibold py-2 flex items-center justify-center gap-1.5">
            <ArrowLeft size={13} /> Choose a different shop
          </button>
        )}
      </div>
    </div>
  );
}
