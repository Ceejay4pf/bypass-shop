import React, { useEffect, useState } from "react";
import * as api from "./lib/api.js";
import PayReport from "./PayReport.jsx";
import PayEstimate from "./PayEstimate.jsx";
import Workers from "./Workers.jsx";
import { weekPay, mondayOf, addDays, todayNairobi } from "./lib/payroll.js";

const ksh = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE")}`;
const box = "border border-[#DEE3E9] rounded-md bg-white p-3 mb-2 text-sm text-[#1B2430]";
const input = "border border-[#DEE3E9] rounded-md px-2 py-2 text-sm bg-white text-[#1B2430]";
const btn = "rounded-md bg-[#2563EB] text-white font-bold text-xs px-3 py-2";

export default function Payroll() {
  const [monday, setMonday] = useState(() => mondayOf(todayNairobi()));
  const [people, setPeople] = useState([]);
  const [pay, setPay] = useState(null); // stays null for anyone who is not the pay admin
  const [msg, setMsg] = useState("");
  const load = async () => {
    try { setPeople(await api.payRpc("clock_list")); } catch (e) { setMsg(e.message); }
    try { setPay(await api.payRpc("payroll_week", { p_monday: monday })); } catch { setPay(null); }
  };
  useEffect(() => { load(); }, [monday]);
  const run = async (fn, args, done) => {
    try { await api.payRpc(fn, args); setMsg(done); await load(); } catch (e) { setMsg(e.message); }
  };
  const total = (pay || []).reduce((s, w) => s + weekPay(w, w.days).total, 0);
  // Ticks show at once; the server catches up, and a failure reloads the truth.
  const mark = async (list, present) => {
    const ids = new Set(list.map((p) => p.id));
    setPeople((all) => all.map((p) => (ids.has(p.id) ? { ...p, in: present } : p)));
    try {
      for (const p of list) await api.payRpc("set_day", { p_staff: p.id, p_day: todayNairobi(), p_present: present });
      setMsg("");
    } catch (e) { setMsg(e.message); }
    await load();
  };
  const shopLabel = (n) => (n === "Motomate" ? "Motormate" : n);
  const groups = [...new Set(people.map((p) => p.shop))]
    .sort((a, b) => (b === "Jaspare Main") - (a === "Jaspare Main") || a.localeCompare(b));

  return (
    <div>
      {msg && <p className="text-xs text-[#5A6472] mb-2">{msg}</p>}
      <h3 className="font-bold text-sm text-[#1B2430] mb-1">Today: {people.filter((p) => p.in).length} of {people.length} present</h3>
      <p className="text-xs text-[#5A6472] mb-2">{pay ? "Tap a name to tick present. Tap again to undo." : "Only the pay admin can tick attendance."}</p>
      {!people.length && <p className="text-xs text-[#DC3B2E] mb-2">No workers found. Run supabase/payroll.sql once.</p>}
      {groups.map((g) => {
        const team = people.filter((p) => p.shop === g);
        const waiting = team.filter((p) => !p.in);
        return (
          <div key={g} className="mb-3">
            <div className="flex items-center justify-between mb-1">
              <b className="text-xs uppercase text-[#5A6472]">{shopLabel(g)}</b>
              {pay && waiting.length > 0 && <button className={btn} onClick={() => mark(waiting, true)}>All present</button>}
            </div>
            {team.map((p) => (
              <button type="button" key={p.id} disabled={!pay} aria-pressed={p.in} onClick={() => mark([p], !p.in)}
                className={`w-full flex items-center justify-between text-left rounded-md border px-3 py-3 mb-1 text-sm ${p.in ? "border-green-600 bg-green-600 text-white font-bold" : "border-[#DEE3E9] bg-white text-[#1B2430]"}`}>
                <span>{p.name}</span><span>{p.in ? "✓ Present" : "○"}</span>
              </button>
            ))}
          </div>
        );
      })}
      <Workers />
      {pay && <PayReport />}
      {pay && <PayEstimate />}
      {pay && (
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2 text-[#1B2430]">
            <button className={input} onClick={() => setMonday(addDays(monday, -7))}>‹</button>
            <b className="text-sm">Week of {monday}: {ksh(total)}</b>
            <button className={input} onClick={() => setMonday(addDays(monday, 7))}>›</button>
          </div>
          {pay.map((w) => {
            const r = weekPay(w, w.days);
            return (
              <div key={w.id} className={box}>
                <div className="flex justify-between gap-2 font-bold"><span>{w.name} · {shopLabel(w.shop)}</span><span>{ksh(r.total)}</span></div>
                <div className="text-xs text-[#5A6472]">{r.came}/6 days · salary {ksh(r.salary)} + transport {ksh(r.transport)}</div>
                <div className="flex gap-1 my-2">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d, i) => (
                    <button key={d} disabled={addDays(monday, i) > todayNairobi()}
                      className={`flex-1 rounded py-1 text-xs font-bold disabled:opacity-40 ${w.days[i] ? "bg-green-600 text-white" : "bg-[#EEF1F4] text-[#5A6472]"}`}
                      onClick={() => run("set_day", { p_staff: w.id, p_day: addDays(monday, i), p_present: !w.days[i] }, `${w.name}: ${d} ${w.days[i] ? "removed (-1 day)" : "added"}.`)}>
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
