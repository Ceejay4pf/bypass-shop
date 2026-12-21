import React, { useEffect, useState } from "react";
import * as api from "./lib/api.js";
import PayReport from "./PayReport.jsx";
import PayEstimate from "./PayEstimate.jsx";
import { weekPay, mondayOf, addDays, todayNairobi } from "./lib/payroll.js";

const ksh = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE")}`;
const box = "border border-[#DEE3E9] rounded-md bg-white p-3 mb-2 text-sm text-[#1B2430]";
const input = "border border-[#DEE3E9] rounded-md px-2 py-2 text-sm bg-white text-[#1B2430]";
const btn = "rounded-md bg-[#2563EB] text-white font-bold text-xs px-3 py-2";

export default function Payroll() {
  const [monday, setMonday] = useState(() => mondayOf(todayNairobi()));
  const [people, setPeople] = useState([]);
  const [pay, setPay] = useState(null); // stays null for anyone who is not the pay admin
  const [pins, setPins] = useState({});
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
  const pinBox = (id) => (
    <input className={`${input} w-20`} type="password" inputMode="numeric" maxLength={4} placeholder="PIN"
      value={pins[id] || ""} onChange={(e) => setPins({ ...pins, [id]: e.target.value })} />
  );

  return (
    <div>
      {msg && <p className="text-xs text-[#5A6472] mb-2">{msg}</p>}
      <h3 className="font-bold text-sm text-[#1B2430] mb-2">Clock in for today</h3>
      {people.map((p) => (
        <div key={p.id} className={`${box} flex items-center justify-between gap-2`}>
          <span>{p.name}<span className="block text-xs text-[#5A6472]">{p.shop}</span></span>
          {p.in ? <b className="text-green-700 text-xs">In ✓</b> : (
            <span className="flex gap-2">{pinBox(p.id)}
              <button className={btn} onClick={() => run("clock_in", { p_staff: p.id, p_pin: pins[p.id] || "" }, `${p.name} clocked in.`)}>Clock in</button>
            </span>
          )}
        </div>
      ))}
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
                <div className="flex justify-between gap-2 font-bold"><span>{w.name} · {w.shop}</span><span>{ksh(r.total)}</span></div>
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
                <div className="flex gap-2">{pinBox("set" + w.id)}
                  <button className={input} onClick={() => run("set_pin", { p_staff: w.id, p_pin: pins["set" + w.id] || "" }, `PIN saved for ${w.name}.`)}>Set PIN</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
