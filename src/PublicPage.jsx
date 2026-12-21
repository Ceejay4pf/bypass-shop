import React, { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";

const input = "w-full border border-[#DEE3E9] rounded-md px-3 py-3 mb-2 bg-white text-[#1B2430]";

export default function PublicPage({ token, shop, refNo }) {
  const [html, setHtml] = useState(null);
  const [form, setForm] = useState({ name: "", phone: "", message: "", channel: "WhatsApp" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (token) supabase.rpc("get_shared_doc", { p_token: token }).then(({ data }) => setHtml(data || ""));
  }, [token]);
  if (token) {
    if (html === null) return <p className="p-4">Loading…</p>;
    if (!html) return <p className="p-4">That document was not found. Please ask the shop for a copy.</p>;
    /* sandbox="" : the stored page is shown but can run no scripts. */
    return <iframe title="Your document" sandbox="" srcDoc={html} style={{ width: "100%", height: "100vh", border: 0, background: "#fff" }} />;
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const send = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("send_enquiry", {
      p_shop: shop, p_name: form.name, p_phone: form.phone.trim(), p_message: form.message, p_channel: form.channel, p_ref: refNo });
    setBusy(false);
    if (error) return setMsg(error.message);
    setForm({ ...form, message: "" });
    setMsg("Sent. The shop will get back to you.");
  };
  return (
    <div className="max-w-sm mx-auto p-4">
      <h1 className="text-xl font-bold mb-3">Order or ask about a part</h1>
      <input className={input} placeholder="Your name" value={form.name} onChange={set("name")} />
      <input className={input} placeholder="Phone number" inputMode="tel" value={form.phone} onChange={set("phone")} />
      <textarea className={input} rows={4} placeholder="Part, car model and year" value={form.message} onChange={set("message")} />
      <select className={input} value={form.channel} onChange={set("channel")}>
        {["WhatsApp", "SMS", "Call"].map((c) => <option key={c} value={c}>Reply by {c}</option>)}
      </select>
      <button className="w-full rounded-md bg-[#2563EB] text-white font-bold py-3 disabled:opacity-50" disabled={busy} onClick={send}>Send</button>
      {msg && <p className="mt-3 text-sm">{msg}</p>}
    </div>
  );
}
