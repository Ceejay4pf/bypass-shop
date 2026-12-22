import React, { useEffect, useRef, useState } from "react";
import { Bell, ShieldCheck, UserCheck, X } from "lucide-react";
import { supabase } from "./lib/supabase.js";

/* Top-right profile: photo, name, a badge with the number of updates, and a panel
   with a one-tap KRA connection check. Change TEST_PIN to any valid KRA PIN. */
const TEST_PIN = "A020271461I";

export default function TopProfile({ user, admin, count = 0, onGo }) {
  const [open, setOpen] = useState(false);
  const [photoOk, setPhotoOk] = useState(true);
  const [pin, setPin] = useState("");
  const [kra, setKra] = useState({ state: "idle", text: "Not checked yet" });
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const checkKra = async () => {
    setKra({ state: "busy", text: "Checking with KRA…" });
    const { data, error } = await supabase.functions.invoke("kra-pin", { body: { pin: (pin.trim().toUpperCase() || TEST_PIN) } });
    if (!error && data?.name) setKra({ state: "ok", text: `Connected. That PIN is registered to ${data.name}.` });
    else setKra({ state: "bad", text: data?.error || "Could not reach the KRA check. Look at the keys in Supabase." });
  };

  const initial = (user || "?").trim().charAt(0).toUpperCase();
  const tone = { idle: "text-[#5A6472]", busy: "text-[#5A6472]", ok: "text-[#1F7A4D]", bad: "text-[#B3261E]" }[kra.state];

  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full pl-1 pr-1 sm:pr-3 py-1 hover:bg-[#EEF2F6]"
        aria-label="Open my profile and updates" aria-expanded={open}>
        <span className="relative">
          {photoOk ? (
            <img src="/profile.jpg" alt="" width={36} height={36} onError={() => setPhotoOk(false)}
              className="h-9 w-9 rounded-full object-cover border border-[#DEE3E9]" />
          ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2563EB] text-sm font-bold text-white">{initial}</span>
          )}
          {count > 0 && (
            <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-[#B3261E] px-1 text-center text-[10px] font-bold leading-[18px] text-white">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </span>
        <span className="hidden sm:block text-left leading-tight">
          <span className="block text-sm font-semibold text-[#1B2430]">{user}</span>
          <span className="block text-[10px] font-bold text-[#5A6472]">{admin ? "Admin" : "Staff"}</span>
        </span>
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-30 w-72 rounded-md border border-[#DEE3E9] bg-white p-3 shadow-lg text-sm text-[#1B2430]">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-bold">{user}</span>
            <button onClick={() => setOpen(false)} aria-label="Close" className="text-[#5A6472]"><X size={16} /></button>
          </div>
          <div className="mb-3 rounded-md bg-[#EEF2F6] p-2 text-xs">
            <div className="flex items-center gap-1.5 font-bold"><ShieldCheck size={14} /> KRA PIN lookup</div>
            <p className={`mt-1 ${tone}`}>{kra.text}</p>
            <input value={pin} onChange={(e) => setPin(e.target.value)} placeholder={`PIN to check (blank = ${TEST_PIN})`}
              className="mt-2 w-full rounded-md border border-[#DEE3E9] bg-white px-2 py-1.5 text-xs" />
            <button onClick={checkKra} disabled={kra.state === "busy"}
              className="mt-2 rounded-md bg-[#2563EB] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">Check KRA now</button>
          </div>
          <div className="flex flex-col gap-1">
            {admin && (
              <button onClick={() => { setOpen(false); onGo("notify"); }} className="flex items-center justify-between rounded-md px-2 py-2 text-left hover:bg-[#EEF2F6]">
                <span className="flex items-center gap-2"><Bell size={15} /> Updates</span>
                <span className="text-xs font-bold text-[#5A6472]">{count} total</span>
              </button>
            )}
            <button onClick={() => { setOpen(false); onGo("me"); }} className="flex items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-[#EEF2F6]">
              <UserCheck size={15} /> My profile
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
