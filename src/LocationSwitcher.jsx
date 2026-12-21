/* Inside Jaspare Auto: the main shop and its stores, one tap apart.
   Shown only to people who belong to the stores as well as the main shop (admins
   and managers of the main shop), and only when there is more than one place to go.
   Switching keeps the sign-in; the shop on screen changes and every list, sale,
   stock count and transfer below it is that place's. */
import React from "react";
import { Store, Building2, Warehouse } from "lucide-react";

const iconFor = (s, isMain) => (isMain ? Store : s.storeNo === 2 ? Warehouse : Building2);

export default function LocationSwitcher({ main, stores = [], current = "", onOpen }) {
  const places = [{ ...main, isMain: true }, ...stores.map((s) => ({ ...s, isMain: false }))];
  return (
    <div className="mb-3 rounded-md border border-[#DEE3E9] bg-white p-2">
      <div className="text-[10px] uppercase tracking-wide text-[#5A6472] px-1 pb-1.5 font-bold">
        Jaspare Auto — viewing
      </div>
      <div className="flex gap-1.5 overflow-x-auto">
        {places.map((p) => {
          const Icon = iconFor(p, p.isMain);
          const on = String(p.slug).toLowerCase() === String(current).toLowerCase();
          return (
            <button
              key={p.slug}
              onClick={() => !on && onOpen(p.slug)}
              disabled={p.ready === false}
              className={`shrink-0 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border ${
                on ? "bg-[#2563EB] text-white border-[#2563EB]" : "bg-white text-[#5A6472] border-[#DEE3E9]"
              } disabled:opacity-50`}
              title={p.ready === false ? "Not on the system yet — run migration 16" : p.name}
            >
              <Icon size={13} />
              {p.isMain ? "Main shop" : String(p.name).replace(/ — Store \d+$/, "")}
            </button>
          );
        })}
      </div>
    </div>
  );
}
