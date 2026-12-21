/* The "Phone alerts" row in the menu. */
import React, { useEffect, useState } from "react";
import { BellRing, BellOff } from "lucide-react";
import { currentPushStatus, enablePush, disablePush } from "./lib/push.js";

const NOTE = {
  unsupported: "On an iPhone: tap Share, then Add to Home Screen, and open the app from its icon. Then come back here.",
  nokey: "Not switched on for this site yet.",
  denied: "Blocked. Allow notifications for this app in the phone's Settings.",
};

export default function PushToggle() {
  const [status, setStatus] = useState("…");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { currentPushStatus().then(setStatus).catch(() => setStatus("unsupported")); }, []);

  const flip = async () => {
    setBusy(true); setMsg("");
    try {
      if (status === "on") await disablePush(); else await enablePush();
      setStatus(await currentPushStatus());
    } catch (e) { setMsg(e.message || String(e)); }
    setBusy(false);
  };
  const on = status === "on";
  const canTap = status === "on" || status === "off";
  return (
    <div className="px-3 py-2">
      <button
        onClick={flip}
        disabled={!canTap || busy}
        className="w-full flex items-center gap-2 rounded-md text-sm font-medium text-[#5A6472] hover:text-[#2563EB] disabled:opacity-60 text-left"
      >
        {on ? <BellRing size={17} className="text-[#2563EB]" /> : <BellOff size={17} />}
        {busy ? "Working…" : on ? "Phone alerts: ON (tap to turn off)" : "Turn on phone alerts"}
      </button>
      {NOTE[status] && <p className="text-[11px] text-[#5A6472] mt-1 leading-snug">{NOTE[status]}</p>}
      {msg && <p className="text-[11px] text-[#DC3B2E] mt-1 leading-snug">{msg}</p>}
    </div>
  );
}
