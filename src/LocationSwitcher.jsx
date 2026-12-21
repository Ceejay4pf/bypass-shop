/* Inside Jaspare Auto: one small dropdown to move between the main shop and its stores.
   Shown only to main-shop admins and managers. Switching keeps the sign-in. */
import React from "react";

export default function LocationSwitcher({ main, stores = [], current = "", onOpen }) {
  const places = [{ ...main, isMain: true }, ...stores];
  return (
    <label className="mb-3 flex items-center justify-end gap-2 text-xs text-[#5A6472] font-bold">
      Viewing
      <select
        className="border border-[#DEE3E9] rounded-full bg-white px-3 py-1.5 text-[#1B2430]"
        value={String(current).toLowerCase()}
        onChange={(e) => onOpen(e.target.value)}
      >
        {places.map((p) => (
          <option key={p.slug} value={String(p.slug).toLowerCase()} disabled={p.ready === false}>
            {p.isMain ? "Main shop" : String(p.name).replace(/ — Store \d+$/, "")}
          </option>
        ))}
      </select>
    </label>
  );
}
