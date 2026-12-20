/* The data behind a staff profile and the two pages that are built from it: how often
   they were in, what they contributed, a Gantt-style view of their working days, and
   the changes they made. Everything is read from records the app already keeps: the
   sales register, the activity feed and the attendance table. Nothing is written here. */
import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase.js";
import * as api from "./lib/api.js";
import { KINDS, toEvents, tally, buildGantt, axisRange, dayKey } from "./lib/staffActivity.js";
import { attendanceRate, rateLabel } from "./lib/staffProfile.js";

export const kes = (n) => `KES ${Math.round(Number(n) || 0).toLocaleString()}`;
const RANGES = [["7", "7 days"], ["14", "14 days"], ["30", "30 days"]];
const KIND_ORDER = ["sale", "stock", "new_item", "edit", "delete"];

/* Kept for anything that still imports it. */
export function Pill({ children, tone = "#2563EB" }) {
  return (
    <span className="mb-2 inline-block rounded-full px-3 py-1 text-[11px] font-extrabold text-white" style={{ background: tone }}>
      {children}
    </span>
  );
}

export function CardTitle({ children, right, icon: Icon, tone = "#2563EB" }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#1B2430]">
        {Icon ? (
          <span className="flex h-7 w-7 items-center justify-center rounded-full text-white" style={{ background: tone }}><Icon size={14} /></span>
        ) : null}
        {children}
      </h3>
      {right}
    </div>
  );
}

/* A progress ring with the figure inside it, as on the reference's performance card. */
export function Ring({ pct, size = 116, stroke = 10, label, color = "#2563EB" }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const shown = Math.max(0, Math.min(100, pct));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${shown} percent ${label || ""}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-[#EEF2F6]" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={color} strokeLinecap="round"
          strokeDasharray={`${(c * shown) / 100} ${c}`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-2xl font-extrabold tabular-nums text-[#1B2430]">{shown}<span className="text-sm">%</span></div>
        {label ? <div className="text-[11px] font-bold" style={{ color }}>{label}</div> : null}
      </div>
    </div>
  );
}

/* One load for every page of the profile. `name` is the account name sales are
   recorded under; `userId` is who the attendance rows belong to. */
export function useStaffData(userId, name) {
  const [state, setState] = useState({ loading: true, error: "", events: [], sales: [], present: [] });
  useEffect(() => {
    let live = true;
    setState({ loading: true, error: "", events: [], sales: [], present: [] });
    if (!name) { setState({ loading: false, error: "", events: [], sales: [], present: [] }); return undefined; }
    Promise.all([
      api.fetchSalesBy(name, 1000),
      api.fetchActivityBy(name, 1000),
      supabase.from("attendance").select("day").eq("user_id", userId).order("day", { ascending: false }).limit(400),
    ]).then(([sales, activity, att]) => {
      if (!live) return;
      setState({ loading: false, error: "", sales, events: toEvents({ sales, activity }), present: (att.data || []).map((r) => r.day) });
    }).catch((e) => live && setState({ loading: false, error: e.message || String(e), events: [], sales: [], present: [] }));
    return () => { live = false; };
  }, [userId, name]);
  return state;
}

export function PerformancePage({ data }) {
  const [days, setDays] = useState("14");
  const { events, present } = data;
  const span = Number(days);
  const today = dayKey(new Date());
  const cutoff = useMemo(() => dayKey(new Date(Date.now() - (span - 1) * 864e5)), [span]);
  const inRange = useMemo(() => events.filter((e) => dayKey(e.ts) >= cutoff), [events, cutoff]);
  const t = useMemo(() => tally(inRange), [inRange]);
  const rows = useMemo(() => buildGantt(events, { days: span }), [events, span]);
  const [lo, hi] = useMemo(() => axisRange(rows), [rows]);
  const topCount = Math.max(1, ...KIND_ORDER.map((k) => t[k]));
  const daysIn = present.filter((d) => d >= cutoff).length;
  const pct = attendanceRate(present, cutoff, today);
  const at = (h) => `${((h - lo) / (hi - lo)) * 100}%`;
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((h) => (h - lo) % 2 === 0);
  const card = "rounded-2xl border border-[#DEE3E9] bg-[#FFFFFF] p-4";

  return (
    <div className="space-y-3">
      <div className="flex gap-1.5">
        {RANGES.map(([k, label]) => (
          <button key={k} onClick={() => setDays(k)}
            className={`rounded-full border px-3 py-1 text-xs font-bold ${days === k ? "border-[#2563EB] bg-[#2563EB] text-white" : "border-[#DEE3E9] bg-[#FFFFFF] text-[#5A6472]"}`}>{label}</button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className={`${card} flex items-center gap-4`}>
          <Ring pct={pct} label={rateLabel(pct)} />
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-[#1B2430]">Attendance</div>
            <p className="mt-1 text-xs text-[#5A6472]">Signed in on {daysIn} day{daysIn === 1 ? "" : "s"} in the last {span}. Sundays, when the shop is closed, are not counted.</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[["Sales", t.sale, kes(t.revenue)], ["Stock adds", t.stock + t.new_item, "stock and new items"], ["Edits", t.edit + t.delete, "edits and deletions"]].map(([l, v, sub]) => (
            <div key={l} className="rounded-2xl border border-[#DEE3E9] bg-[#FFFFFF] p-3">
              <div className="text-[11px] font-bold text-[#5A6472]">{l}</div>
              <div className="text-xl font-extrabold tabular-nums text-[#1B2430]">{v}</div>
              <div className="text-[10px] leading-tight text-[#5A6472]">{sub}</div>
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <CardTitle>Contributions</CardTitle>
        <div className="space-y-2.5">
          {KIND_ORDER.map((k) => (
            <div key={k} className="flex items-center gap-2">
              <span className="w-24 shrink-0 text-xs text-[#5A6472]">{KINDS[k].label}</span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#EEF2F6]">
                <div className="h-full rounded-full" style={{ width: `${(t[k] / topCount) * 100}%`, background: KINDS[k].color }} />
              </div>
              <span className="w-8 shrink-0 text-right text-xs font-bold tabular-nums text-[#1B2430]">{t[k]}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <CardTitle>Working days</CardTitle>
        <div className="mb-2 flex flex-wrap gap-x-3 gap-y-1">
          {KIND_ORDER.map((k) => (
            <span key={k} className="flex items-center gap-1 text-[10px] text-[#5A6472]">
              <i className="inline-block h-2 w-2 rounded-full" style={{ background: KINDS[k].color }} />{KINDS[k].label}
            </span>
          ))}
        </div>
        <div className="flex">
          <div className="w-20 shrink-0" />
          <div className="relative h-4 flex-1">
            {ticks.map((h) => (
              <span key={h} className="absolute -translate-x-1/2 text-[9px] text-[#5A6472]" style={{ left: at(h) }}>{h}:00</span>
            ))}
          </div>
        </div>
        <div className="space-y-1">
          {rows.map((r) => (
            <div key={r.day} className="flex items-center">
              <div className="w-20 shrink-0 truncate pr-2 text-[10px] text-[#5A6472]">{r.label}</div>
              <div className="relative h-5 flex-1 rounded bg-[#EEF2F6]">
                {r.start != null && (
                  <div className="absolute top-1.5 h-2 rounded bg-[#2563EB]/25"
                    style={{ left: at(r.start), width: `max(6px, calc(${at(r.end)} - ${at(r.start)}))` }} />
                )}
                {r.dots.map((d, i) => (
                  <i key={i} className="absolute top-1 h-3 w-1.5 rounded-sm" style={{ left: at(d.h), background: KINDS[d.kind].color, opacity: 0.9 }} />
                ))}
                {r.count > 0 && <span className="absolute right-1 top-0.5 text-[9px] font-bold text-[#5A6472]">{r.count}</span>}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[10px] text-[#5A6472]">Each bar runs from the first action of the day to the last. A day with no bar had no recorded activity.</p>
      </div>
    </div>
  );
}

export function ChangesPage({ events, canSee }) {
  const [kind, setKind] = useState("all");
  const [limit, setLimit] = useState(30);
  if (!canSee) {
    return (
      <div className="rounded-2xl border border-[#DEE3E9] bg-[#FFFFFF] p-4 text-sm text-[#5A6472]">
        The full list of changes is visible to the person themselves.
      </div>
    );
  }
  const list = events.filter((e) => kind === "all" || e.kind === kind);
  const shown = list.slice(0, limit);
  let lastDay = "";
  return (
    <div className="space-y-3">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[["all", "All"], ...KIND_ORDER.map((k) => [k, KINDS[k].label])].map(([k, label]) => (
          <button key={k} onClick={() => { setKind(k); setLimit(30); }}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold ${kind === k ? "border-[#2563EB] bg-[#2563EB] text-white" : "border-[#DEE3E9] bg-[#FFFFFF] text-[#5A6472]"}`}>{label}</button>
        ))}
      </div>
      <div className="rounded-2xl border border-[#DEE3E9] bg-[#FFFFFF] p-4">
        <CardTitle right={<span className="text-xs font-bold text-[#5A6472]">{list.length}</span>}>Changes made</CardTitle>
        {list.length === 0 ? <p className="text-xs text-[#5A6472]">Nothing recorded yet.</p> : (
          <ul>
            {shown.map((e, i) => {
              const k = dayKey(e.ts);
              const head = k !== lastDay;
              lastDay = k;
              return (
                <li key={i}>
                  {head && (
                    <div className="mb-1 mt-3 text-[11px] font-bold text-[#5A6472] first:mt-0">
                      {new Date(e.ts).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "Africa/Nairobi" })}
                    </div>
                  )}
                  <div className="flex items-start gap-2.5 border-l-2 py-1.5 pl-3" style={{ borderColor: KINDS[e.kind].color }}>
                    <span className="min-w-0 flex-1 text-xs text-[#1B2430]">{e.text}</span>
                    <time className="shrink-0 text-[10px] text-[#5A6472]">
                      {new Date(e.ts).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Nairobi" })}
                    </time>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {list.length > limit && (
          <button onClick={() => setLimit(limit + 50)} className="mt-3 text-xs font-bold text-[#2563EB]">Show more</button>
        )}
      </div>
    </div>
  );
}
