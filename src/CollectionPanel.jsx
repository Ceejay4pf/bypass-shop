/* ---------------------------------------------------------
   JASPARE AUTO — receipt collection panel

   Two optional things under a receipt:
     1. A delivery / transport charge, kept on its own line.
     2. A collection acknowledgement: who received the goods, and — only if the
        customer is willing — their signature.

   Nothing on this panel blocks saving a receipt except a status of "Signed"
   with no signature in it, because that would put a claim on paper that is not
   true. Pending, Declined and Not requested always save.
--------------------------------------------------------- */
import React, { useEffect, useRef, useState } from "react";
import { Eraser, Upload, PenLine } from "lucide-react";
import { Field, inputCls } from "./ui.jsx";
import {
  STATUS_LABEL, METHOD_LABEL, PAYER_LABEL, SOURCE_LABEL,
  COLLECTION_STATUSES, COLLECTION_METHODS, FEE_PAYERS,
  MAX_SIGNATURE_CHARS, isSafeSignature,
} from "./lib/receiptCollection.js";

const PAD_W = 560;
const PAD_H = 180;

/* A phone photo is megabytes. A signature needs a few hundred pixels. Redrawn
   onto a white canvas and stored as a small PNG so the receipt row stays light. */
function imageFileToSignature(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(png|jpe?g|webp)$/i.test(file.type)) return reject(new Error("Choose a PNG, JPG or WEBP picture."));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, PAD_W / img.width, PAD_H / img.height);
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const g = c.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL("image/png");
      if (out.length > MAX_SIGNATURE_CHARS) return reject(new Error("That picture is too detailed. Crop it closer to the signature and try again."));
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That picture could not be read.")); };
    img.src = url;
  });
}

function SignaturePad({ onDone }) {
  const ref = useRef(null);
  const drawing = useRef(false);
  const [inked, setInked] = useState(false);

  useEffect(() => {
    const c = ref.current;
    const g = c.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.lineWidth = 3; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#111";
  }, []);

  const pos = (e) => {
    const r = ref.current.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * PAD_W, y: ((e.clientY - r.top) / r.height) * PAD_H };
  };
  const down = (e) => {
    e.preventDefault();
    ref.current.setPointerCapture?.(e.pointerId);
    drawing.current = true;
    const g = ref.current.getContext("2d"); const p = pos(e);
    g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + 0.1, p.y + 0.1); g.stroke();
    setInked(true);
  };
  const move = (e) => {
    if (!drawing.current) return;
    e.preventDefault();
    const g = ref.current.getContext("2d"); const p = pos(e);
    g.lineTo(p.x, p.y); g.stroke();
  };
  const up = () => { drawing.current = false; };
  const clear = () => {
    const c = ref.current; const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    setInked(false); onDone("");
  };
  const keep = () => { if (inked) onDone(ref.current.toDataURL("image/png")); };

  return (
    <div>
      <canvas
        ref={ref} width={PAD_W} height={PAD_H}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} onPointerCancel={up}
        className="w-full rounded-md border border-dashed border-[#9AA5B1] bg-white"
        style={{ touchAction: "none", height: 140 }}
        aria-label="Signature area"
      />
      <div className="flex gap-2 mt-2">
        <button type="button" onClick={clear} className="flex-1 border border-[#DEE3E9] rounded-md py-2 text-sm font-semibold text-[#5A6472] flex items-center justify-center gap-1.5">
          <Eraser size={14} /> Clear
        </button>
        <button type="button" onClick={keep} disabled={!inked} className="flex-1 bg-[#2563EB] text-white rounded-md py-2 text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-40">
          <PenLine size={14} /> Use this signature
        </button>
      </div>
    </div>
  );
}

/* value / onChange: the object from emptyCollection(). */
export default function CollectionPanel({ value, onChange, isDelivery = false }) {
  const v = value;
  const set = (patch) => onChange({ ...v, ...patch });
  const [mode, setMode] = useState("touch"); // touch | upload | whatsapp
  const [err, setErr] = useState("");
  const status = v.collectionStatus;

  const setStatus = (s) => {
    set({
      collectionStatus: s,
      collectionAt: s === "signed" || s === "declined" ? v.collectionAt || Date.now() : 0,
      ...(s === "signed" ? {} : { collectionSignature: "", collectionSignatureSource: "" }),
    });
    setErr("");
  };

  const gotSignature = (dataUrl, source) =>
    set({ collectionSignature: dataUrl, collectionSignatureSource: dataUrl ? source : "", collectionAt: dataUrl ? Date.now() : v.collectionAt });

  const onFile = async (e, source) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try { gotSignature(await imageFileToSignature(f), source); setErr(""); }
    catch (x) { setErr(x.message || String(x)); }
  };

  return (
    <div className="mt-4 rounded-md border border-[#DEE3E9] bg-[#F7F9FB] p-3">
      <div className="text-xs font-bold uppercase tracking-wide text-[#5A6472] mb-2">Delivery and collection (optional)</div>

      {!isDelivery && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Delivery charge (KES)" hint="Shown on its own line. Never added to item prices.">
            <input type="number" min="0" inputMode="numeric" value={v.deliveryFee} onChange={(e) => set({ deliveryFee: e.target.value })} placeholder="0" className={inputCls} />
          </Field>
          <Field label="Who pays it">
            <select value={v.deliveryFeePayer} onChange={(e) => set({ deliveryFeePayer: e.target.value })} className={inputCls}>
              <option value="">—</option>
              {FEE_PAYERS.map((p) => <option key={p} value={p}>{PAYER_LABEL[p]}</option>)}
            </select>
          </Field>
        </div>
      )}

      <Field label="Customer signature">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
          {COLLECTION_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
      </Field>

      {status !== "not_requested" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="How goods were handed over">
              <select value={v.collectionMethod} onChange={(e) => set({ collectionMethod: e.target.value })} className={inputCls}>
                <option value="">—</option>
                {COLLECTION_METHODS.map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
              </select>
            </Field>
            <Field label="Received by (name)">
              <input value={v.recipientName} onChange={(e) => set({ recipientName: e.target.value })} placeholder="Person who took the goods" className={inputCls} />
            </Field>
          </div>
          <Field label="Recipient phone">
            <input type="tel" value={v.recipientPhone} onChange={(e) => set({ recipientPhone: e.target.value })} placeholder="07…" className={inputCls} />
          </Field>
          <Field label="Note">
            <input value={v.collectionNote} onChange={(e) => set({ collectionNote: e.target.value })} placeholder="Anything worth recording" className={inputCls} />
          </Field>
        </>
      )}

      {status === "signed" && (
        <div className="mb-2">
          <div className="flex gap-1.5 mb-2">
            {[["touch", "Sign here"], ["upload", "Upload image"], ["whatsapp", "From WhatsApp"]].map(([k, label]) => (
              <button key={k} type="button" onClick={() => { setMode(k); setErr(""); }}
                className={`flex-1 rounded-md py-2 text-xs font-bold border ${mode === k ? "bg-[#2563EB] text-white border-[#2563EB]" : "bg-white text-[#5A6472] border-[#DEE3E9]"}`}>
                {label}
              </button>
            ))}
          </div>

          {mode === "touch" && <SignaturePad onDone={(d) => gotSignature(d, "touch")} />}

          {(mode === "upload" || mode === "whatsapp") && (
            <div>
              <p className="text-[11px] text-[#5A6472] mb-2">
                {mode === "whatsapp"
                  ? "Save the picture the customer sent on WhatsApp, then choose it here. It will be labelled as an image received on WhatsApp — not as a verified digital signature."
                  : "Choose a picture of the customer's signature. It will be labelled as a customer-supplied image."}
              </p>
              <label className="w-full border border-[#DEE3E9] bg-white rounded-md py-2.5 text-sm font-semibold text-[#2563EB] flex items-center justify-center gap-2 cursor-pointer">
                <Upload size={15} /> Choose picture
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onFile(e, mode)} />
              </label>
            </div>
          )}

          {isSafeSignature(v.collectionSignature) && (
            <div className="mt-2 rounded-md border border-[#15926A] bg-white p-2">
              <img src={v.collectionSignature} alt="Captured signature" style={{ maxHeight: 80, maxWidth: "100%" }} />
              <div className="text-[11px] text-[#15926A] font-semibold mt-1">
                Captured · {SOURCE_LABEL[v.collectionSignatureSource] || "signature"}
              </div>
            </div>
          )}
        </div>
      )}

      {status === "declined" && (
        <p className="text-[11px] text-[#5A6472]">The receipt will say the customer declined to sign. The sale is unaffected.</p>
      )}
      {err && <p className="text-xs text-[#DC3B2E] font-semibold mt-1">{err}</p>}
    </div>
  );
}
