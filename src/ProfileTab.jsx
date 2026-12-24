/* Staff Profiles, in layers.

   The screen is one person's profile, cut into pages you move between with the strip
   under their photo: Overview, Details, Performance, Changes and Team. Editing opens
   as a sheet over the top rather than another page, so the profile never moves under
   your thumb. Tapping somebody on the Team page opens THEIR profile on the same
   pages, with a way back to yours.

   Everything shown is read from records the app already keeps (staff_profiles,
   attendance, the sales register and the activity feed). Only the person's own
   details are ever written, and only by them. */
import React, { useEffect, useMemo, useState } from "react";
import {
  Phone, MessageCircle, Pencil, Camera, X, ChevronLeft, ChevronRight, LayoutGrid, Contact as IdCard, Activity,
  History, Users, Briefcase, GraduationCap, Sparkles, UserRound, Search, Clock,
} from "lucide-react";
import { supabase } from "./lib/supabase.js";
import * as api from "./lib/api.js";
import { usePhoto } from "./lib/photos.js";
import { KINDS, dayKey } from "./lib/staffActivity.js";
import { monthGrid, attendanceRate, rateLabel, weekBars, dayWindow, clockTime, initialsOf, hueOf } from "./lib/staffProfile.js";
import { squarePhoto, saveMyPhoto } from "./lib/profileExtras.js";
import MyUpdates from "./MyUpdates.jsx";
import { useStaffData, PerformancePage, ChangesPage, CardTitle, Ring, kes } from "./StaffProfileCard.jsx";

const FIELDS = { status: "My status (what you are doing now)", full_name: "Name", job_title: "Job title", about: "About", skills: "Skills", experience: "Work experience", education: "Education", phone: "Phone" };
const PAGES = [
  ["overview", "Overview", LayoutGrid],
  ["details", "Details", IdCard],
  ["performance", "Performance", Activity],
  ["changes", "Changes", History],
  ["team", "Team", Users],
];
const iso = (d) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
const card = "rounded-2xl border border-[#DEE3E9] bg-[#FFFFFF] p-4";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/* Signing in marks the day as worked. The shop is closed on Sundays, so those are not recorded. */
export async function markPresent(userId) {
  if (new Date(iso(new Date()) + "T12:00:00Z").getUTCDay() === 0) return;
  await supabase.from("attendance").upsert({ user_id: userId }, { onConflict: "user_id,day", ignoreDuplicates: true });
}

export function Avatar({ name, size = 40, dot = null, ring = false, photo: given = "" }) {
  const stored = usePhoto(name);
  const photo = given || stored;
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      {photo ? (
        <img src={photo} alt={name} title={name}
          className={`h-full w-full rounded-full object-cover ${ring ? "ring-4 ring-white/30" : ""}`} />
      ) : (
      <span
        className={`flex h-full w-full items-center justify-center rounded-full font-extrabold text-white ${ring ? "ring-4 ring-white/30" : ""}`}
        style={{ background: `hsl(${hueOf(name)} 55% 42%)`, fontSize: size * 0.36 }}
        title={name}
      >{initialsOf(name)}</span>
      )}
      {dot !== null && (
        <i className="absolute bottom-0 right-0 block rounded-full border-2 border-white"
          style={{ width: Math.max(10, size * 0.24), height: Math.max(10, size * 0.24), background: dot ? "#22C55E" : "#94A3B8" }} />
      )}
    </span>
  );
}

function MonthCalendar({ present }) {
  const now = new Date();
  const [ym, setYm] = useState(() => { const [y, m] = iso(now).split("-").map(Number); return { y, m: m - 1 }; });
  const weeks = useMemo(() => monthGrid(ym.y, ym.m, new Set(present)), [ym, present]);
  const step = (n) => setYm(({ y, m }) => { const d = new Date(Date.UTC(y, m + n, 1, 12)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; });
  const arrow = "flex h-7 w-7 items-center justify-center rounded-full bg-[#EEF2F6] text-[#5A6472]";
  return (
    <div className={card}>
      <CardTitle right={
        <span className="flex items-center gap-1">
          <button className={arrow} onClick={() => step(-1)} aria-label="Previous month"><ChevronLeft size={15} /></button>
          <button className={arrow} onClick={() => step(1)} aria-label="Next month"><ChevronRight size={15} /></button>
        </span>
      }>{MONTHS[ym.m]} {ym.y}</CardTitle>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[10px] font-bold text-[#5A6472]">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <div key={i}>{d}</div>)}
        {weeks.flat().map((c, i) => (
          <div key={i} className="flex h-8 items-center justify-center">
            {c && (
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs tabular-nums ${
                  c.present ? "bg-[#2563EB] font-bold text-white"
                    : c.sunday || c.future ? "text-[#B4BCC7]" : "text-[#1B2430]"
                } ${c.today ? "ring-2 ring-[#F59E0B] ring-offset-1" : ""}`}
                title={c.present ? "Signed in" : c.sunday ? "Shop closed" : ""}
              >{c.day}</span>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-3 text-[10px] text-[#5A6472]">
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />Signed in</span>
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full ring-2 ring-[#F59E0B]" />Today</span>
      </div>
    </div>
  );
}

function WeekBars({ sales }) {
  const bars = useMemo(() => weekBars(sales), [sales]);
  const top = Math.max(1, ...bars.map((b) => b.count));
  const hot = bars.reduce((best, b) => (b.count > (best?.count || 0) ? b : best), null);
  const total = bars.reduce((n, b) => n + b.count, 0);
  const revenue = bars.reduce((n, b) => n + b.revenue, 0);
  return (
    <div className={card}>
      <CardTitle right={<span className="text-xs font-bold text-[#5A6472]">{total} sold</span>}>Sales this week</CardTitle>
      <div className="flex h-28 items-end justify-between gap-2">
        {bars.map((b) => (
          <div key={b.key} className="flex flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] font-bold tabular-nums text-[#5A6472]">{b.count || ""}</span>
            <div className="w-full max-w-[22px] rounded-full"
              style={{ height: `${Math.max(6, (b.count / top) * 80)}px`, background: hot && b.key === hot.key && b.count > 0 ? "#F59E0B" : b.count ? "#2563EB" : "#DEE3E9" }} />
            <span className="text-[10px] font-semibold text-[#5A6472]">{b.label}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-[#5A6472]">{kes(revenue)} across the last 7 days. Returned sales are not counted.</p>
    </div>
  );
}

/* The dark card on the right of the reference: today's check-in and the latest tasks. */
function TodayCard({ events, mine, inToday }) {
  const key = dayKey(new Date());
  const w = useMemo(() => dayWindow(events, key), [events, key]);
  const recent = events.slice(0, 5);
  const row = "flex items-center justify-between rounded-xl bg-white/10 px-3 py-2";
  return (
    <div className="rounded-2xl p-4 text-white" style={{ background: "linear-gradient(160deg,#111A3A 0%,#2A2468 100%)" }}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-extrabold">Today</h3>
        <span className="text-[11px] text-white/60">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "Africa/Nairobi" })}</span>
      </div>
      <div className="space-y-2">
        <div className={row}>
          <span className="flex items-center gap-2 text-xs text-white/70"><Clock size={13} />Signed in</span>
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${inToday ? "bg-[#22C55E]/25 text-[#86EFAC]" : "bg-white/10 text-white/60"}`}>{inToday ? "Yes" : "Not yet"}</span>
        </div>
        <div className={row}>
          <span className="text-xs text-white/70">First action</span>
          <span className="text-sm font-bold tabular-nums">{w ? clockTime(w.first) : "—"}</span>
        </div>
        <div className={row}>
          <span className="text-xs text-white/70">Latest action</span>
          <span className="text-sm font-bold tabular-nums">{w ? clockTime(w.last) : "—"}</span>
        </div>
      </div>
      {mine ? (
        <>
          <div className="mb-2 mt-4 text-xs font-bold text-white/70">Latest activity</div>
          {recent.length === 0 ? <p className="text-xs text-white/60">Nothing recorded yet.</p> : (
            <ul className="space-y-1.5">
              {recent.map((e, i) => (
                <li key={i} className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2">
                  <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: KINDS[e.kind].color }} />
                  <span className="min-w-0 flex-1 truncate text-xs">{e.text}</span>
                  <time className="shrink-0 text-[10px] text-white/60">{clockTime(e.ts)}</time>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="mt-4 text-xs text-white/60">{w ? `${w.count} action${w.count === 1 ? "" : "s"} recorded today.` : "No actions recorded today."} The detail is visible to the person themselves.</p>
      )}
    </div>
  );
}

function Overview({ data, mine, inToday }) {
  const today = dayKey(new Date());
  const from = dayKey(new Date(Date.now() - 29 * 864e5));
  const pct = attendanceRate(data.present, from, today);
  const week = data.sales.filter((s) => !s.returned_at && new Date(s.ts) >= new Date(Date.now() - 7 * 864e5));
  const value = week.reduce((t, s) => t + Number(s.total || 0), 0);
  const daysIn7 = data.present.filter((d) => d >= dayKey(new Date(Date.now() - 6 * 864e5))).length;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className={`${card} flex items-center gap-4`}>
        <Ring pct={pct} label={rateLabel(pct)} />
        <div className="min-w-0">
          <div className="text-sm font-extrabold text-[#1B2430]">Attendance</div>
          <p className="mt-1 text-xs text-[#5A6472]">Signed in on {data.present.filter((d) => d >= from).length} of the last 30 days. {data.present.length} days in total.</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 md:self-stretch">
        {[["Days in", daysIn7, "last 7 days"], ["Sales", week.length, "last 7 days"], ["Value", Math.round(value).toLocaleString(), "KES, last 7 days"]].map(([l, v, sub]) => (
          <div key={l} className="flex flex-col justify-center rounded-2xl border border-[#DEE3E9] bg-[#FFFFFF] p-3">
            <div className="text-[11px] font-bold text-[#5A6472]">{l}</div>
            <div className="text-lg font-extrabold tabular-nums text-[#1B2430]">{v}</div>
            <div className="text-[10px] leading-tight text-[#5A6472]">{sub}</div>
          </div>
        ))}
      </div>
      <MonthCalendar present={data.present} />
      <TodayCard events={data.events} mine={mine} inToday={inToday} />
      <div className="md:col-span-2"><WeekBars sales={data.sales} /></div>
    </div>
  );
}

function Details({ person, data, mine, onEdit }) {
  const first = data.present.length ? data.present[data.present.length - 1] : null;
  const chips = String(person.skills || "").split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  const label = "text-[11px] font-bold text-[#2563EB]";
  const value = "mt-1 inline-block max-w-full truncate rounded-lg bg-[#1B2430] px-2.5 py-1 text-xs font-bold text-white";
  const empty = (what) => (
    <p className="text-xs text-[#5A6472]">
      Not added yet.{mine ? <> <button onClick={onEdit} className="font-bold text-[#2563EB]">Add {what}</button></> : null}
    </p>
  );
  const text = (v, what) => (v ? <p className="whitespace-pre-wrap text-sm text-[#1B2430]">{v}</p> : empty(what));
  return (
    <div className="space-y-3">
      <div className={card}>
        <CardTitle icon={UserRound} right={mine ? <button onClick={onEdit} className="text-xs font-bold text-[#2563EB]">Edit</button> : null}>Basic information</CardTitle>
        <div className="grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-4">
          {[
            ["Name", person.full_name || "—"],
            ["Job title", person.job_title || "—"],
            ["Phone", person.phone || "—"],
            ["On the app since", first ? new Date(first + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"],
          ].map(([l, v]) => (
            <div key={l} className="min-w-0"><div className={label}>{l}</div><span className={value}>{v}</span></div>
          ))}
        </div>
      </div>
      <div className={card}>
        <CardTitle icon={Sparkles} tone="#06B6D4">Skills</CardTitle>
        {chips.length ? (
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => <span key={c} className="rounded-full bg-[#2563EB]/10 px-3 py-1 text-xs font-bold text-[#2563EB]">{c}</span>)}
          </div>
        ) : empty("skills")}
      </div>
      <div className={card}><CardTitle icon={UserRound} tone="#64748B">About</CardTitle>{text(person.about, "a short bio")}</div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className={card}><CardTitle icon={Briefcase} tone="#F59E0B">Work experience</CardTitle>{text(person.experience, "your experience")}</div>
        <div className={card}><CardTitle icon={GraduationCap} tone="#9333EA">Education</CardTitle>{text(person.education, "your education")}</div>
      </div>
    </div>
  );
}

function Directory() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.fetchStaffContacts().then(setRows).catch(() => setRows([])); }, []);
  if (!rows.length) return null;
  return (
    <div className={card}>
      <CardTitle icon={Phone}>Phone directory</CardTitle>
      {rows.map((r) => (
        <div key={r.id} className="flex items-center gap-2 border-t border-[#DEE3E9] py-2 first:border-0">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-[#1B2430]">{r.name}</div>
            <div className="text-[11px] text-[#5A6472]">{r.role || r.dept} · {r.phone}</div>
          </div>
          <a href={`tel:${r.phone}`} aria-label={`Call ${r.name}`} className="rounded-lg border border-[#DEE3E9] p-2 text-[#2563EB]"><Phone size={14} /></a>
          <a href={`https://wa.me/${r.wa}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${r.name}`} className="rounded-lg border border-[#DEE3E9] p-2 text-[#15926A]"><MessageCircle size={14} /></a>
        </div>
      ))}
    </div>
  );
}

function TeamPage({ people, inToday, me, onOpen, onMessage }) {
  const [q, setQ] = useState("");
  const list = people.filter((p) => !q.trim() || `${p.full_name} ${p.job_title || ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const nIn = people.filter((p) => inToday.has(p.user_id)).length;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl border border-[#DEE3E9] bg-[#FFFFFF] px-3 py-2">
        <Search size={15} className="text-[#5A6472]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a colleague" className="w-full bg-transparent text-sm outline-none" />
      </div>
      <p className="text-xs text-[#5A6472]">{people.length} on the team, {nIn} signed in today.</p>
      {list.length === 0 ? <p className="text-sm text-[#5A6472]">Nobody matches that. Staff appear here once they have saved their profile.</p> : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {list.map((p) => {
            const isMe = p.user_id === me;
            const here = inToday.has(p.user_id);
            return (
              <div key={p.user_id} className="flex flex-col items-center rounded-2xl border border-[#DEE3E9] bg-[#FFFFFF] p-3 text-center">
                <Avatar name={p.full_name} size={56} dot={here} photo={p.photo || ""} />
                <div className="mt-2 w-full truncate text-sm font-extrabold text-[#1B2430]">{p.full_name}{isMe ? " (you)" : ""}</div>
                <div className="w-full truncate text-[11px] text-[#5A6472]">{p.job_title || "Staff"}</div>
                {p.status && <div className="w-full truncate text-[11px] italic text-[#2563EB]">{p.status}</div>}
                <div className={`mt-1 text-[10px] font-bold ${here ? "text-[#15926A]" : "text-[#5A6472]"}`}>{here ? "In today" : "Not in today"}</div>
                <div className="mt-2 flex w-full gap-1.5">
                  <button onClick={() => onOpen(p.user_id)} className="flex-1 rounded-lg bg-[#2563EB] py-1.5 text-xs font-bold text-white">{isMe ? "My profile" : "Profile"}</button>
                  {!isMe && onMessage && (
                    <button onClick={() => onMessage(p.user_id)} className="flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-[#DEE3E9] text-[#2563EB]" aria-label={`Message ${p.full_name}`}><MessageCircle size={14} /></button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Directory />
    </div>
  );
}

/* The edit sheet: a layer over the profile, closed by the backdrop, the X or Escape. */
function EditSheet({ form, setForm, onSave, onClose, saving, msg }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const box = "mt-1 block w-full rounded-lg border border-[#DEE3E9] bg-[#FFFFFF] p-2 text-sm font-normal text-[#1B2430] outline-none focus:border-[#2563EB]";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose} role="dialog" aria-modal="true" aria-label="Edit my profile">
      <div className="bp-pop flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-[#FFFFFF] sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[#DEE3E9] px-4 py-3">
          <h3 className="text-base font-extrabold text-[#1B2430]">Edit my profile</h3>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF2F6] text-[#5A6472]" aria-label="Close"><X size={16} /></button>
        </div>
        <div className="space-y-3 overflow-y-auto px-4 py-3">
          {Object.entries(FIELDS).map(([k, label]) => (
            <label key={k} className="block text-xs font-semibold text-[#5A6472]">{label}
              <textarea className={box} rows={["about", "experience"].includes(k) ? 3 : 1} readOnly={k === "full_name"}
                value={form[k] || ""} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
            </label>
          ))}
          <p className="text-[11px] text-[#5A6472]">Write skills as a short list separated by commas, for example: Sales, Stock taking, Customer care. They show as tags on your profile.</p>
          {msg && <p className="text-xs text-[#5A6472]">{msg}</p>}
        </div>
        <div className="flex gap-2 border-t border-[#DEE3E9] px-4 py-3">
          <button onClick={onClose} className="flex-1 rounded-xl border border-[#DEE3E9] py-2.5 text-sm font-bold text-[#5A6472]">Cancel</button>
          <button onClick={onSave} disabled={saving} className="flex-1 rounded-xl bg-[#2563EB] py-2.5 text-sm font-bold text-white disabled:opacity-60">{saving ? "Saving…" : "Save profile"}</button>
        </div>
      </div>
    </div>
  );
}

export default function ProfileTab({ userId, userName, onMessage }) {
  const [people, setPeople] = useState([]);
  const [inToday, setInToday] = useState(() => new Set());
  const [id, setId] = useState(userId);
  const [page, setPage] = useState("overview");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const mine = id === userId;

  useEffect(() => {
    supabase.from("staff_profiles").select("*").then(({ data, error }) => (error ? setMsg(error.message) : setPeople(data || [])));
    supabase.from("attendance").select("user_id").eq("day", iso(new Date())).then(({ data }) => setInToday(new Set((data || []).map((r) => r.user_id))));
  }, []);

  const saved = people.find((p) => p.user_id === id);
  const person = saved || (mine ? { user_id: userId, full_name: userName } : { user_id: id, full_name: "Staff member" });
  /* Sales are recorded under the account name, so that is what they are looked up by. */
  const salesName = mine ? userName : saved?.full_name;
  const data = useStaffData(id, salesName);
  const shownName = person.full_name || (mine ? userName : "Staff member");
  const here = inToday.has(id);
  const chips = String(person.skills || "").split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean).slice(0, 5);

  const [account, setAccount] = useState({ email: "", shops: [] });
  const openEdit = () => { setForm(saved || { full_name: userName }); setMsg(""); setEditing(true); };
  const save = async () => {
    setSaving(true);
    const row = { user_id: userId };
    for (const k in FIELDS) row[k] = form[k] || "";
    row.full_name = userName; // sales are matched on the account name
    const { error } = await supabase.from("staff_profiles").upsert(row);
    setSaving(false);
    if (error) { setMsg(error.message); return; }
    setPeople((p) => [...p.filter((x) => x.user_id !== userId), { ...saved, ...row }]);
    setEditing(false);
  };
  const changePhoto = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    try {
      const photo = await squarePhoto(f);
      await saveMyPhoto(userId, photo);
      setPeople((all) => (all.some((x) => x.user_id === userId) ? all.map((x) => (x.user_id === userId ? { ...x, photo } : x)) : [...all, { user_id: userId, full_name: userName, photo }]));
    } catch (er) { setMsg(er.message || "Could not save the photo."); }
  };
  const open = (uid) => { setId(uid); setPage("overview"); window.scrollTo?.({ top: 0 }); };

  const tel = person.phone ? `tel:${String(person.phone).replace(/[^\d+]/g, "")}` : null;
  const action = "flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-xs font-bold text-white backdrop-blur active:scale-[0.98]";

  return (
    <div className="space-y-3 text-sm">
      {!mine && (
        <button onClick={() => open(userId)} className="flex items-center gap-1 text-xs font-bold text-[#2563EB]"><ChevronLeft size={15} />Back to my profile</button>
      )}

      <div className="relative overflow-hidden rounded-3xl text-white" style={{ background: "linear-gradient(135deg,#0B2A7A 0%,#2563EB 55%,#38BDF8 100%)" }}>
        <i className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10" />
        <i className="pointer-events-none absolute -bottom-16 right-16 h-40 w-40 rounded-full bg-white/10" />
        <div className="relative flex items-center gap-4 p-4">
          <Avatar name={shownName} size={84} dot={here} ring photo={person.photo || ""} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-xl font-extrabold">{shownName}</h2>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${here ? "bg-[#22C55E] text-white" : "bg-white/25 text-white"}`}>{here ? "In today" : "Not in today"}</span>
            </div>
            <div className="truncate text-xs text-blue-100">{person.job_title || "Job title not added"}</div>
            {(person.status || mine) && (
              <button type="button" onClick={mine ? openEdit : undefined} className="mt-1 block max-w-full truncate rounded-lg bg-white/15 px-2 py-1 text-left text-xs">
                {person.status || "Set your status"}
              </button>
            )}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tel && <a href={tel} className={action}><Phone size={13} />Call</a>}
              {!mine && onMessage && <button onClick={() => onMessage(id)} className={action}><MessageCircle size={13} />Message</button>}
              {mine && <button onClick={openEdit} className={action}><Pencil size={13} />Edit</button>}
              {mine && <label className={`${action} cursor-pointer`}><Camera size={13} />Photo<input type="file" accept="image/*" className="hidden" onChange={changePhoto} /></label>}
            </div>
          </div>
        </div>
        {chips.length > 0 && (
          <div className="relative flex flex-wrap gap-1.5 px-4 pb-4">
            {chips.map((c) => <span key={c} className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">{c}</span>)}
          </div>
        )}
      </div>

      {mine && <MyUpdates userId={userId} />}

      <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Profile pages">
        {PAGES.map(([key, label, Icon]) => (
          <button key={key} onClick={() => setPage(key)} aria-current={page === key ? "page" : undefined}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold ${page === key ? "border-[#2563EB] bg-[#2563EB] text-white" : "border-[#DEE3E9] bg-[#FFFFFF] text-[#5A6472]"}`}>
            <Icon size={14} />{label}
          </button>
        ))}
      </nav>

      {data.error && page !== "team" && page !== "details" && (
        <p className="rounded-xl bg-[#FBEAE8] p-3 text-xs text-[#DC3B2E]">{data.error}</p>
      )}
      {data.loading && ["overview", "performance", "changes"].includes(page) ? (
        <p className="py-6 text-center text-xs text-[#5A6472]">Loading profile…</p>
      ) : (
        <div key={`${id}-${page}`} className="bp-fade-up">
          {page === "overview" && <Overview data={data} mine={mine} inToday={here} />}
          {page === "details" && <Details person={person} data={data} mine={mine} onEdit={openEdit} />}
          {page === "details" && mine && (
            <div className={`${card} mt-3`}>
              <CardTitle icon={Briefcase}>Account and assigned shops</CardTitle>
              <p className="break-all text-xs text-[#5A6472]">{account.email}</p>
              {account.shops.map((s, i) => (
                <div key={i} className="flex justify-between border-t border-[#DEE3E9] py-2 text-xs">
                  <span className="font-bold text-[#1B2430]">{s.shops?.name || "Shop"}</span>
                  <span className="capitalize text-[#5A6472]">{s.role}</span>
                </div>
              ))}
            </div>
          )}
          {page === "performance" && <PerformancePage data={data} />}
          {page === "changes" && <ChangesPage events={data.events} canSee={mine} />}
          {page === "team" && <TeamPage people={people} inToday={inToday} me={userId} onOpen={open} onMessage={onMessage} />}
        </div>
      )}

      {msg && !editing && <p className="text-xs text-[#5A6472]">{msg}</p>}
      {editing && <EditSheet form={form} setForm={setForm} onSave={save} onClose={() => setEditing(false)} saving={saving} msg={msg} />}
    </div>
  );
}
