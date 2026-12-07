/* A thin bar that only appears when it has something to say:
   - no signal            -> sales are being kept on this phone
   - signal, sales waiting -> they are being sent (with a Send now button)
   - a sale the database refused -> say which, and let the person remove it
   Silent otherwise, so a shop with signal never sees it. */
import React, { useState } from "react";
import { WifiOff, RefreshCw, AlertTriangle, X } from "lucide-react";
import { useOfflineQueue, removeSale, retryFailed } from "./lib/offlineQueue.js";

export default function OfflineBar({ onSyncNow }) {
  const { rows, online } = useOfflineQueue(React);
  const [busy, setBusy] = useState(false);
  const waiting = rows.filter((r) => !r.failed);
  const failed = rows.filter((r) => r.failed);

  if (online && !waiting.length && !failed.length) return null;

  const send = async () => {
    setBusy(true);
    try { await onSyncNow?.(); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-1">
      {(!online || waiting.length > 0) && (
        <div className={`px-4 py-2 text-[12px] font-semibold flex items-center gap-2 ${
          online ? "bg-[#EEF2F6] text-[#1B2430] border-b border-[#DEE3E9]" : "bg-[#FEF3C7] text-[#92400E] border-b border-[#F59E0B66]"}`}>
          {online ? <RefreshCw size={14} className={busy ? "animate-spin" : ""} /> : <WifiOff size={14} />}
          <span className="flex-1">
            {!online
              ? `No signal — sales are saved on this phone and will send by themselves${waiting.length ? ` (${waiting.length} waiting)` : ""}.`
              : `${waiting.length} sale${waiting.length === 1 ? "" : "s"} waiting to send.`}
          </span>
          {online && (
            <button onClick={send} disabled={busy} className="underline disabled:opacity-50">
              {busy ? "Sending…" : "Send now"}
            </button>
          )}
        </div>
      )}
      {failed.map((r) => (
        <div key={r.ref} className="px-4 py-2 text-[12px] bg-[#FBEAE8] text-[#DC3B2E] border-b border-[#DC3B2E44] flex items-start gap-2">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span className="flex-1">
            Not accepted: {r.qty} × {r.name || r.code} — {r.error}
          </span>
          <button onClick={() => retryFailed(r.ref)} className="underline">Retry</button>
          <button onClick={() => removeSale(r.ref)} aria-label="Remove" className="p-0.5"><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}
