/* ---------------------------------------------------------
   IN-APP DIALOGS — replaces the browser's prompt(), confirm() and alert().

   Why: the browser pop-ups show the site address, can't be styled, are sometimes
   blocked inside an installed phone app, and prompt() hands back raw text — a typo
   like "abc" or "" silently did nothing, and "100" instead of "10" went straight
   through. These are checked, say exactly what is about to happen, and match the
   rest of the app.

   Use them like the old ones, but with await:

     if (!(await askConfirm({ title: "Delete this?", message: "…", danger: true }))) return;
     const n = await askNumber({ title: "Add stock", initial: 1, max: 999 });   // number | null
     const name = await askText({ title: "Rename", initial: current });         // string | null
     showError({ title: "Could not save", message: e.message, hint: "run x.sql" });

   Mount <DialogHost /> ONCE (src/main.jsx). Nothing else to wire up.
--------------------------------------------------------- */
import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Minus, Plus, Trash2, Check } from "lucide-react";

/* ---------- tiny queue: one dialog at a time, the rest wait their turn ---------- */
let queue = [];
let current = null;
let listener = null;
let seq = 0;

const pump = () => {
  if (current || !queue.length) return;
  current = queue.shift();
  listener && listener(current);
};

const open = (spec) =>
  new Promise((resolve) => {
    queue.push({ ...spec, resolve, id: ++seq });
    pump();
  });

const close = (value) => {
  const c = current;
  current = null;
  listener && listener(null);
  c && c.resolve(value);
  pump();
};

/* ---------- public API ---------- */
export const askConfirm = ({
  title = "Are you sure?",
  message = "",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
} = {}) =>
  open({ kind: "confirm", title, message, confirmLabel, cancelLabel, danger }).then(Boolean);

export const askNumber = ({
  title = "How many?",
  message = "",
  label = "Quantity",
  initial = 1,
  min = 1,
  max = 9999,
  step = 1,
  quick = [1, 5, 10, 20],
  confirmLabel = "Confirm",
  /* Optional: (n) => string, shown live under the box — "= 120 units in total". */
  preview = null,
  /* Past this the sheet asks "are you sure that's right?" before accepting. */
  warnAbove = 100,
} = {}) =>
  open({
    kind: "number", title, message, label, initial, min, max, step, quick,
    confirmLabel, preview, warnAbove,
  });

export const askText = ({
  title = "Enter a value",
  message = "",
  label = "",
  initial = "",
  placeholder = "",
  confirmLabel = "Save",
  required = true,
} = {}) =>
  open({ kind: "text", title, message, label, initial, placeholder, confirmLabel, required });

/* An error that stays until dismissed, shows the real reason, and keeps the setup
   hint (e.g. "run supabase/quotes.sql") as a clearly-marked second line. */
export const showError = ({ title = "Something went wrong", message = "", hint = "" } = {}) =>
  open({ kind: "error", title, message: String(message || ""), hint });

/* ---------- the host ---------- */
export function DialogHost() {
  const [spec, setSpec] = useState(null);

  useEffect(() => {
    listener = setSpec;
    // A dialog opened before the host mounted.
    if (current) setSpec(current);
    return () => { listener = null; };
  }, []);

  if (!spec) return null;
  return <Sheet key={spec.id} spec={spec} />;
}

const btnGhost =
  "flex-1 border border-[#DEE3E9] rounded-md py-3 font-semibold uppercase text-sm tracking-wide text-[#5A6472] disabled:opacity-50";
const inputBase =
  "w-full border border-[#DEE3E9] rounded-md px-3 py-3 text-[#1B2430] bg-white focus:outline-none focus:border-[#2563EB]";

function Sheet({ spec }) {
  const { kind } = spec;
  const cancelValue = kind === "confirm" ? false : kind === "error" ? undefined : null;

  // Escape cancels; the page behind doesn't scroll while a sheet is up.
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") close(cancelValue); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [cancelValue]);

  const accent = spec.danger || kind === "error" ? "#DC3B2E" : "#2563EB";

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => close(cancelValue)}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full sm:max-w-sm bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl bp-pop max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-[#DEE3E9]">
          <div
            className="text-[11px] font-bold tracking-[0.2em] uppercase mb-1 flex items-center gap-1.5"
            style={{ color: accent }}
          >
            {kind === "error" && <AlertTriangle size={13} />}
            {kind === "error" ? "Couldn't do that" : spec.danger ? "Please confirm" : "MotorMate"}
          </div>
          <div className="font-bold text-[#1B2430] leading-snug">{spec.title}</div>
          {spec.message && kind !== "error" && (
            <div className="text-sm text-[#5A6472] mt-1 leading-snug">{spec.message}</div>
          )}
        </div>

        <div className="p-4">
          {kind === "confirm" && <ConfirmBody spec={spec} />}
          {kind === "number" && <NumberBody spec={spec} />}
          {kind === "text" && <TextBody spec={spec} />}
          {kind === "error" && <ErrorBody spec={spec} />}
        </div>
      </div>
    </div>
  );
}

function ConfirmBody({ spec }) {
  const ref = useRef(null);
  useEffect(() => { ref.current && ref.current.focus(); }, []);
  return (
    <div className="flex gap-3">
      <button onClick={() => close(false)} className={btnGhost}>{spec.cancelLabel}</button>
      <button
        ref={ref}
        onClick={() => close(true)}
        className={`flex-1 text-white font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 ${
          spec.danger ? "bg-[#DC3B2E]" : "bg-[#2563EB]"
        }`}
      >
        {spec.danger ? <Trash2 size={16} /> : <Check size={16} />} {spec.confirmLabel}
      </button>
    </div>
  );
}

function NumberBody({ spec }) {
  const { min, max, step, quick, warnAbove, preview } = spec;
  const [raw, setRaw] = useState(String(spec.initial));
  const [err, setErr] = useState("");
  const [sure, setSure] = useState(false); // asked "are you sure?" for a big number
  const inputRef = useRef(null);

  useEffect(() => {
    if (inputRef.current) { inputRef.current.focus(); inputRef.current.select(); }
  }, []);

  const n = Number(raw);
  const valid = raw.trim() !== "" && Number.isFinite(n) && Number.isInteger(n) && n >= min && n <= max;
  const big = valid && warnAbove && n > warnAbove;

  const set = (v) => { setRaw(String(v)); setErr(""); setSure(false); };
  const bump = (d) => set(Math.min(max, Math.max(min, (Number.isFinite(n) ? n : 0) + d)));

  const go = () => {
    if (!valid) {
      setErr(
        raw.trim() === "" || !Number.isFinite(n)
          ? "Type a number."
          : !Number.isInteger(n)
          ? "Whole numbers only."
          : `Enter a number from ${min} to ${max}.`
      );
      return;
    }
    if (big && !sure) { setSure(true); return; }
    close(n);
  };

  return (
    <>
      {spec.label && (
        <div className="text-[11px] font-bold tracking-wide uppercase text-[#5A6472] mb-1.5">{spec.label}</div>
      )}
      <div className="flex items-center gap-2 mb-2">
        <button
          onClick={() => bump(-step)}
          disabled={valid && n <= min}
          className="w-12 h-12 rounded-md border border-[#DEE3E9] text-[#1B2430] flex items-center justify-center disabled:opacity-40"
          aria-label="Less"
        >
          <Minus size={18} />
        </button>
        <input
          ref={inputRef}
          value={raw}
          onChange={(e) => { setRaw(e.target.value.replace(/[^\d.-]/g, "")); setErr(""); setSure(false); }}
          onKeyDown={(e) => { if (e.key === "Enter") go(); }}
          inputMode="numeric"
          className={`${inputBase} text-center text-xl font-bold`}
        />
        <button
          onClick={() => bump(step)}
          disabled={valid && n >= max}
          className="w-12 h-12 rounded-md border border-[#DEE3E9] text-[#1B2430] flex items-center justify-center disabled:opacity-40"
          aria-label="More"
        >
          <Plus size={18} />
        </button>
      </div>

      {quick && quick.length > 0 && (
        <div className="flex gap-1.5 mb-3">
          {quick.filter((q) => q >= min && q <= max).map((q) => (
            <button
              key={q}
              onClick={() => set(q)}
              className={`flex-1 text-sm font-semibold rounded-md border py-1.5 ${
                valid && n === q
                  ? "border-[#2563EB] bg-[#2563EB0F] text-[#2563EB]"
                  : "border-[#DEE3E9] text-[#5A6472]"
              }`}
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {valid && typeof preview === "function" && (
        <div className="text-xs text-[#5A6472] bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-2.5 mb-3">
          {preview(n)}
        </div>
      )}

      {sure && big && (
        <div className="text-sm text-[#B45309] bg-[#FEF3C7] border border-[#FCD34D] rounded-md p-2.5 mb-3 flex items-start gap-1.5">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span><b>{n}</b> is a big number. Tap Confirm again only if that's right.</span>
        </div>
      )}

      {err && (
        <div className="text-[#DC3B2E] text-sm mb-3 flex items-center gap-1.5">
          <AlertTriangle size={14} /> {err}
        </div>
      )}

      <div className="flex gap-3">
        <button onClick={() => close(null)} className={btnGhost}>Cancel</button>
        <button
          onClick={go}
          className="flex-1 bg-[#15926A] text-white font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2"
        >
          <Check size={16} /> {spec.confirmLabel}
        </button>
      </div>
    </>
  );
}

function TextBody({ spec }) {
  const [val, setVal] = useState(spec.initial || "");
  const [err, setErr] = useState("");
  const ref = useRef(null);
  useEffect(() => { if (ref.current) { ref.current.focus(); ref.current.select(); } }, []);

  const go = () => {
    const v = val.trim();
    if (spec.required && !v) { setErr("This can't be empty."); return; }
    close(v);
  };

  return (
    <>
      {spec.label && (
        <div className="text-[11px] font-bold tracking-wide uppercase text-[#5A6472] mb-1.5">{spec.label}</div>
      )}
      <input
        ref={ref}
        value={val}
        onChange={(e) => { setVal(e.target.value); setErr(""); }}
        onKeyDown={(e) => { if (e.key === "Enter") go(); }}
        placeholder={spec.placeholder}
        className={`${inputBase} mb-3`}
      />
      {err && (
        <div className="text-[#DC3B2E] text-sm mb-3 flex items-center gap-1.5">
          <AlertTriangle size={14} /> {err}
        </div>
      )}
      <div className="flex gap-3">
        <button onClick={() => close(null)} className={btnGhost}>Cancel</button>
        <button
          onClick={go}
          className="flex-1 bg-[#2563EB] text-white font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2"
        >
          <Check size={16} /> {spec.confirmLabel}
        </button>
      </div>
    </>
  );
}

function ErrorBody({ spec }) {
  const ref = useRef(null);
  useEffect(() => { ref.current && ref.current.focus(); }, []);
  return (
    <>
      {spec.message && (
        <div className="text-sm text-[#1B2430] mb-3 leading-snug break-words">{spec.message}</div>
      )}
      {spec.hint && (
        <div className="text-xs text-[#5A6472] bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3 mb-3 leading-snug">
          <b>If this keeps happening:</b> {spec.hint}
        </div>
      )}
      <button
        ref={ref}
        onClick={() => close(undefined)}
        className="w-full bg-[#1B2430] text-white font-bold uppercase tracking-wide rounded-md py-3"
      >
        OK
      </button>
    </>
  );
}

export const __dialogsBusy = () => Boolean(current) || queue.length > 0; // for tests
