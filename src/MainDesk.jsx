import React, { useEffect, useState } from "react";
import * as api from "./lib/api.js";

const ksh = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE")}`;
const box = "border border-[#DEE3E9] rounded-md bg-white p-3 mb-2 text-sm text-[#1B2430]";
const input = "border border-[#DEE3E9] rounded-md px-2 py-2 text-sm bg-white text-[#1B2430] min-w-0";
const btn = "rounded-md bg-[#2563EB] text-white font-bold text-xs px-3 py-2 disabled:opacity-50";

/* One garage = same phone, or same name when there is no phone. */
export function groupDebts(rows) {
  const map = new Map();
  for (const r of rows || []) {
    const key = String(r.phone || "").replace(/\D/g, "").slice(-9) || String(r.name).toLowerCase().replace(/\s+/g, " ").trim();
    const g = map.get(key) || { key, name: r.name, total: 0, accounts: [] };
    g.total += Number(r.balance) || 0;
    g.accounts.push(r);
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export default function MainDesk({ user }) {
  const [view, setView] = useState("stock");
  return (
    <div>
      <div className="flex gap-2 mb-3">
        {[["stock", "All stock"], ["debts", "All debts"]].map(([id, label]) => (
          <button key={id} onClick={() => setView(id)}
            className={view === id ? btn : `${input} font-bold`}>{label}</button>
        ))}
      </div>
      {view === "stock" ? <Stock user={user} /> : <Debts user={user} />}
    </div>
  );
}

function Stock({ user }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState(null);
  const [shops, setShops] = useState([]);
  const [qty, setQty] = useState({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => api.fetchAllShopStock(q).then(setRows).catch((e) => setMsg(e.message));
  useEffect(() => { api.fetchStockGroup().then(setShops); }, []);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [q]);
  const main = shops.find((s) => s.isMain);

  const bring = async (r) => {
    const n = Math.floor(Number(qty[r.shop_id + r.code] || 1));
    if (n < 1 || n > r.qty) { setMsg(`Enter 1 to ${r.qty}.`); return; }
    setBusy(true);
    try {
      await api.transferStock({ fromShop: r.shop_id, toShop: main.id, code: r.code, qty: n }, user);
      setMsg(`Moved ${n} × ${r.code} from ${r.shop} to the main shop.`);
      await load();
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  };

  return (
    <div>
      <input className={`${input} w-full mb-2`} placeholder="Search every shop: part, car, code or shop"
        value={q} onChange={(e) => setQ(e.target.value)} />
      {msg && <p className="text-xs text-[#5A6472] mb-2">{msg}</p>}
      {!rows ? <p className="text-sm text-[#5A6472]">Loading…</p> : rows.length === 0 ? <p className="text-sm text-[#5A6472]">Nothing in stock matches.</p> : null}
      {(rows || []).map((r) => {
        const k = r.shop_id + r.code;
        const canBring = main && r.shop_id !== main.id && shops.some((s) => s.id === r.shop_id && s.canMoveOut);
        return (
          <div key={k} className={box}>
            <div className="font-bold">{[r.brand, r.model, r.name || r.cat, r.side, r.color].filter(Boolean).join(" ")}</div>
            <div className="text-xs text-[#5A6472]">{r.shop} · {r.code} · {r.qty} in stock · {ksh(r.price)}</div>
            {canBring && (
              <div className="flex gap-2 mt-2">
                <input className={`${input} w-20`} type="number" min="1" max={r.qty} value={qty[k] ?? 1}
                  onChange={(e) => setQty({ ...qty, [k]: e.target.value })} />
                <button className={btn} disabled={busy} onClick={() => bring(r)}>Bring to main shop</button>
              </div>
            )}
          </div>
        );
      })}
      {rows?.length === 100 && <p className="text-xs text-[#5A6472]">First 100 shown. Search to narrow.</p>}
    </div>
  );
}

function Debts({ user }) {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState("");
  const [pay, setPay] = useState({ amount: "", method: "Cash", reference: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => api.fetchAllShopDebts().then(setRows).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);
  const groups = groupDebts(rows);

  const save = async (g) => {
    const amount = Number(pay.amount);
    if (!(amount > 0) || amount > g.total) { setMsg(`Enter an amount up to ${ksh(g.total)}.`); return; }
    setBusy(true);
    try {
      const left = await api.collectDebt(g.accounts.map((a) => a.id), amount, pay.method, pay.reference, user);
      setMsg(`${ksh(amount)} received from ${g.name}. Still owed: ${ksh(left)}.`);
      setOpen(""); setPay({ amount: "", method: "Cash", reference: "" });
      await load();
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  };

  return (
    <div>
      <p className="text-sm font-bold text-[#1B2430] mb-2">Owed across all shops: {ksh(groups.reduce((s, g) => s + g.total, 0))}</p>
      {msg && <p className="text-xs text-[#5A6472] mb-2">{msg}</p>}
      {groups.map((g) => (
        <div key={g.key} className={box}>
          <div className="flex justify-between gap-2 font-bold"><span>{g.name}</span><span>{ksh(g.total)}</span></div>
          {g.accounts.map((a) => (
            <div key={a.id} className="flex justify-between text-xs text-[#5A6472]"><span>{a.shop}</span><span>{ksh(a.balance)}</span></div>
          ))}
          {open === g.key ? (
            <div className="flex flex-wrap gap-2 mt-2">
              <input className={`${input} w-28`} type="number" placeholder="Amount" value={pay.amount}
                onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
              <select className={input} value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>
                {["Cash", "Paybill", "Cheque", "Bank"].map((m) => <option key={m}>{m}</option>)}
              </select>
              <input className={`${input} flex-1`} placeholder="Reference" value={pay.reference}
                onChange={(e) => setPay({ ...pay, reference: e.target.value })} />
              <button className={btn} disabled={busy} onClick={() => save(g)}>Save payment</button>
            </div>
          ) : (
            <button className={`${btn} mt-2`} onClick={() => { setOpen(g.key); setMsg(""); }}>Receive payment</button>
          )}
        </div>
      ))}
    </div>
  );
}
