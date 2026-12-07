/* ---------------------------------------------------------
   SALES WAITING ON THIS PHONE

   A sale made with no signal is written here instead of being lost, and sent to
   the database when the signal comes back (see flushOfflineSales in api.js).

   THE RULE THAT MAKES IT SAFE: every queued sale carries a random `ref` made the
   moment it was typed. The database refuses a ref it has already seen
   (record_sale_synced, supabase/sale_collection_offline.sql), so a phone that
   sends a sale, loses signal before the answer arrives, and sends it again, ends
   up with ONE sale and ONE deduction — not two.

   WHAT IS KEPT: the sale only (who, what, how many, price, the date it really
   happened, collection details). Not photos, not the stock list. The stock list
   has its own copy in stockCache.js.

   WHAT THIS CANNOT DO: it cannot know that another phone sold the same one-off
   part in the meantime. When the sale finally arrives and the shelf count is
   already lower than the sale, the sale is still recorded (it happened), the count
   stops at 0, and the stock ledger says "check the count". That is the honest
   outcome; refusing it would mean a customer paid and the shop has no record.

   Plain functions, no React, so it can be tested with `node`. The one hook at the
   bottom imports React lazily.
--------------------------------------------------------- */

export const QUEUE_KEY = "bp_offline_sales_v1";

const listeners = new Set();

function readAll() {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(QUEUE_KEY) : null;
    const rows = raw ? JSON.parse(raw) : [];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function writeAll(rows) {
  /* Throws on purpose. If the phone has no room to keep the sale, the person must
     hear that THIS sale was not saved, not discover it a week later. */
  localStorage.setItem(QUEUE_KEY, JSON.stringify(rows));
  listeners.forEach((fn) => { try { fn(); } catch { /* a listener must not break a sale */ } });
}

export function newRef() {
  try {
    if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  } catch { /* fall through */ }
  return "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
}

export function isOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/* Is this error "the network", i.e. worth retrying later, as opposed to "the
   database said no", which retrying will never fix. Safe to over-include: a retry
   of a sale that did go through is recognised by its ref. */
export function isNetworkError(error, status) {
  if (isOffline()) return true;
  const msg = String(error?.message || error || "");
  if (/failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|timed out|aborted|offline/i.test(msg)) return true;
  if (error instanceof TypeError) return true;
  const s = Number(status ?? error?.status ?? 0);
  return s >= 500 || s === 408 || s === 429;
}

/* The session ran out or the token could not be refreshed with no signal. The sale
   is fine; the person has to sign in again. Keep it queued. */
export function isAuthError(error, status) {
  const s = Number(status ?? error?.status ?? 0);
  return s === 401 || /jwt|not authenticated|invalid token|refresh token/i.test(String(error?.message || ""));
}

export function queuedSales() {
  return readAll();
}

export function queueCount() {
  return readAll().filter((s) => !s.failed).length;
}

export function failedSales() {
  return readAll().filter((s) => s.failed);
}

export function enqueueSale(sale) {
  const rows = readAll();
  if (rows.some((r) => r.ref === sale.ref)) return sale;   // already waiting
  rows.push({ ...sale, queuedAt: sale.queuedAt || Date.now(), tries: 0 });
  writeAll(rows);
  return sale;
}

export function removeSale(ref) {
  writeAll(readAll().filter((r) => r.ref !== ref));
}

export function markFailed(ref, message) {
  writeAll(readAll().map((r) => (r.ref === ref ? { ...r, failed: true, error: String(message || "Not accepted") } : r)));
}

export function retryFailed(ref) {
  writeAll(readAll().map((r) => (r.ref === ref ? { ...r, failed: false, error: undefined } : r)));
}

export function bumpTries(ref) {
  const rows = readAll();
  let changed = false;
  for (const r of rows) if (r.ref === ref) { r.tries = (r.tries || 0) + 1; changed = true; }
  if (changed) { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(rows)); } catch { /* ignore */ } }
}

/* How many pieces of one part are already sold on this phone but not yet sent.
   The stock list on screen does not know about them, so without this a second
   offline customer could be sold the same one-off bumper. */
export function pendingQty(shopId, code) {
  let n = 0;
  for (const r of readAll()) {
    if (r.failed || !r.deduct) continue;
    if (r.code === code && (!shopId || r.shopId === shopId)) n += Number(r.qty) || 0;
  }
  return n;
}

export function subscribeQueue(fn) {
  listeners.add(fn);
  const onStorage = (e) => { if (e.key === QUEUE_KEY) fn(); };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

/* React hook: re-renders when the queue changes, and when the phone goes on or
   offline. Returns { rows, online }. */
export function useOfflineQueue(React) {
  const { useState, useEffect } = React;
  const [, bump] = useState(0);
  const [online, setOnline] = useState(!isOffline());
  useEffect(() => {
    const un = subscribeQueue(() => bump((n) => n + 1));
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { un(); window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  return { rows: readAll(), online };
}
