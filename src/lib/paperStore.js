/* ---------------------------------------------------------
   SAVED PAPERS — the last receipts, quotations, reports and stock lists this phone
   opened, kept ON THIS PHONE so they can be found and sent again later.

   Why: a paper only existed while its viewer was open. If a download did nothing
   (an iPhone home-screen app often refuses blob downloads) or the customer asked
   for it again an hour later, the only way back was to rebuild it from scratch.

   Kept in IndexedDB (not localStorage, which is too small for a few dozen papers).
   Nothing leaves the device. The same paper opened twice is one entry, moved to
   the top. Every call is safe to ignore if it fails (private browsing, full disk).
--------------------------------------------------------- */
const DB = "bypass-papers";
const STORE = "papers";
export const KEEP = 60;

const open = () =>
  new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

const done = (tx) =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });

/* A short fingerprint, so the same paper opened again replaces itself. */
export const paperId = (html) => {
  let h = 5381;
  const s = String(html);
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `p${(h >>> 0).toString(36)}-${s.length}`;
};

export async function savePaper({ title, html }) {
  try {
    const db = await open();
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put({ id: paperId(html), title: String(title || "Document"), html, ts: Date.now() });
    await done(tx);
    const all = await listPapers();
    if (all.length > KEEP) {
      const tx2 = db.transaction(STORE, "readwrite");
      all.slice(KEEP).forEach((p) => tx2.objectStore(STORE).delete(p.id));
      await done(tx2);
    }
    db.close();
  } catch { /* not being able to remember a paper must never stop it opening */ }
}

/* Newest first. */
export async function listPapers() {
  try {
    const db = await open();
    const rows = await new Promise((resolve, reject) => {
      const r = db.transaction(STORE).objectStore(STORE).getAll();
      r.onsuccess = () => resolve(r.result || []);
      r.onerror = () => reject(r.error);
    });
    db.close();
    return rows.sort((a, b) => b.ts - a.ts);
  } catch {
    return [];
  }
}

export async function deletePaper(id) {
  try {
    const db = await open();
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    await done(tx);
    db.close();
  } catch { /* nothing to do */ }
}

export async function clearPapers() {
  try {
    const db = await open();
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).clear();
    await done(tx);
    db.close();
  } catch { /* nothing to do */ }
}
