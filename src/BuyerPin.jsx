import React, { useEffect } from "react";
import { supabase } from "./lib/supabase.js";

/* Customer's KRA PIN on a VAT receipt. The name comes only from KRA, never typed. */
export default function BuyerPin({ value, onChange, inputCls }) {
  useEffect(() => {
    const pin = value.pin;
    if (!/^[AP]\d{9}[A-Z]$/.test(pin)) return;
    let live = true;
    onChange({ pin, name: "", note: "Checking with KRA…" });
    supabase.functions.invoke("kra-pin", { body: { pin } }).then(({ data, error }) => {
      if (!live) return;
      if (error || !data?.name) return onChange({ pin, name: "", note: data?.error || "PIN check is not available." });
      onChange({ pin, name: data.name, note: `Registered to ${data.name} (${data.status || "status unknown"})` });
    });
    return () => { live = false; };
  }, [value.pin]);
  return (
    <label className="block mt-3 text-xs font-bold text-[#5A6472]">
      Customer's KRA PIN
      <input className={inputCls} value={value.pin} maxLength={11} placeholder="e.g. P051234567A"
        onChange={(e) => onChange({ pin: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""), name: "", note: "" })} />
      {value.note && <span className="block mt-1 font-normal">{value.note}</span>}
    </label>
  );
}
