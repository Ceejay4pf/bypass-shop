/* Worker profiles, by shop. Salaries show only to the pay admin (the database sends them
   to nobody else). Workers without a login still get a profile: an admin fills it in. */
import React, { useEffect, useState } from "react";
import { Phone, ChevronDown, ChevronUp, Pencil, Plus } from "lucide-react";
import * as api from "./lib/api.js";
import { groupByShop, initials, splitSkills, canSeePay, SHOP_ORDER } from "./lib/workers.js";

const ksh = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE")}`;
const box = "border border-[#DEE3E9] rounded-md bg-white p-3 mb-2 text-sm text-[#1B2430]";
const input = "border border-[#DEE3E9] rounded-md px-2 py-2 text-sm bg-white text-[#1B2430] w-full";
const btn = "rounded-md bg-[#2563EB] text-white font-bold text-xs px-3 py-2";
const lbl = "block text-xs font-bold text-[#5A6472] mt-2";

export default function Workers() {
  const [list, setList] = useState(null);
  const [open, setOpen] = useState("");
  const [edit, setEdit] = useState(null);     // the form being filled in
  const [adding, setAdding] = useState(null);
  const [msg, setMsg] = useState("");
  const load = async () => {
    try { setList(await api.payRpc("worker_directory")); }
    catch (e) { setMsg(e.message); setList([]); }
  };
  useEffect(() => { load(); }, []);
  if (list === null) return null;

  const admin = canSeePay(list);
  const groups = groupByShop(list);

  const startEdit = (w) => setEdit({
    id: w.id, name: w.name, job: w.job || "", phone: w.phone || "", about: w.about || "", skills: w.skills || "",
    experience: w.experience || "", education: w.education || "", weekly: String(w.weekly ?? ""), transport: String(w.transport ?? ""),
  });
  const save = async () => {
    try {
      await api.payRpc("save_worker_profile", {
        p_staff: edit.id, p_job: edit.job, p_phone: edit.phone, p_about: edit.about,
        p_skills: edit.skills, p_experience: edit.experience, p_education: edit.education,
      });
      if (edit.weekly !== "") await api.payRpc("set_pay", { p_staff: edit.id, p_weekly: Number(edit.weekly), p_transport: Number(edit.transport || 0) });
      setMsg(`${edit.name} saved.`); setEdit(null); await load();
    } catch (e) { setMsg(e.message); }
  };
  const addWorker = async () => {
    try {
      await api.payRpc("add_worker", { p_shop: adding.shop, p_name: adding.name, p_job: adding.job, p_weekly: Number(adding.weekly), p_transport: Number(adding.transport || 0) });
      setMsg(`${adding.name} added to ${adding.shop}.`); setAdding(null); await load();
    } catch (e) { setMsg(e.message); }
  };
  const F = (k, label, props = {}) => (
    <label className={lbl}>{label}
      {props.area
        ? <textarea className={input} rows={3} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />
        : <input className={input} inputMode={props.num ? "numeric" : undefined} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />}
    </label>
  );

  return (
    <div className="mt-5">
      <h3 className="font-bold text-sm text-[#1B2430] mb-2">Worker profiles</h3>
      {msg && <p className="text-xs text-[#5A6472] mb-2">{msg}</p>}

      {groups.map((g) => (
        <div key={g.shop} className="mb-3">
          <div className="text-[11px] uppercase tracking-wide font-bold text-[#5A6472] mb-1">{g.shop} · {g.workers.length}</div>
          {g.workers.map((w) => {
            const isOpen = open === w.id;
            return (
              <div key={w.id} className={box}>
                <button className="w-full flex items-center gap-3 text-left" onClick={() => setOpen(isOpen ? "" : w.id)}>
                  <span className="shrink-0 w-10 h-10 rounded-full bg-[#2563EB] text-white font-bold flex items-center justify-center">{initials(w.name)}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold truncate">{w.name}</span>
                    <span className="block text-xs text-[#5A6472] truncate">{w.job || "No job title yet"} · {w.weekDays}/6 this week</span>
                  </span>
                  {w.inToday && <span className="text-[10px] font-bold text-green-700 bg-green-50 rounded px-1.5 py-0.5">IN TODAY</span>}
                  {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {isOpen && !(edit && edit.id === w.id) && (
                  <div className="mt-3 border-t border-[#EEF1F4] pt-3">
                    <div className="grid grid-cols-3 gap-2 text-center mb-3">
                      <div className="rounded bg-[#F3F5F8] py-2"><b className="block text-base">{w.weekDays}/6</b><span className="text-[10px] text-[#5A6472]">this week</span></div>
                      <div className="rounded bg-[#F3F5F8] py-2"><b className="block text-base">{w.days30}</b><span className="text-[10px] text-[#5A6472]">days, 30 days</span></div>
                      <div className="rounded bg-[#F3F5F8] py-2"><b className="block text-base">{w.sales30?.count ?? 0}</b><span className="text-[10px] text-[#5A6472]">sales, 30 days</span></div>
                    </div>
                    {(w.sales30?.count ?? 0) > 0 && <p className="text-xs text-[#5A6472] mb-2">Sales value, 30 days: <b>{ksh(w.sales30.total)}</b></p>}
                    {w.phone && <a href={`tel:${w.phone}`} className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] mb-2"><Phone size={13} /> {w.phone}</a>}
                    {w.about && <p className="whitespace-pre-wrap mb-2">{w.about}</p>}
                    {splitSkills(w.skills).length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-2">
                        {splitSkills(w.skills).map((s) => <span key={s} className="text-[11px] rounded-full bg-[#EEF2F6] px-2 py-0.5">{s}</span>)}
                      </div>
                    )}
                    {w.experience && <p className="text-xs mb-1"><b>Experience: </b><span className="whitespace-pre-wrap">{w.experience}</span></p>}
                    {w.education && <p className="text-xs mb-1"><b>Education: </b><span className="whitespace-pre-wrap">{w.education}</span></p>}
                    {admin && (
                      <p className="text-xs mt-2 rounded bg-[#FFF8E6] px-2 py-1.5">
                        <b>Pay: </b>{ksh(w.weekly)} a week + transport {ksh(w.transport)} per weekday worked
                      </p>
                    )}
                    {admin && <button className={`${btn} mt-3 inline-flex items-center gap-1`} onClick={() => startEdit(w)}><Pencil size={12} /> Edit profile & pay</button>}
                  </div>
                )}

                {isOpen && edit && edit.id === w.id && (
                  <div className="mt-3 border-t border-[#EEF1F4] pt-2">
                    {F("job", "Job title")}{F("phone", "Phone")}{F("about", "About", { area: true })}
                    {F("skills", "Skills (separate with commas)")}{F("experience", "Work experience", { area: true })}{F("education", "Education", { area: true })}
                    {F("weekly", "Weekly pay (KSh)", { num: true })}{F("transport", "Transport per weekday worked (KSh)", { num: true })}
                    <div className="flex gap-2 mt-3"><button className={btn} onClick={save}>Save</button>
                      <button className="rounded-md border border-[#DEE3E9] text-xs font-bold px-3 py-2" onClick={() => setEdit(null)}>Cancel</button></div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}

      {admin && !adding && (
        <button className={`${btn} inline-flex items-center gap-1`} onClick={() => setAdding({ shop: SHOP_ORDER[0], name: "", job: "", weekly: "", transport: "" })}>
          <Plus size={12} /> Add a worker
        </button>
      )}
      {admin && adding && (
        <div className={box}>
          <label className={lbl}>Shop
            <select className={input} value={adding.shop} onChange={(e) => setAdding({ ...adding, shop: e.target.value })}>
              {SHOP_ORDER.map((s) => <option key={s}>{s}</option>)}
            </select></label>
          {[["name", "Full name"], ["job", "Job title"], ["weekly", "Weekly pay (KSh)"], ["transport", "Transport per weekday worked (KSh)"]].map(([k, l]) => (
            <label key={k} className={lbl}>{l}
              <input className={input} inputMode={k === "weekly" || k === "transport" ? "numeric" : undefined}
                value={adding[k]} onChange={(e) => setAdding({ ...adding, [k]: e.target.value })} /></label>
          ))}
          <div className="flex gap-2 mt-3"><button className={btn} onClick={addWorker}>Add</button>
            <button className="rounded-md border border-[#DEE3E9] text-xs font-bold px-3 py-2" onClick={() => setAdding(null)}>Cancel</button></div>
        </div>
      )}
    </div>
  );
}
