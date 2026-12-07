import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import * as api from "./lib/api.js";

const FIELDS = { full_name: "Name", job_title: "Job title", about: "About", skills: "Skills", experience: "Work experience", education: "Education", phone: "Phone" };
const iso = (d) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });

function weekStart() {
  const d = new Date(iso(new Date()) + "T00:00:00+03:00");
  const sinceMonday = (new Date(iso(d) + "T12:00:00Z").getUTCDay() + 6) % 7;
  return new Date(d.getTime() - sinceMonday * 864e5);
}

export async function markPresent(userId) {
  if (new Date(iso(new Date()) + "T12:00:00Z").getUTCDay() === 0) return; // closed Sunday
  await supabase.from("attendance").upsert({ user_id: userId }, { onConflict: "user_id,day", ignoreDuplicates: true });
}

export default function ProfileTab({ userId, userName }) {
  const [people, setPeople] = useState([]);
  const [id, setId] = useState(userId);
  const [form, setForm] = useState({});
  const [stats, setStats] = useState(null);
  const [msg, setMsg] = useState("");
  const mine = id === userId;

  useEffect(() => {
    supabase.from("staff_profiles").select("*").then(({ data, error }) =>
      error ? setMsg(error.message) : setPeople(data));
  }, []);

  useEffect(() => {
    setForm(people.find((p) => p.user_id === id) || (id === userId ? { full_name: userName } : {}));
  }, [id, people, userId, userName]);

  const name = people.find((p) => p.user_id === id)?.full_name;
  const salesName = mine ? userName : name;
  useEffect(() => {
    let live = true;
    setStats(null);
    const from = weekStart();
    Promise.all([
      api.fetchSalesBy(salesName),
      supabase.from("attendance").select("day").eq("user_id", id).gte("day", iso(from)),
    ]).then(([sales, att]) => {
      if (att.error) throw att.error;
      const week = sales.filter((s) => !s.returned_at && new Date(s.ts) >= from);
      if (live) setStats({ count: week.length, value: week.reduce((t, s) => t + Number(s.total || 0), 0), days: att.data.length });
    }).catch((e) => live && setMsg(e.message));
    return () => { live = false; };
  }, [id, salesName]);

  const save = async () => {
    const row = { user_id: userId };
    for (const k in FIELDS) row[k] = form[k] || "";
    row.full_name = userName; // sales are matched on the account name
    const { error } = await supabase.from("staff_profiles").upsert(row);
    setMsg(error ? error.message : "Profile saved.");
    if (!error) setPeople((p) => [...p.filter((x) => x.user_id !== userId), row]);
  };

  const box = "block w-full border rounded-lg p-2";
  return (
    <div className="space-y-3 text-sm">
      <select className={box} value={id} onChange={(e) => { setId(e.target.value); setMsg(""); }}>
        <option value={userId}>My profile</option>
        {people.filter((p) => p.user_id !== userId).map((p) => <option key={p.user_id} value={p.user_id}>{p.full_name}</option>)}
      </select>
      {stats && (
        <div className="p-3 border rounded-xl">
          <b>This week (Mon–Sat)</b>
          <div>Days present: {stats.days} of 6</div>
          <div>Sales made: {stats.count} (KES {stats.value.toLocaleString()})</div>
          <div>Productivity: KES {Math.round(stats.value / (stats.days || 1)).toLocaleString()} per day present</div>
        </div>
      )}
      {Object.entries(FIELDS).map(([k, label]) => (
        <label key={k} className="block">{label}
          <textarea className={box} rows={["about", "experience"].includes(k) ? 3 : 1}
            readOnly={!mine || k === "full_name"} value={form[k] || ""}
            onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
        </label>
      ))}
      {mine && <button className="px-3 py-2 border rounded-lg font-semibold" onClick={save}>Save profile</button>}
      {msg && <p>{msg}</p>}
    </div>
  );
}
