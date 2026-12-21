import React, { useEffect, useState } from "react";
import * as api from "./lib/api.js";
import { todayNairobi } from "./lib/payroll.js";

const ksh = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE")}`;
const input = "border border-[#DEE3E9] rounded-md px-2 py-2 text-sm bg-white text-[#1B2430]";

export default function PayReport() {
  const [from, setFrom] = useState("2026-11-01");
  const [to, setTo] = useState(todayNairobi);
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    api.payRpc("pay_report", { p_from: from, p_to: to }).then((r) => { setRows(r); setMsg(""); }).catch((e) => setMsg(e.message));
  }, [from, to]);
  const salary = rows.reduce((s, r) => s + Number(r.salary), 0);
  const transport = rows.reduce((s, r) => s + Number(r.transport), 0);
  const all = [...rows, { shop: "All shops", salary, transport }];
  const download = () => {
    const csv = [`Salaries and transport,${from},${to}`, "Shop,Salaries,Transport,Total",
      ...all.map((r) => [r.shop, r.salary, r.transport, Number(r.salary) + Number(r.transport)].join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `payroll-${from}-to-${to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="mt-4 text-[#1B2430]">
      <h3 className="font-bold text-sm mb-2">Payroll report, all shops</h3>
      <div className="flex gap-2 mb-2">
        <input className={input} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input className={input} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {msg && <p className="text-xs">{msg}</p>}
      {all.map((r) => (
        <div key={r.shop} className="border-b border-[#DEE3E9] py-1 text-sm">
          <div className="flex justify-between font-bold"><span>{r.shop}</span><span>{ksh(Number(r.salary) + Number(r.transport))}</span></div>
          <div className="text-xs text-[#5A6472]">Salaries {ksh(r.salary)} · Transport {ksh(r.transport)}</div>
        </div>
      ))}
      <button className={`${input} mt-2 font-bold`} onClick={download}>Download report (CSV)</button>
    </div>
  );
}
