/* SNAP TO WHATSAPP + CLIP KEYBOARD — the logic, kept free of React so it can be tested.

   Two honest limits of a web app, so nobody is surprised at the counter:
   - A website cannot read the phone's clipboard in the background, so the clip list
     holds what was copied INSIDE this app, what was snapped, and what you add with
     "Paste from phone".
   - WhatsApp does not let a website drop a picture into a chat. The nearest thing:
     the picture is copied, the customer's chat opens, and you long-press > Paste. */
import { waNumber } from "./closing.js";

/* ---------------- Customer number ---------------- */

/* 0724 123 456, +254 724 123456, 724123456, 0110 123456 — any way a Kenyan number is typed. */
export function looksLikePhone(value) {
  const d = String(value || "").replace(/[\s\-().+]/g, "");
  if (!/^\d+$/.test(d)) return false;
  return /^(254|0)?[17]\d{8}$/.test(d);
}

/* Is this box where somebody types a phone number? By type, then by what it is called. */
export function fieldIsPhone(el) {
  if (!el || !el.tagName) return false;
  const tag = el.tagName.toLowerCase();
  if (tag !== "input" && tag !== "textarea") return false;
  if ((el.type || "").toLowerCase() === "tel") return true;
  const label = `${el.name || ""} ${el.id || ""} ${el.placeholder || ""} ${el.getAttribute?.("aria-label") || ""}`.toLowerCase();
  return /phone|mobile|whatsapp|contact|simu|tel\b/.test(label);
}

/* The number to remember from a box the person just typed in, or "" to ignore it. */
export function numberFromField(el) {
  if (!el || !("value" in el)) return "";
  const v = String(el.value || "").trim();
  if (!looksLikePhone(v)) return "";
  return fieldIsPhone(el) || v.replace(/\D/g, "").length >= 10 ? v : "";
}

export const whatsappChatLink = (phone) => {
  const n = waNumber(phone);
  return n ? `https://wa.me/${n}` : "";
};

/* ---------------- The clip list ---------------- */

export const MAX_RECENT = 40;
export const MAX_LEN = 4000;

export function normaliseClips(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c) => c && typeof c.text === "string" && c.text.trim())
    .map((c) => ({ id: String(c.id || `${c.ts || 0}-${Math.random().toString(36).slice(2, 7)}`), text: c.text.slice(0, MAX_LEN), pinned: !!c.pinned, ts: Number(c.ts) || 0 }));
}

/* A new copy goes to the top. Copying the same text again moves it up (and keeps its pin)
   rather than listing it twice. Only the un-pinned ones are capped; a pin stays until removed. */
export function addClip(list, text, now = Date.now()) {
  const t = String(text || "").trim().slice(0, MAX_LEN);
  if (!t) return list;
  const old = list.find((c) => c.text === t);
  const rest = list.filter((c) => c.text !== t);
  const clip = { id: old?.id || `${now}-${Math.random().toString(36).slice(2, 7)}`, text: t, pinned: !!old?.pinned, ts: now };
  return capRecent([clip, ...rest]);
}

export function capRecent(list) {
  let recent = 0;
  return list.filter((c) => c.pinned || ++recent <= MAX_RECENT);
}

export const togglePin = (list, id) => list.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c));
export const removeClip = (list, id) => list.filter((c) => c.id !== id);
export const clearRecent = (list) => list.filter((c) => c.pinned);

/* Pinned first (newest pin first), then the rest, newest first. */
export const ordered = (list) => [
  ...list.filter((c) => c.pinned).sort((a, b) => b.ts - a.ts),
  ...list.filter((c) => !c.pinned).sort((a, b) => b.ts - a.ts),
];

/* ---------------- Typing a clip into the box you were in ---------------- */

/* React ignores a plain `el.value = x`; the native setter plus an input event is what
   makes the app's own state notice. Inserts at the cursor, replacing any selection. */
export function insertIntoField(el, text) {
  if (!el || typeof el.value !== "string" || el.disabled || el.readOnly) return false;
  const proto = el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (!setter) return false;
  let start = el.value.length, end = el.value.length;
  try { if (el.selectionStart != null) { start = el.selectionStart; end = el.selectionEnd; } } catch { /* number/tel/email boxes refuse selection */ }
  const next = el.value.slice(0, start) + text + el.value.slice(end);
  setter.call(el, next);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  try { const pos = start + text.length; el.setSelectionRange(pos, pos); } catch { /* same */ }
  return true;
}

/* The customer number last keyed in, kept on this phone by SnapShare. Lets other
   screens (the receipt viewer) open the right chat instead of a blank WhatsApp. */
export const LAST_PHONE_KEY = "jaspare_last_phone_v1";
export function lastPhoneLink(text = "") {
  let n = "";
  try { n = waNumber(localStorage.getItem(LAST_PHONE_KEY) || ""); } catch { /* storage blocked */ }
  const q = text ? `?text=${encodeURIComponent(text)}` : "";
  return n ? `https://wa.me/${n}${q}` : `https://wa.me/${q}`;
}
