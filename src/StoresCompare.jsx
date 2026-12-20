/* ---------------------------------------------------------
   JASPARE AUTO — COMPARE STORES

   For admins and managers of the main shop only (the database refuses anyone
   else). Shows the main shop's own stock and sales beside City Beans and Go Down,
   and ranks the people who made the sales. Nothing here moves or merges stock.
--------------------------------------------------------- */
import React, { useEffect, useMemo, useState } from "react";
import * as api from "./lib/api.js";
import { PERIODS, periodRange, rankLocations, rankPeople, groupTotals } from "./lib/groupReport.js";
import { SectionTitle } from "./ui.jsx";

const kes = (n) => `KES ${Math.round(Number(n) || 0).toLocaleString()}`;

export default function StoresCompare({ shop }) {
  const [kind, setKind] = useState("month");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [only, setOnly] = useState("");
  const mainSlug = shop?.slug || "";

  useEffect(() => {
    let alive = true;
    const { from, to } = periodRange(kind);
    setLoading(true); setError("");
    api.fetchGroupOverview(mainSlug, from, to)
      .then((d) => { if (alive) setData(d); })
      .catch((e) => { if (alive) { setData(null); setError(e.message || String(e)); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [kind, mainSlug]);

  const locations = useMemo(() => rankLocations(data?.locations), [data]);
  const totals = useMemo(() => groupTotals(data?.locations), [data]);
  const people = useMemo(() => rankPeople(data?.people, only), [data, only]);
  const nameOf = (slug) => locations.find((l) => l.slug === slug)?.name || slug;

  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow="Main shop, its stores and the other shops" title="Compare Shops" />

      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-2">
        {PERIODS.map(([k, label]) => (
          <button key={k} onClick={() => setKind(k)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold border ${kind === k ? "bg-[#2563EB] text-white border-[#2563EB]" : "bg-white text-[#5A6472] border-[#DEE3E9]"}`}>
            {label}
          </button>
        ))}
      </div>

      {error && <div className="rounded-md border border-[#DC3B2E] bg-[#FBEAE8] text-[#DC3B2E] text-sm p-3 mb-3">{error}</div>}
      {loading && <div className="text-sm text-[#5A6472] py-4">Loading…</div>}

      {data && !loading && (
        <>
          <div className="grid grid-cols-2 gap-2 mb-3">
            <div className="rounded-md border border-[#DEE3E9] bg-white p-3">
              <div className="text-[11px] uppercase tracking-wide text-[#5A6472]">Sales, all shops</div>
              <div className="text-lg font-extrabold text-[#2563EB]">{kes(totals.revenue)}</div>
              <div className="text-[11px] text-[#5A6472]">{totals.sales} sale record(s)</div>
            </div>
            <div className="rounded-md border border-[#DEE3E9] bg-white p-3">
              <div className="text-[11px] uppercase tracking-wide text-[#5A6472]">Stock value, all shops</div>
              <div className="text-lg font-extrabold">{kes(totals.stockValue)}</div>
              <div className="text-[11px] text-[#5A6472]">{totals.parts.toLocaleString()} parts</div>
            </div>
          </div>

          <div className="text-xs font-bold uppercase tracking-wide text-[#5A6472] mb-1.5">By shop</div>
          <div className="space-y-2 mb-4">
            {locations.map((l) => (
              <div key={l.slug} className="rounded-md border border-[#DEE3E9] bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold">{l.name}</div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#2563EB22] text-[#2563EB]">
                    {l.kind === "main" ? "Main shelf" : l.kind === "store" ? `Store ${l.storeNo}` : "Shop"} · #{l.rank}
                  </span>
                </div>
                <div className="mt-2 h-2 rounded bg-[#EEF2F6] overflow-hidden">
                  <div className="h-full bg-[#2563EB]" style={{ width: `${Math.round(l.share * 100)}%` }} />
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-2 text-sm">
                  <span className="text-[#5A6472]">Sales</span><span className="text-right font-semibold tabular-nums">{kes(l.revenue)} ({Math.round(l.share * 100)}%)</span>
                  <span className="text-[#5A6472]">Units sold</span><span className="text-right tabular-nums">{Number(l.unitsSold).toLocaleString()} in {l.sales} sale(s)</span>
                  <span className="text-[#5A6472]">Stock</span><span className="text-right tabular-nums">{Number(l.stockUnits).toLocaleString()} units · {l.parts} parts</span>
                  <span className="text-[#5A6472]">Stock value</span><span className="text-right tabular-nums">{kes(l.stockValue)}</span>
                  <span className="text-[#5A6472]">Out of stock</span><span className="text-right tabular-nums">{l.outOfStock}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="text-xs font-bold uppercase tracking-wide text-[#5A6472] mb-1.5">Performance by person</div>
          <select value={only} onChange={(e) => setOnly(e.target.value)}
            className="w-full bg-white border border-[#DEE3E9] rounded-md px-3 py-2 text-sm mb-2">
            <option value="">Everyone, all shops</option>
            {locations.map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}
          </select>
          {people.length === 0 ? (
            <div className="text-sm text-[#5A6472] py-4 text-center">No sales in this period.</div>
          ) : (
            <div className="rounded-md border border-[#DEE3E9] bg-white divide-y divide-[#EEF2F6]">
              {people.map((p) => (
                <div key={`${p.slug}-${p.who}`} className="flex items-center gap-3 p-3">
                  <span className="w-6 text-center text-sm font-extrabold text-[#2563EB]">{p.rank}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{p.who}</div>
                    <div className="text-[11px] text-[#5A6472] truncate">{nameOf(p.slug)} · {p.sales} sale(s) · {Number(p.unitsSold)} unit(s)</div>
                  </div>
                  <div className="font-bold tabular-nums text-sm">{kes(p.revenue)}</div>
                </div>
              ))}
            </div>
          )}
          <p className="text-[11px] text-[#5A6472] mt-3">
            Returned (undone) sales are left out. Each shop's stock stays its own; nothing is merged.
          </p>
        </>
      )}
    </div>
  );
}
