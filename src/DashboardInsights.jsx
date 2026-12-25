import React, { useMemo } from "react";

const ksh = (n) => `KSh ${Math.round(Number(n) || 0).toLocaleString("en-KE")}`;
const DAY = 86400000;
const card = "bg-white border border-[#DEE3E9] rounded-md p-3";

const change = (now, before) =>
  !before ? (now ? "new" : "") : `${now >= before ? "+" : ""}${Math.round(((now - before) / before) * 100)}% vs before`;

export default function DashboardInsights({ items, notifications, lowCount, outCount, onNav }) {
  const d = useMemo(() => {
    const sales = notifications.filter((n) => n.type === "sale");
    const midnight = new Date().setHours(0, 0, 0, 0);
    const within = (from, to) => sales.filter((n) => n.ts >= from && n.ts < to);
    const sum = (rows) => rows.reduce((s, n) => s + Number(n.total || 0), 0);
    const today = sum(within(midnight, midnight + DAY));
    const yesterday = sum(within(midnight - DAY, midnight));
    const week = within(midnight - 6 * DAY, midnight + DAY);
    const before = sum(within(midnight - 13 * DAY, midnight - 6 * DAY));
    const owed = sales.filter((n) => n.ts >= midnight - 30 * DAY)
      .reduce((s, n) => s + Math.max(0, Number(n.total || 0) - Number(n.paid || 0)), 0);
    const bars = Array.from({ length: 14 }, (_, i) => {
      const from = midnight - (13 - i) * DAY;
      return { label: new Date(from).toLocaleDateString("en-KE", { weekday: "narrow" }), value: sum(within(from, from + DAY)) };
    });
    const top = new Map();
    for (const n of week) {
      const t = top.get(n.code) || { name: n.name || n.code, qty: 0, money: 0 };
      t.qty += Number(n.qty || 0); t.money += Number(n.total || 0);
      top.set(n.code, t);
    }
    return {
      today, yesterday, week: sum(week), before, owed, bars,
      top: [...top.values()].sort((a, b) => b.money - a.money).slice(0, 5),
      shelf: items.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 0), 0),
    };
  }, [items, notifications]);
  const max = Math.max(1, ...d.bars.map((b) => b.value));
  const tile = (label, value, sub, go) => (
    <button key={label} className={`${card} text-left`} onClick={() => go && onNav(go)}>
      <div className="text-xs text-[#5A6472]">{label}</div>
      <div className="text-lg font-extrabold text-[#1B2430]">{value}</div>
      <div className="text-xs text-[#5A6472]">{sub}</div>
    </button>
  );
  return (
    <div className="mb-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
        {tile("Sales today", ksh(d.today), change(d.today, d.yesterday).replace("before", "yesterday"), "reports")}
        {tile("Last 7 days", ksh(d.week), change(d.week, d.before).replace("before", "the week before"), "reports")}
        {tile("Owed by customers", ksh(d.owed), "sold on credit, last 30 days", "credit")}
        {tile("Shelf value", ksh(d.shelf), "at selling price", "inventory")}
      </div>
      <div className="grid lg:grid-cols-2 gap-3">
        <div className={card}>
          <div className="text-sm font-bold text-[#1B2430] mb-2">Sales, last 14 days</div>
          <div className="flex items-end gap-1 h-24">
            {d.bars.map((b, i) => (
              <div key={i} className="flex-1 flex flex-col items-center justify-end h-full" title={ksh(b.value)}>
                <div className="w-full rounded-t bg-[#2563EB]" style={{ height: `${(b.value / max) * 100}%`, minHeight: b.value ? 2 : 0 }} />
                <span className="text-[9px] text-[#5A6472]">{b.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className={card}>
          <div className="text-sm font-bold text-[#1B2430] mb-2">Best sellers this week</div>
          {d.top.length === 0 && <p className="text-xs text-[#5A6472]">No sales yet this week.</p>}
          {d.top.map((t) => (
            <div key={t.name} className="flex justify-between text-sm py-0.5 text-[#1B2430]">
              <span className="truncate pr-2">{t.name} <span className="text-xs text-[#5A6472]">x {t.qty}</span></span>
              <b>{ksh(t.money)}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        {outCount > 0 && <button className="rounded-full bg-[#FDECEA] text-[#B42318] text-xs font-bold px-3 py-1.5" onClick={() => onNav("lowstock")}>{outCount} out of stock</button>}
        {lowCount > 0 && <button className="rounded-full bg-[#FFF4DB] text-[#8A5A00] text-xs font-bold px-3 py-1.5" onClick={() => onNav("lowstock")}>{lowCount} running low</button>}
        {[["sell", "Sell"], ["stock", "Add stock"], ["receipt", "Receipt"], ["search", "Find a part"]].map(([id, label]) => (
          <button key={id} className="rounded-full border border-[#DEE3E9] bg-white text-xs font-bold px-3 py-1.5 text-[#1B2430]" onClick={() => onNav(id)}>{label}</button>
        ))}
      </div>
    </div>
  );
}