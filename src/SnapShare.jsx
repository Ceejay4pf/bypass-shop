/* A floating button that does two jobs for the counter.

   1. SNAP — takes a picture of the screen, finds the customer's number (the last one
      keyed in on any screen, editable), copies the picture, and opens that customer's
      WhatsApp chat. Long-press in the chat > Paste puts the picture there.
      Where the phone can share files, "Share picture" opens the phone's own share
      sheet with WhatsApp in it.
   2. CLIPS — a keyboard of your own: everything copied in the app, newest first, with
      pins. Tap a clip to type it into the box you were in; tap the pin to keep it. */
import React, { useEffect, useRef, useState, useCallback } from "react";
import { Camera, Clipboard, Pin, PinOff, X, Trash2, Loader2, Send, Share2, ClipboardPaste, Type, Check } from "lucide-react";
import {
  numberFromField, whatsappChatLink, normaliseClips, addClip, togglePin, removeClip,
  clearRecent, ordered, insertIntoField, LAST_PHONE_KEY,
} from "./lib/snapShare.js";

const KEY = "jaspare_clips_v1";
const LAST_PHONE = LAST_PHONE_KEY;

const load = () => { try { return normaliseClips(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { return []; } };
const store = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* full or private mode: the list still works this session */ } };

const isTextBox = (el) => el && el.tagName && /^(INPUT|TEXTAREA)$/.test(el.tagName) && !/^(checkbox|radio|button|submit|file|range|color)$/i.test(el.type || "");
const inside = (el) => !!el?.closest?.("[data-snap-ignore]");

export default function SnapShare() {
  const [clips, setClips] = useState(load);
  const [panel, setPanel] = useState(null);            // null | "snap" | "clips"
  const [phone, setPhone] = useState(() => { try { return localStorage.getItem(LAST_PHONE) || ""; } catch { return ""; } });
  const [shot, setShot] = useState(null);              // { blob, url }
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [typed, setTyped] = useState("");
  const lastBox = useRef(null);
  const clipsRef = useRef(clips);
  clipsRef.current = clips;

  const commit = useCallback((next) => { clipsRef.current = next; setClips(next); store(next); }, []);
  const remember = useCallback((text) => commit(addClip(clipsRef.current, text)), [commit]);

  /* Watch the app, once: the box you were typing in, the numbers you key, what you copy. */
  useEffect(() => {
    const onFocus = (e) => { if (isTextBox(e.target) && !inside(e.target)) lastBox.current = e.target; };
    const onInput = (e) => {
      if (inside(e.target)) return;
      const n = numberFromField(e.target);
      if (n) { setPhone(n); try { localStorage.setItem(LAST_PHONE, n); } catch { /* ignore */ } }
    };
    const onCopy = () => {
      const sel = String(window.getSelection?.() || "").trim();
      const el = document.activeElement;
      const fromBox = isTextBox(el) && el.selectionStart != null && el.selectionEnd > el.selectionStart
        ? el.value.slice(el.selectionStart, el.selectionEnd) : "";
      const text = (fromBox || sel).trim();
      if (text) remember(text);
    };
    document.addEventListener("focusin", onFocus, true);
    document.addEventListener("input", onInput, true);
    document.addEventListener("copy", onCopy, true);
    return () => {
      document.removeEventListener("focusin", onFocus, true);
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("copy", onCopy, true);
    };
  }, [remember]);

  useEffect(() => () => { if (shot?.url) URL.revokeObjectURL(shot.url); }, [shot]);

  /* ---------- SNAP ---------- */
  const snap = async () => {
    setNote(""); setBusy(true);
    try {
      const { default: html2canvas } = await import("html2canvas");
      const canvas = await html2canvas(document.documentElement, {
        scale: Math.min(2, window.devicePixelRatio || 1), useCORS: true, logging: false, imageTimeout: 5000,
        backgroundColor: "#ffffff",
        x: window.scrollX, y: window.scrollY, scrollX: -window.scrollX, scrollY: -window.scrollY,
        width: window.innerWidth, height: window.innerHeight,
        windowWidth: document.documentElement.clientWidth, windowHeight: window.innerHeight,
        ignoreElements: (el) => el.hasAttribute?.("data-snap-ignore"),
      });
      const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
      if (!blob) throw new Error("no picture");
      setShot({ blob, url: URL.createObjectURL(blob) });
      setPanel("snap");
    } catch {
      setNote("Could not take the picture. Try again.");
      setPanel("snap");
      setShot(null);
    } finally { setBusy(false); }
  };

  const file = () => new File([shot.blob], `jaspare-${Date.now()}.png`, { type: "image/png" });

  /* Straight off the tap: copy the picture, keep the number, open the chat. */
  const sendWhatsApp = async () => {
    const link = whatsappChatLink(phone);
    if (!link) { setNote("Type the customer's number first."); return; }
    remember(phone.trim());
    let copied = false;
    try {
      if (navigator.clipboard?.write && window.ClipboardItem) {
        await Promise.race([
          navigator.clipboard.write([new window.ClipboardItem({ "image/png": shot.blob })]).then(() => { copied = true; }),
          new Promise((r) => setTimeout(r, 900)),
        ]);
      }
    } catch { /* the chat still opens; the share button is the fallback */ }
    if (!copied) setNote("Picture not copied on this phone. Use Share picture instead.");
    window.location.href = link;
  };

  const sharePicture = async () => {
    try {
      const f = file();
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], text: phone ? `For ${phone}` : undefined }); remember(phone.trim()); }
      else setNote("This phone cannot share pictures from here. Use the WhatsApp button, then Paste.");
    } catch (e) { if (e?.name !== "AbortError") setNote("Could not open the share list."); }
  };

  /* ---------- CLIPS ---------- */
  const copyClip = async (text) => {
    try { await navigator.clipboard.writeText(text); setNote("Copied."); } catch { setNote("Could not copy here."); }
  };
  const typeClip = (text) => {
    const box = lastBox.current;
    if (box && document.contains(box) && insertIntoField(box, text)) {
      setPanel(null);
      setTimeout(() => { try { box.focus(); } catch { /* gone */ } }, 50);
    } else { copyClip(text); setNote("No box to type into: copied instead. Tap a box, then open Clips."); }
  };
  const pasteFromPhone = async () => {
    try { const t = await navigator.clipboard.readText(); if (t?.trim()) { remember(t); setNote("Added."); } else setNote("Nothing copied on the phone."); }
    catch { setNote("This phone would not let the app read its clipboard. Type or paste it in the box below."); }
  };
  const addTyped = () => { if (typed.trim()) { remember(typed); setTyped(""); } };

  const list = ordered(clips);
  const close = () => { setPanel(null); setNote(""); };

  return (
    <div data-snap-ignore>
      {!panel && (
        <div className="fixed right-3 bottom-24 z-40 flex flex-col gap-2 items-end">
          <button onClick={() => { setNote(""); setPanel("clips"); }} className="h-11 w-11 rounded-full bg-[#1B2430] text-white shadow-lg flex items-center justify-center" aria-label="Open clips" title="Clips">
            <Clipboard size={19} />
          </button>
          <button onClick={snap} disabled={busy} className="h-12 w-12 rounded-full bg-[#25D366] text-white shadow-lg flex items-center justify-center disabled:opacity-60" aria-label="Snap screen to WhatsApp" title="Snap to WhatsApp">
            {busy ? <Loader2 size={20} className="animate-spin" /> : <Camera size={21} />}
          </button>
        </div>
      )}

      {panel && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center" onClick={close}>
          <div className="bg-white text-[#1B2430] w-full sm:max-w-md max-h-[88vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-3">
              <div className="flex rounded-lg bg-[#EEF2F6] p-0.5 text-xs font-bold">
                <button onClick={() => { setNote(""); setPanel("snap"); }} className={`px-3 py-1.5 rounded-md ${panel === "snap" ? "bg-white shadow" : "text-[#5A6472]"}`}>Snap</button>
                <button onClick={() => { setNote(""); setPanel("clips"); }} className={`px-3 py-1.5 rounded-md ${panel === "clips" ? "bg-white shadow" : "text-[#5A6472]"}`}>Clips</button>
              </div>
              <button onClick={close} className="ml-auto p-1.5 text-[#5A6472]" aria-label="Close"><X size={18} /></button>
            </div>

            {panel === "snap" && (
              <div>
                {shot ? (
                  <img src={shot.url} alt="Screenshot" className="w-full max-h-56 object-contain rounded-lg border border-[#DEE3E9] bg-[#F3F5F8]" />
                ) : (
                  <button onClick={() => { close(); setTimeout(snap, 50); }} className="w-full rounded-lg border border-dashed border-[#DEE3E9] py-6 text-sm text-[#5A6472]">Take a picture of the screen</button>
                )}
                <label className="block text-[11px] font-bold uppercase tracking-wide text-[#5A6472] mt-3 mb-1">Customer number</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="0722 000 000"
                  className="w-full rounded-lg border border-[#DEE3E9] px-3 py-2.5 text-base" />
                <p className="text-[11px] text-[#5A6472] mt-1">Filled from the last number you keyed in. Change it if it is the wrong customer.</p>
                {shot && (
                  <div className="mt-3 space-y-2">
                    <button onClick={sendWhatsApp} className="w-full flex items-center justify-center gap-2 bg-[#25D366] text-white rounded-lg py-3 font-bold">
                      <Send size={16} /> Copy picture + open WhatsApp
                    </button>
                    <p className="text-[11px] text-[#5A6472]">In the chat: press and hold the message box, tap Paste, then send.</p>
                    <button onClick={sharePicture} className="w-full flex items-center justify-center gap-2 bg-[#EEF2F6] rounded-lg py-2.5 text-sm font-semibold">
                      <Share2 size={15} /> Share picture… (pick WhatsApp)
                    </button>
                  </div>
                )}
              </div>
            )}

            {panel === "clips" && (
              <div>
                <div className="flex gap-2 mb-2">
                  <input value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTyped()} placeholder="Add a clip…" className="flex-1 rounded-lg border border-[#DEE3E9] px-3 py-2 text-base" />
                  <button onClick={addTyped} className="px-3 rounded-lg bg-[#1B2430] text-white text-sm font-bold">Add</button>
                </div>
                <div className="flex gap-2 mb-3 text-xs font-semibold">
                  <button onClick={pasteFromPhone} className="flex items-center gap-1.5 bg-[#EEF2F6] rounded-lg px-3 py-2"><ClipboardPaste size={14} /> Paste from phone</button>
                  {list.some((c) => !c.pinned) && (
                    <button onClick={() => commit(clearRecent(clips))} className="flex items-center gap-1.5 bg-[#EEF2F6] rounded-lg px-3 py-2 text-[#B42318]"><Trash2 size={14} /> Clear unpinned</button>
                  )}
                </div>
                {list.length === 0 && <p className="text-sm text-[#5A6472] py-6 text-center">Nothing yet. Whatever you copy in the app, and every number you snap, shows up here.</p>}
                <ul className="space-y-1.5">
                  {list.map((c) => (
                    <li key={c.id} className={`flex items-stretch rounded-lg border ${c.pinned ? "border-[#F59E0B] bg-[#FFFBEB]" : "border-[#DEE3E9]"}`}>
                      <button onClick={() => typeClip(c.text)} className="flex-1 min-w-0 text-left px-3 py-2.5" title="Type into the box you were in">
                        <span className="block text-sm break-words line-clamp-3">{c.text}</span>
                      </button>
                      <button onClick={() => copyClip(c.text)} className="px-2.5 text-[#5A6472]" aria-label="Copy"><Clipboard size={15} /></button>
                      <button onClick={() => commit(togglePin(clips, c.id))} className={`px-2.5 ${c.pinned ? "text-[#D97706]" : "text-[#5A6472]"}`} aria-label={c.pinned ? "Unpin" : "Pin"}>
                        {c.pinned ? <PinOff size={15} /> : <Pin size={15} />}
                      </button>
                      <button onClick={() => commit(removeClip(clips, c.id))} className="px-2.5 text-[#B42318]" aria-label="Delete"><X size={15} /></button>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-[#5A6472] mt-3">Tap a clip to type it into the box you were in. Pin the ones you keep using.</p>
              </div>
            )}

            {note && <p className="mt-3 text-xs font-semibold text-[#92400E] bg-[#FEF3C7] rounded-md px-3 py-2">{note}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
