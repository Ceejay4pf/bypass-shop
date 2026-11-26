/* ---------- the same part entered twice ----------

   The same part can honestly be held in more than one quantity, so matching
   looks alone is NOT enough to call something a repeat. Two entries are a
   repeat only when they are identical in every detail: section, make, model,
   series, years, side, variant, condition, colour AND quantity, price, shelf
   and supplier. A typing slip repeats everything; two real lots of the same
   part nearly always differ in at least the quantity, and then they are left
   alone.

   Used on two screens, so they can never disagree about what a copy is:
     - the pasted-list check screen (rows not saved yet), and
     - Inventory > a section > "Find duplicates" (parts already saved).

   Nothing here deletes anything. It only says which ones look like copies; the
   person decides, and the normal Remove sheet (with Undo) does the removing. */

const norm = (v) => String(v ?? "").toLowerCase().replace(/\s+/g, " ").trim();

/* A pasted line with no number means one (the part is here); a saved part
   keeps whatever it now holds. */
const qtyOf = (o) => {
  const q = Number(o.qty) || 0;
  return o.code ? q : Math.max(1, q);
};

export function dupKey(o = {}) {
  const side = norm(o.side);
  const cond = norm(o.condition) || "genuine used";
  return [
    norm(o.cat),
    norm(o.brand),
    norm(o.model),
    norm(o.series),
    Number(o.yearFrom) || "",
    Number(o.yearTo) || Number(o.yearFrom) || "",
    side === "not applicable" ? "" : side,
    norm(o.variant),
    cond,
    norm(o.color),
    qtyOf(o),
    Number(o.price) || 0,
    norm(o.location) === "unassigned" ? "" : norm(o.location),
    norm(o.supplier),
  ].join("|");
}

const when = (o) => {
  const t = o.createdAt ? new Date(o.createdAt).getTime() : 0;
  return Number.isFinite(t) ? t : 0;
};

/* Groups of two or more look-alikes. In each group `keep` is the oldest (the
   one that has been on the shelf longest, so the one with the history) and
   `extras` are the later copies. A part with no brand AND no model says too
   little to be called a copy of anything, so it is never grouped. */
export function findDuplicateGroups(list = []) {
  const map = new Map();
  for (const o of list) {
    if (!o.brand && !o.model) continue;
    const k = dupKey(o);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(o);
  }
  const groups = [];
  for (const [key, arr] of map) {
    if (arr.length < 2) continue;
    const sorted = [...arr].sort(
      (a, b) => when(a) - when(b) || String(a.code || a.id).localeCompare(String(b.code || b.id))
    );
    groups.push({ key, keep: sorted[0], extras: sorted.slice(1), all: sorted });
  }
  return groups;
}
