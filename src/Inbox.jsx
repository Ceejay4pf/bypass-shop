import React, { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";

const btn = "border border-[#DEE3E9] rounded-md px-3 py-2 text-xs font-bold bg-white text-[#1B2430]";

export default function Inbox() {
  const [rows, setRows] = useState([]);
  const [reply, setReply] = useState({});
  const [msg, setMsg] = useState("");
  const load = () => supabase.from("customer_inbox").select("*, shops(name)").is("answered_at", null).order("ts")
    .then(({ data, error }) => { setRows(data || []); setMsg(error ? error.message : ""); });
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, []);
  const href = (r) => {
    const n = r.phone.replace(/\D/g, "").replace(/^0/, "254");
    const text = encodeURIComponent(reply[r.id] || "");
    if (r.channel === "Call") return `tel:+${n}`;
    return r.channel === "SMS" ? `sms:+${n}?body=${text}` : `https://wa.me/${n}?text=${text}`;
  };
  const done = async (id) => {
    await supabase.from("customer_inbox").update({ answered_at: new Date().toISOString() }).eq("id", id);
    load();
  };
  return (
    <div className="text-[#1B2430]">
      {msg && <p className="text-xs">{msg}</p>}
      {!rows.length && <p className="text-sm text-[#5A6472]">No enquiries waiting.</p>}
      {rows.map((r) => (
        <div key={r.id} className="border border-[#DEE3E9] rounded-md bg-white p-3 mb-2 text-sm">
          <b>{r.name} · {r.phone}</b>
          <div className="text-xs text-[#5A6472]">{r.shops?.name} · {new Date(r.ts).toLocaleString("en-KE")}{r.ref ? ` · from ${r.ref}` : ""}</div>
          <p className="my-2">{r.message}</p>
          <textarea className="w-full border border-[#DEE3E9] rounded-md p-2 mb-2 bg-white" rows={2} placeholder="Your reply"
            value={reply[r.id] || ""} onChange={(e) => setReply({ ...reply, [r.id]: e.target.value })} />
          <div className="flex gap-2">
            <a className={btn} href={href(r)} target="_blank" rel="noreferrer">{r.channel === "Call" ? "Call" : `Reply by ${r.channel}`}</a>
            <button className={btn} onClick={() => done(r.id)}>Mark answered</button>
          </div>
        </div>
      ))}
    </div>
  );
}
