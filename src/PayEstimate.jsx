import React, { useEffect, useState } from "react";
import * as api from "./lib/api.js";
import { estimate, mondayOf, todayNairobi } from "./lib/payroll.js";

const ksh = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE")}`;
const input = "border border-[#DEE3E9] rounded-md px-2 py-2 text-sm bg-white text-[#1B2430]";
const COLS = ["salary", "transport", "car", "pickup", "boda", "total"];

export default function PayEstimate() {
  const [staff, setStaff] = useState([]);
  const [from, setFrom] = useState("2025-01-01");
  const [to, setTo] = useState("2026-12-31");
  const [by, setBy] = useState("month");
  const [fuel, setFuel] = useState({ car: 2000, pickup: 1000, boda: 750 });
  useEffect(() => {
    api.payRpc("payroll_week", { p_monday: mondayOf(todayNairobi()) }).then(setStaff).catch(() => {});
  }, []);
  const rows = estimate(staff, from, to, fuel, by);
  const all = { period: "Total" };
  COLS.forEach((c) => { all[c] = rows.reduce((s, r) => s + r[c], 0); });
  const download = () => {
    const csv = [["period", ...COLS].join(","), ...[...rows, all].map((r) => [r.period, ...COLS.map((c) => r[c])].join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `estimate-${from}-to-${to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="mt-4 text-[#1B2430]">
      <h3 className="font-bold text-sm mb-1">Estimate: full attendance</h3>
      <p className="text-xs text-[#5A6472] mb-2">Today's pay rates. An estimate, not money recorded as paid.</p>
      <div className="flex flex-wrap gap-2 mb-2">
        <input className={input} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input className={input} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <select className={input} value={by} onChange={(e) => setBy(e.target.value)}>
          <option value="week">By week</option><option value="month">By month</option><option value="year">By year</option>
        </select>
        {[["car", "Car fuel/day"], ["pickup", "Pickup/day"], ["boda", "Boda/day"]].map(([k, label]) => (
          <label key={k} className="text-xs">{label}
            <input className={`${input} w-24 block`} type="number" value={fuel[k]} onChange={(e) => setFuel({ ...fuel, [k]: e.target.value })} />
          </label>
        ))}
      </div>
      {[all, ...rows].map((r) => (
        <div key={r.period} className="border-b border-[#DEE3E9] py-1 text-sm">
          <div className="flex justify-between font-bold"><span>{r.period}</span><span>{ksh(r.total)}</span></div>
          <div className="text-xs text-[#5A6472]">Salaries {ksh(r.salary)} · Transport {ksh(r.transport)} · Fuel {ksh(r.car + r.pickup + r.boda)}</div>
        </div>
      ))}
      <button className={`${input} mt-2 font-bold`} onClick={download}>Download (CSV)</button>
    </div>
  );
}
