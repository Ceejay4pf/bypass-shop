import React, { useEffect, useRef, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { findBuyers } from "./lib/api.js";

/* Customer's KRA PIN on a VAT receipt, searched by name or PIN. Names come only
   from KRA (directly, or saved on an earlier receipt), never typed by hand. */
const PIN = /^[AP]\d{9}[A-Z]$/;

export default function BuyerPin({ value, onChange, onPick, inputCls }) {
  const q = value.q || "";
  const [matches, setMatches] = useState([]);
  const latest = useRef("");

  useEffect(() => {
    const term = q.trim();
    latest.current = term;
    setMatches([]);
    if (value.pin || term.length < 3) return;
    const live = () => latest.current === term;
    const pick = (pin, name, status) => {
      onChange({ q: term, pin, name, note: `${name} · ${pin}${status ? ` (${status})` : ""}` });
      onPick?.(name);
    };
    const t = setTimeout(async () => {
      const saved = await findBuyers(term).catch(() => []);
      if (!live()) return;
      const pin = term.toUpperCase().replace(/\s/g, "");
      if (!PIN.test(pin)) return setMatches(saved);
      const hit = saved.find((s) => s.pin === pin);
      if (hit) return pick(hit.pin, hit.name);
      onChange({ q: term, pin: "", name: "", note: "Checking with KRA…" });
      const { data, error } = await supabase.functions.invoke("kra-pin", { body: { pin } });
      if (!live()) return;
      if (error || !data?.name) return onChange({ q: term, pin: "", name: "", note: data?.error || "PIN check is not available." });
      pick(pin, data.name, data.status);
    }, 350);
    return () => clearTimeout(t);
  }, [q, value.pin]);

  return (
    <div className="mb-3">
      <label className="block text-xs font-bold text-[#5A6472]">
        Customer's KRA PIN (optional)
        <input className={inputCls} value={q} placeholder="Search by name or PIN" autoCapitalize="characters" autoCorrect="off"
          onChange={(e) => onChange({ q: e.target.value, pin: "", name: "", note: "" })} />
      </label>
      {!value.pin && matches.map((m) => (
        <button type="button" key={m.pin} className="block w-full text-left text-sm border border-[#DEE3E9] rounded-md px-3 py-2.5 mt-1"
          onClick={() => { onChange({ q: m.name, pin: m.pin, name: m.name, note: `${m.name} · ${m.pin}` }); onPick?.(m.name); }}>
          <b>{m.name}</b> · {m.pin}
        </button>
      ))}
      {value.note && <div className="mt-1 text-xs text-[#5A6472]">{value.note}</div>}
    </div>
  );
}
