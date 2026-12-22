/* ---------------------------------------------------------
   API layer — all Supabase reads/writes live here.
   Maps between DB rows (snake_case) and app items (camelCase),
   and records notifications + stock movements for every action.
--------------------------------------------------------- */
/* `shopFrom` instead of `supabase.from` for every table that belongs to a shop
   rather than to a person — see the choke point in supabase.js. `supabase.from`
   is still correct for profiles (one row per human) and for the three public
   catalogue views, which are narrowed by shop_slug because the people reading them
   have no session at all. */
import { supabase, shopFrom, shopRpc, createIsolatedClient } from "./supabase.js";
import {
  setShop,
  currentShop,
  currentShopId,
  setScopeReady,
  currentShopSlug,
  isNotMigrated,
} from "./shopScope.js";
import { toLoginEmail } from "./auth.js";
import { shopName } from "./shopInfo.js";
import { keyOf as requestKey } from "./requests.js";
import {
  newRef, enqueueSale, queuedSales, removeSale, markFailed, bumpTries,
  isNetworkError, isAuthError, isOffline,
} from "./offlineQueue.js";

/* ---------------------------------------------------------
   WHICH SHOPS EXIST, AND WHICH ONE THIS SCREEN IS SHOWING

   Four functions, all of which have to work on a database that has never had
   supabase/multishop/ pasted into it. That is not politeness: the app deploys the
   moment it is pushed, and the SQL needs an account that is not the one building
   this. Between those two events every one of these must behave as though there is
   one shop — which is true, because there is.
--------------------------------------------------------- */

/* The list for the landing page. Read by strangers, so it comes from
   public.shop_directory (name, slug, phone and nothing else) and falls back to
   public.shops for a database that has 01 but not 04.

   Returns [] rather than throwing when neither exists. The caller then shows the
   two shops the app already knows about — see mergeShops in shopRoute.js. A picker
   that shows nothing because a table is missing is a shop with no front door. */
export async function fetchShops() {
  /* The letterhead columns come back with the name, because they head every receipt
     the shop prints and one fetch is cheaper than two. Asked for by name rather than
     with `*` so a column added later cannot silently change what the picker renders.

     Three attempts, narrowing each time: the full letterhead view, then the three
     columns the view had before step 08, then the table itself. A database that has
     had only part of supabase/multishop/ pasted still gets a working shop picker —
     it just heads its documents with the built-in wording until 08 is run. */
  const FULL =
    "slug,name,phone,tagline,address,po_box,phone_display,phone2,email,kra_pin,footer,makes,parts_dealt";
  const ask = (view, cols) => supabase.from(view).select(cols).order("name");

  let { data, error } = await ask("shop_directory", FULL);
  if (error) ({ data, error } = await ask("shop_directory", "slug,name,phone"));
  if (error) ({ data, error } = await ask("shops", "slug,name,phone"));
  if (error) return [];
  return (data || []).filter((r) => r && r.slug);
}

/* The shops the signed-in account actually works at, with its role at each.
   Returns null — not [] — when user_shops does not exist, because "no memberships"
   and "the question cannot be asked yet" must not look the same: the first locks
   somebody out and the second has to let them in. */
export async function fetchMyShops() {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth?.user?.id;
  if (!uid) return [];

  const { data, error } = await supabase
    .from("user_shops")
    .select("shop_id, role, shops(slug, name)")
    .eq("user_id", uid);
  if (error) return isNotMigrated(error) ? null : [];

  return (data || []).map((r) => ({
    id: r.shop_id,
    role: r.role || "staff",
    slug: r.shops?.slug || "",
    name: r.shops?.name || "",
  }));
}

/* Name the shop this screen is showing, and work out whether filtering by it is
   possible at all.

   The probe is one row and one column. If `shop_id` comes back, the migration has
   run and every query from here on is narrowed to this shop. If it comes back
   "no such column", scoping stays off — which is exactly right, because a database
   with no shop_id has only one shop's data in it, and a filter on a column that
   does not exist would empty the parts list for whoever is standing at the counter.

   Called after sign-in, and again whenever the shop in the address changes. */
export async function activateShop({ slug = "", id = "", name = "" } = {}) {
  /* Merged over what is already there, not written fresh. This is called after
     sign-in with the three facts a membership carries — slug, id, name — while the
     letterhead (address, phone, KRA PIN) was loaded earlier from the shops row by
     main.jsx. Replacing the whole record here would blank the heading on every
     receipt printed after signing in, and only after signing in, which is the kind
     of bug that gets found by a customer rather than by a test. */
  const keep = currentShop();
  setShop({ ...keep, slug, id, name: name || keep.name });

  if (!id) {
    setScopeReady(false);
    return { scoped: false, reason: "no shop id" };
  }

  const { error } = await supabase.from("inventory").select("shop_id").limit(1);
  if (error && isNotMigrated(error)) {
    setScopeReady(false);
    return { scoped: false, reason: "not migrated" };
  }
  /* Any other error — offline, a bad key, RLS refusing outright — is not an answer
     about the column. It used to leave scoping OFF, which reads as "one shop, no
     filter needed" and is how a bad moment on the network turned into three shops'
     stock on one screen.

     Scoping goes ON instead, because the id is itself the proof: it arrived with a
     membership, memberships live in user_shops, and user_shops and inventory.shop_id
     were added by the same migration. So the column is there. If it somehow is not,
     the filter makes the next query fail out loud, which is a screen somebody
     reports — unlike a list that is quietly too long. */
  if (error) {
    setScopeReady(true);
    return { scoped: true, reason: error.message || "unavailable" };
  }

  setScopeReady(true);
  return { scoped: true };
}

/* Does this account work at the shop whose address is open?

   Returns "yes" / "no" / "unknown". Unknown means user_shops is not there yet, and
   unknown is treated as yes by the caller — before the migration nobody has a
   membership and refusing everybody would lock the whole shop out of its own
   system. After it, everybody does, so unknown stops happening. */
export async function checkShopMembership(slug) {
  const want = String(slug || "").toLowerCase();
  if (!want) return { answer: "unknown", shop: null };

  /* "The table is not there yet" and "the question could not be asked" used to
     come back as the same answer, and the caller lets the first one straight in
     with no shop filter at all — which is right before the migration and very
     wrong after it. A dropped connection at sign-in was enough to merge three
     shops into one screen. So a failure is its own answer now. */
  let mine;
  try {
    mine = await fetchMyShops();
  } catch (e) {
    return { answer: "unavailable", shop: null, why: e?.message || "" };
  }
  if (mine === null) return { answer: "unknown", shop: null };

  const hit = mine.find((m) => String(m.slug).toLowerCase() === want);
  if (hit) return { answer: "yes", shop: hit, all: mine };
  return { answer: "no", shop: null, all: mine };
}

/* ---------------------------------------------------------
   THE SHOPS & CONTACTS LIST, FROM THE DATABASE

   The numbers staff ring: this shop's own places first, then the other businesses
   on the system. It replaces a hardcoded array in tabs.jsx whose third entry named
   a real business "Super Fix Auto" — a wrong name nobody could correct without a
   deploy, printed next to a phone number staff actually dial.

   Two reads, both narrow. `branches` is shop-scoped, so shopFrom() already limits
   it to the shop on screen; `shops` is the public list, minus the one we are in.

   Returns null when neither table is there, so the caller can keep showing the old
   list rather than an empty card. Before the migration that old list is the only
   list there is.
--------------------------------------------------------- */
export async function fetchDirectory() {
  const slug = currentShopSlug();

  const [br, sh] = await Promise.all([
    shopFrom("branches").select("id,name,code,kind,location,phone,is_active").order("code"),
    supabase.from("shops").select("slug,name,phone,is_active").order("name"),
  ]);

  if (br.error && sh.error) return null;

  const digits = (p) => String(p || "").replace(/\D/g, "");

  /* This shop's places. MAIN is the head office by its code, not by being first in
     the list — a list can be reordered, a code cannot be reordered by accident. */
  const places = (br.data || [])
    .filter((b) => b.is_active !== false)
    .map((b) => ({
      id: `branch:${b.id}`,
      name: b.name,
      tag: String(b.code).toUpperCase() === "MAIN" ? "Head office" : (b.kind || "Branch"),
      location: b.location || "",
      wa: digits(b.phone),
      display: b.phone || "",
    }));

  /* The other businesses. Listed as sister shops with a name and a number and
     nothing else — this app knows where its own branches are and deliberately does
     not claim to know where anybody else's shop is.

     Minus anything already on the list above, and that is not tidying. Jeyden Auto
     Spares is a branch of Jaspare AND a shop in its own right: the branch row is the
     structure this business has always had, the shops row is what gives Jeyden its
     own front door and its own shelf, and both of them are correct. Both being
     correct would put the same name and the same phone number on two cards side by
     side, and a staff member reading that has to work out which Jeyden to ring.

     The branch card wins, because it is the one that knows the place is in South B.
     Matched on the name rather than on the phone number: a shop that changes its
     line would otherwise split back into two cards, and the name is the thing
     somebody is reading. */
  const norm = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const listed = new Set(places.map((p) => norm(p.name)));
  const others = (sh.data || [])
    .filter((s) => s.is_active !== false && String(s.slug).toLowerCase() !== String(slug).toLowerCase())
    .filter((s) => !listed.has(norm(s.name)))
    .map((s) => ({
      id: `shop:${s.slug}`,
      name: s.name,
      tag: "Sister shop",
      location: "",
      wa: digits(s.phone),
      display: s.phone || "",
    }));

  const all = [...places, ...others].filter((r) => r.name);
  return all.length ? all : null;
}

/* ---- row <-> item mapping ---- */
export function rowToItem(r) {
  return {
    code: r.code,
    cat: r.cat,
    brand: r.brand || "",
    model: r.model || "",
    series: r.series || "",
    yearFrom: r.year_from,
    yearTo: r.year_to,
    condition: r.condition || "",
    side: r.side || "",
    variant: r.variant || "",
    color: r.color || "",
    name: r.name || "",
    price: Number(r.price) || 0,
    qty: Number(r.qty) || 0,
    /* Not `?? 3`. A missing level means nobody set one, and saying "3" on the
       way in made that indistinguishable from a level somebody chose — which is
       how every one-piece part ended up permanently in the reorder list. Null
       travels as null; reorderLevel() in data.js decides what unset means. */
    min: r.min_qty ?? null,
    location: r.location || "",
    supplier: r.supplier || "",
    notes: r.notes || "",
    images: Array.isArray(r.images) ? r.images : [],
    status: r.status || "Active",
    createdBy: r.created_by || "",
    createdAt: r.created_at || null,
  };
}
export function itemToRow(i) {
  return {
    code: i.code,
    cat: i.cat,
    brand: i.brand,
    model: i.model,
    series: i.series || null,
    year_from: i.yearFrom,
    year_to: i.yearTo,
    condition: i.condition,
    side: i.side,
    variant: i.variant || null,
    color: i.color || null,
    name: i.name,
    price: i.price,
    qty: i.qty,
    // Write what the form actually said. Blank stays blank (warn when finished).
    min_qty: i.min === "" || i.min === undefined ? null : i.min,
    location: i.location || null,
    supplier: i.supplier || null,
    notes: i.notes || null,
    images: i.images || [],
    status: i.status || "Active",
    created_by: i.createdBy || null,
  };
}

/* ---- READING PAST THE 1000-ROW CEILING ----
   The database hands back at most 1000 rows per request, however many exist, and says
   nothing when it cuts the list off. That is how parts "deleted themselves" once the
   stock list passed 1000: the rows were still in the database, the app simply never
   received them. So every list that can grow past 1000 is read a page at a time until a
   short page says there is no more. `build` must return a FRESH query each call, with a
   stable order (ties broken on a unique column) so no row is skipped or repeated
   between pages. */
const PAGE_SIZE = 1000;
async function fetchAllRows(build, max = Infinity, pageSize = PAGE_SIZE) {
  /* Stops only on an EMPTY page, and moves on by what actually came back. A project
     whose row ceiling is set below the page size would otherwise hand back a "short"
     page and be mistaken for the end of the list — which is the same silent cut-off
     this function exists to prevent. One extra empty request at the end is the price. */
  const rows = [];
  let from = 0;
  while (from < max) {
    const to = Math.min(from + pageSize, max) - 1;
    const { data, error } = await build().range(from, to);
    if (error) throw error;
    if (!data || !data.length) break;
    rows.push(...data);
    from += data.length;
  }
  return rows;
}

/* ---- INVENTORY ---- */

/* Every column EXCEPT images. Photos are base64 data URLs held in the row,
   so `select("*")` drags several MB down the wire before the stock list can
   appear — on a shop connection that's the difference between instant and a
   long blank wait. The list needs none of it, so we fetch the parts first
   and the photos separately (see fetchInventoryImages). */
const ITEM_COLUMNS =
  "code,cat,brand,model,series,year_from,year_to,condition,side,variant," +
  "color,name,price,qty,min_qty,location,supplier,notes,status,created_by,created_at";

export async function fetchInventory() {
  const data = await fetchAllRows(() =>
    shopFrom("inventory")
      .select(ITEM_COLUMNS)
      .order("created_at", { ascending: false })
      .order("code", { ascending: true }));
  return data.map(rowToItem);
}

/* The photos, fetched after the list is already on screen. Returns a map of
   code -> images array so the caller can merge them in. */
export async function fetchInventoryImages() {
  const data = await fetchAllRows(() =>
    shopFrom("inventory")
      .select("code,images")
      .not("images", "is", null)
      .order("code", { ascending: true }), Infinity, 200);   // photos are heavy: small pages
  const map = {};
  for (const r of data) {
    if (Array.isArray(r.images) && r.images.length) map[r.code] = r.images;
  }
  return map;
}

/* One item in full, photos included — for the edit screen. */
export async function fetchItem(code) {
  const { data, error } = await shopFrom("inventory")
    .select("*")
    .eq("code", code)
    .single();
  if (error) throw error;
  return rowToItem(data);
}

// Generate a unique serial from the DB sequence (safe across devices),
// then build the rich code the same way the app always has.
export async function nextSerial() {
  const { data, error } = await shopRpc("next_inventory_serial");
  if (error) throw error;
  return data;
}

/* `batch` = true when this insert is one of many in a bulk paste. The part
   still gets its own ledger entry (the audit trail must stay per-part), but
   the notification and the email are left to the caller, which sends ONE
   summary for the whole batch instead of one per part. */
export async function insertItem(item, byName, { batch = false } = {}) {
  const row = { ...itemToRow(item), created_by: byName };
  const { data, error } = await shopFrom("inventory").insert(row).select().single();
  if (error) throw error;
  if (!batch) {
    await addNotification({ type: "new_item", code: item.code, name: item.name, qty: item.qty, by_name: byName, remaining: item.qty });
  }
  await addMovement({ code: item.code, type: "new_item", qty: item.qty, by_name: byName, remaining: item.qty, supplier: item.supplier });
  if (!batch) {
    emailAdmin(
      `${shopName()} — new item added: ${item.code}`,
      `A new item was added to inventory:<br><br><b>${item.code}</b> — ${item.name}<br>Quantity: ${item.qty}`,
      byName
    );
  }
  return rowToItem(data);
}

// Edit a part's details (not quantity — that stays with Add Stock / Sell).
// Whitelists editable fields so a save can never clobber code/qty by accident.
export async function updateItem(code, patch, byName, { batch = false, reason = "Edited part details" } = {}) {
  const allowed = [
    "cat", "brand", "model", "series", "yearFrom", "yearTo", "condition",
    "side", "variant", "color", "name", "price", "min", "location",
    "supplier", "notes", "images", "status",
  ];
  /* PATCH ONLY THE FIELDS THE CALLER ACTUALLY SENT. A partial edit (such as
     replacing 50 descriptions at once) must not turn every omitted field into
     NULL. Full edit forms still send all their fields and behave exactly as before. */
  const map = { yearFrom: "year_from", yearTo: "year_to", min: "min_qty" };
  const nullable = new Set(["series", "variant", "color", "location", "supplier", "notes"]);
  const row = {};
  for (const k of allowed) {
    if (!Object.prototype.hasOwnProperty.call(patch || {}, k)) continue;
    const col = map[k] || k;
    let value = patch[k];
    if (nullable.has(k)) value = value || null;
    if (k === "min" && value === "") value = null;
    if (k === "images") value = Array.isArray(value) ? value : [];
    if (k === "status") value = value || "Active";
    row[col] = value;
  }
  if (!Object.keys(row).length) throw new Error("No part details were supplied to update.");
  const { data, error } = await shopFrom("inventory")
    .update(row)
    .eq("code", code)
    .select()
    .single();
  if (error) throw error;
  // As with adjustQty: a bulk edit is summarised once by its caller, but every
  // part still gets its own ledger line.
  if (!batch) await addNotification({ type: "adjust", code, name: patch.name, by_name: byName });
  await addMovement({ code, type: "adjust", by_name: byName, reason });
  return rowToItem(data);
}

/* Where stock went when it was removed from the books. The label is what
   staff see; the key is what goes in the database, so reports can group by
   it years later. `asks` is the follow-up question the sheet puts on screen. */
export const DISPOSALS = [
  { key: "sold", label: "Sold", asks: "Which customer bought it?" },
  { key: "credit", label: "Given to a credit customer", asks: "Which credit account?" },
  { key: "branch", label: "Taken to another shop", asks: "Which shop?" },
  { key: "returned_supplier", label: "Returned to the supplier", asks: "Which supplier?" },
  { key: "damaged", label: "Damaged or written off", asks: "What happened to it?" },
  { key: "staff", label: "Taken by staff / internal use", asks: "Who took it?" },
  { key: "lost", label: "Missing / unaccounted for", asks: "Last known with whom?" },
  { key: "duplicate", label: "Entered twice by mistake", asks: "Which code is the real one?" },
  { key: "other", label: "Something else", asks: "Where did it go?" },
];
export const disposalLabel = (key) =>
  DISPOSALS.find((d) => d.key === key)?.label || key || "";

/* Remove a part from the books. `disposal` is OPTIONAL: pass {} (or nothing) to delete
   without saying where it went — the "Delete without a reason" button does exactly that.

   BEFORE the row goes, a full copy is filed in deleted_parts (see
   supabase/deleted_parts_and_sales.sql). That copy is what makes Undo possible: the list of
   deleted parts can put the part back exactly as it was, however long ago it was deleted.
   If the copy cannot be filed the part is NOT deleted — a deletion that cannot be undone is
   the one thing this must never do quietly.

   stock_movements keeps the story too - deliberately not linked by a foreign key, so the
   trail survives the deletion. */
const ARCHIVE_SETUP_MSG =
  "Run supabase/deleted_parts_and_sales.sql in the Supabase SQL editor to switch on deleted parts and undo.";
const archiveTableMissing = (e) =>
  e?.code === "PGRST205" || e?.code === "42P01" ||
  /deleted_parts|schema cache|does not exist|could not find the table/i.test(e?.message || "");

export async function deleteItem(code, byName, disposal = {}, { batch = false } = {}) {
  // Read what we're about to lose, so the record names the part rather than just its
  // code, and so a complete copy can be kept for Undo.
  let snapshot = null;
  try {
    const { data } = await shopFrom("inventory").select("*").eq("code", code).single();
    snapshot = data || null;
  } catch {
    /* the part may already be gone; carry on with what we have */
  }
  const name = snapshot?.name ?? null;
  const qty = snapshot?.qty ?? null;

  let archiveId = null;
  if (snapshot) {
    const { data: filed, error: archiveErr } = await shopFrom("deleted_parts")
      .insert({
        code,
        name,
        qty,
        snapshot,
        deleted_by: byName || null,
        disposal: disposal.disposal || null,
        taken_by: disposal.takenBy || null,
        logistics: disposal.logistics || null,
        reason: disposal.reason || null,
      })
      .select("id")
      .single();
    if (archiveErr) {
      throw new Error(
        archiveTableMissing(archiveErr)
          ? ARCHIVE_SETUP_MSG
          : `A copy of ${code} could not be kept, so it was not deleted. ${archiveErr.message || ""}`.trim()
      );
    }
    archiveId = filed?.id || null;
  }

  const { error } = await shopFrom("inventory").delete().eq("code", code);
  if (error) {
    // Don't leave a "deleted" entry behind for a part that is still on the shelf.
    if (archiveId) {
      try { await shopFrom("deleted_parts").delete().eq("id", archiveId); } catch { /* best effort */ }
    }
    throw error;
  }

  const extra = {
    disposal: disposal.disposal || null,
    taken_by: disposal.takenBy || null,
    logistics: disposal.logistics || null,
  };
  // In a bulk removal the caller writes one summary instead (see
  // deleteItemsBulk). The per-part ledger entry below is always written.
  if (!batch) {
    await addNotification({ type: "delete", code, name, qty, by_name: byName, ...extra });
  }
  await addMovement({
    code,
    type: "delete",
    qty,
    by_name: byName,
    reason: disposal.reason || null,
    ...extra,
  });
  return { code, name, qty };
}

/* ---- DELETED PARTS: everything ever deleted, and the way back ---- */

export function rowToDeletedPart(r) {
  return {
    id: r.id,
    code: r.code,
    name: r.name || "",
    qty: Number(r.qty) || 0,
    deletedAt: r.deleted_at ? new Date(r.deleted_at).getTime() : 0,
    deletedBy: r.deleted_by || "",
    disposal: r.disposal || "",
    takenBy: r.taken_by || "",
    logistics: r.logistics || "",
    reason: r.reason || "",
    restoredAt: r.restored_at ? new Date(r.restored_at).getTime() : null,
    restoredBy: r.restored_by || "",
  };
}

/* Newest first, paged past the 1000-row ceiling like every list that can grow. The
   snapshot itself (photos and all) is NOT fetched here — it is only read when a part is
   actually restored. */
export async function fetchDeletedParts() {
  let rows;
  try {
    rows = await fetchAllRows(() =>
      shopFrom("deleted_parts")
        .select("id,code,name,qty,deleted_at,deleted_by,disposal,taken_by,logistics,reason,restored_at,restored_by")
        .order("deleted_at", { ascending: false })
        .order("id", { ascending: true }));
  } catch (e) {
    throw new Error(archiveTableMissing(e) ? ARCHIVE_SETUP_MSG : e.message || "Couldn't load the deleted parts.");
  }
  return rows.map(rowToDeletedPart);
}

/* Put a deleted part back exactly as it was: same code, details, photos, price and the
   quantity it had when it was deleted. The entry stays in the list, marked restored. */
export async function restoreDeletedPart(id, byName) {
  const { data: rec, error: rerr } = await shopFrom("deleted_parts")
    .select("id,code,name,qty,snapshot,restored_at")
    .eq("id", id)
    .single();
  if (rerr) throw new Error(archiveTableMissing(rerr) ? ARCHIVE_SETUP_MSG : rerr.message || "Couldn't find that deleted part.");
  if (rec.restored_at) throw new Error(`${rec.code} was already put back.`);

  const { data: existing } = await shopFrom("inventory").select("code").eq("code", rec.code).maybeSingle();
  if (existing) {
    throw new Error(`There is already a part with the code ${rec.code} on the list, so this one can't be put back.`);
  }

  const row = { ...rec.snapshot };
  delete row.updated_at;                       // the database stamps it afresh
  const { error: ierr } = await shopFrom("inventory").insert(row);
  if (ierr) throw ierr;

  await shopFrom("deleted_parts")
    .update({ restored_at: new Date().toISOString(), restored_by: byName || null })
    .eq("id", id);

  const qty = Number(rec.snapshot?.qty) || 0;
  await addNotification({ type: "new_item", code: rec.code, name: rec.name, qty, by_name: byName, remaining: qty });
  await addMovement({
    code: rec.code, type: "new_item", qty, by_name: byName, remaining: qty,
    reason: "Put back — deletion undone",
  });
  return { code: rec.code, name: rec.name, qty };
}

/* ---- BULK ACTIONS: one notification for the whole batch ----
   Each part is still written to inventory and to stock_movements
   individually - only the notification is summarised, because that feed
   is read by a person and twenty near-identical lines drown out
   everything else in it. */

/* Remove several parts that are leaving together, for the same reason.
   Returns what went, so the caller can report it. */
export async function deleteItemsBulk(codes, byName, disposal = {}) {
  const gone = [];
  const failed = [];
  for (const code of codes) {
    try {
      gone.push(await deleteItem(code, byName, disposal, { batch: true }));
    } catch (e) {
      failed.push({ code, message: e.message || String(e) });
    }
  }
  if (gone.length) {
    await addBatchNotification({
      type: "delete",
      by_name: byName,
      parts: gone,
      extra: {
        disposal: disposal.disposal || null,
        taken_by: disposal.takenBy || null,
        logistics: disposal.logistics || null,
      },
    });
  }
  return { gone, failed };
}

/* Add the same quantity to several parts at once. */
export async function addStockBulk(codes, amount, byName) {
  const done = [];
  const failed = [];
  for (const code of codes) {
    try {
      const remaining = await addStock(code, amount, byName, "", { batch: true });
      done.push({ code, name: await itemName(code), qty: amount, remaining });
    } catch (e) {
      failed.push({ code, message: e.message || String(e) });
    }
  }
  if (done.length) {
    await addBatchNotification({ type: "stock", by_name: byName, parts: done });
  }
  return { done, failed };
}

/* ---- PUTTING A PRICE ON THE SHELF ----

   One part, price only. Written as its own update rather than through updateItem so
   the request carries the single column it means to change and can record the old
   and new price together. updateItem also supports safe partial patches now, but
   this path remains useful for price-specific audit details.

   The ledger line is the point of doing it this way at all. A price that changed and
   cannot be traced to who changed it and when is the same argument every month, so
   `from -> to` goes in the reason text and stays there. */
export async function setPrice(code, price, byName, { batch = false, from = null } = {}) {
  const to = Math.round(Number(price) || 0);
  if (!(to > 0)) throw new Error("A price has to be more than zero.");
  const { data, error } = await shopFrom("inventory")
    .update({ price: to })
    .eq("code", code)
    .select()
    .single();
  if (error) throw error;
  const was = from === null ? "" : `${Number(from) || 0} → `;
  await addMovement({ code, type: "adjust", by_name: byName, reason: `Price ${was}${to}` });
  if (!batch) await addNotification({ type: "adjust", code, name: data?.name || "", by_name: byName });
  return rowToItem(data);
}

/* A whole group, or several. `changes` is what planPrices() in lib/pricing.js worked
   out: [{ code, name, from, to }]. Same shape as deleteItemsBulk and addStockBulk —
   every part gets its own ledger line, the feed gets one entry, and a part that fails
   is named rather than silently missing from the count. */
export async function setPricesBulk(changes = [], byName) {
  const done = [];
  const failed = [];
  for (const c of changes) {
    try {
      await setPrice(c.code, c.to, byName, { batch: true, from: c.from });
      done.push({ code: c.code, name: c.name || "", qty: 0, from: c.from, to: c.to });
    } catch (e) {
      failed.push({ code: c.code, message: e.message || String(e) });
    }
  }
  if (done.length) {
    await addBatchNotification({ type: "adjust", by_name: byName, parts: done });
  }
  return { done, failed };
}

/* The single summary entry that stands in for a whole batch.
   `parts` is [{code, name, qty}] - everything the batch touched. */
export async function addBatchNotification({ type, by_name, parts, extra = {} }) {
  const codes = parts.map((p) => p.code).filter(Boolean);
  const units = parts.reduce((s, p) => s + (Number(p.qty) || 0), 0);
  await addNotification({
    type,
    by_name,
    // The code column names the batch rather than a part, so the feed
    // never shows one part's code as if it were the whole action.
    code: `${codes.length} parts`,
    name: batchSummaryName(type, parts),
    qty: units || null,
    batch_count: codes.length,
    batch_codes: codes,
    ...extra,
  });
}

/* ONE email for a whole batch, as a small table of what changed - rather
   than one message per part, which filled the owner's inbox and made the
   batch harder to read, not easier. */
export function emailBatch(type, parts, byName) {
  if (!parts.length) return;
  const what = { new_item: "added to inventory", delete: "removed from inventory", stock: "restocked" }[type] || type;
  const units = parts.reduce((s, p) => s + (Number(p.qty) || 0), 0);
  const rows = parts
    .map(
      (p) =>
        `<tr><td style="padding:3px 10px 3px 0"><b>${p.code}</b></td>` +
        `<td style="padding:3px 10px 3px 0">${p.name || ""}</td>` +
        `<td style="padding:3px 0">${p.qty ?? ""}</td></tr>`
    )
    .join("");
  emailAdmin(
    `${shopName()} — ${parts.length} part${parts.length !== 1 ? "s" : ""} ${what}`,
    `<b>${parts.length} part${parts.length !== 1 ? "s" : ""}</b> ${what} in one go` +
      (units ? `, ${units} unit${units !== 1 ? "s" : ""} in total` : "") +
      `.<br><br><table style="border-collapse:collapse;font-size:13px">` +
      `<tr><th align="left" style="padding:0 10px 4px 0">Code</th>` +
      `<th align="left" style="padding:0 10px 4px 0">Part</th>` +
      `<th align="left" style="padding:0 0 4px 0">Qty</th></tr>${rows}</table>`,
    byName
  );
}

/* A one-line description of a batch, e.g.
   "12 parts added - Toyota, Mazda and 2 other makes". Falls back to the
   part names when they share no make, so the line is never empty. */
function batchSummaryName(type, parts) {
  const verb = { new_item: "added", delete: "removed", stock: "restocked", adjust: "changed" }[type] || type;
  const n = parts.length;
  const makes = [...new Set(
    parts.map((p) => String(p.name || "").split(/[-–—]/)[1]?.trim().split(/\s+/)[0]).filter(Boolean)
  )];
  let who = "";
  if (makes.length === 1) who = ` — ${makes[0]}`;
  else if (makes.length === 2) who = ` — ${makes[0]} and ${makes[1]}`;
  else if (makes.length > 2) who = ` — ${makes[0]}, ${makes[1]} and ${makes.length - 2} other make${makes.length - 2 !== 1 ? "s" : ""}`;
  return `${n} part${n !== 1 ? "s" : ""} ${verb}${who}`;
}

/* ---- STOCK CHANGES (atomic, via DB functions) ---- */
export async function addStock(code, amount, byName, supplier = "", { batch = false } = {}) {
  const { data: newQty, error } = await shopRpc("add_stock", { p_code: code, p_amount: amount });
  if (error) throw error;
  if (supplier) await shopFrom("inventory").update({ supplier }).eq("code", code);
  const name = await itemName(code);
  // A bulk restock gets one summary from addStockBulk instead.
  if (!batch) await addNotification({ type: "stock", code, name, qty: amount, by_name: byName, remaining: newQty });
  await addMovement({ code, type: "stock", qty: amount, by_name: byName, remaining: newQty, supplier });
  return newQty;
}

async function legacySellItem({ code, qty, buyer, phone, paid, total, method = "Cash", deduct = true, sourceBranch = "" }, byName) {
  let newQty = null;
  if (deduct) {
    // Sold from THIS branch — atomically reduce our stock.
    const { data, error } = await shopRpc("sell_item", { p_code: code, p_qty: qty });
    if (error) throw error;
    newQty = data;
  } else {
    // Sold from another branch — record the sale but leave our stock untouched.
    const { data } = await shopFrom("inventory").select("qty").eq("code", code).single();
    newQty = data?.qty ?? null;
  }
  const name = await itemName(code);
  const reason = deduct ? undefined : `From ${sourceBranch || "another branch"} — not deducted here`;
  await addNotification({ type: "sale", code, name, qty, by_name: byName, buyer, phone, paid, total, remaining: newQty });
  await addMovement({ code, type: "sale", qty, by_name: byName, buyer, paid, remaining: newQty, reason });
  /* sales.method arrives with finance.sql. Until that has been run the column
     isn't there and naming it would throw away the whole sale row — so the
     sale is written without it rather than lost. */
  const saleRow = { code, name, qty, buyer, phone, paid, total, by_name: byName, method: method || "Cash" };
  let saleErr = (await shopFrom("sales").insert(saleRow)).error;
  if (saleErr && (saleErr.code === "PGRST204" || /method/.test(saleErr.message || ""))) {
    const { method: _drop, ...noMethod } = saleRow;
    saleErr = (await shopFrom("sales").insert(noMethod)).error;
  }
  // Not thrown: the stock is already deducted and the movement logged, so
  // failing the call now would tell staff the sale didn't happen when it did.
  if (saleErr) console.error("sale insert failed", saleErr);
  emailAdmin(
    `${shopName()} — stock sold: ${code}`,
    `Stock was deducted from a sale:<br><br><b>${code}</b> — ${name}<br>Sold: ${qty} (remaining: ${newQty})<br>` +
      `Customer: ${buyer || "—"}${phone ? " · " + phone : ""}<br>Total: KES ${Number(total || 0).toLocaleString()} — ${paid ? "Paid" : "Pending"}`,
    byName
  );
  return newQty;
}

/* A sale entered by hand: a part that is not on the list, and/or a sale that happened
   on another day. The sale row carries the date it REALLY happened (`ts`), and every
   report, cash book and sales list reads that column, so a sale entered today for three
   months ago appears three months ago and not today.

   A part not on the list is stored under the code MANUAL with the typed name, so it
   still prints, totals and reports like any other sale; nothing is added to stock.
   Stock is only reduced when asked, and only for a part that really is on the list. */
async function legacyRecordManualSale(
  { when, code = "", name, qty, unitPrice, buyer = "", phone = "", paid = true,
    method = "Cash", deduct = false },
  byName
) {
  const q = Math.max(1, Math.floor(Number(qty) || 1));
  const price = Math.max(0, Number(unitPrice) || 0);
  const total = q * price;
  const ts = (when instanceof Date && !isNaN(when) ? when : new Date()).toISOString();
  const backdated = Date.now() - new Date(ts).getTime() > 24 * 3600 * 1000;
  const inStock = Boolean(code) && code !== "MANUAL";
  const saleCode = inStock ? code : "MANUAL";
  const saleName = String(name || "").trim() || saleCode;

  let remaining = null;
  if (inStock && deduct) {
    const { data, error } = await shopRpc("sell_item", { p_code: code, p_qty: q });
    if (error) throw error;
    remaining = data;
  }

  const row = { ts, code: saleCode, name: saleName, qty: q, buyer, phone, paid, total,
                by_name: byName, method: method || "Cash" };
  let { error } = await shopFrom("sales").insert(row);
  if (error && (error.code === "PGRST204" || /method/.test(error.message || ""))) {
    const { method: _drop, ...noMethod } = row;
    ({ error } = await shopFrom("sales").insert(noMethod));
  }
  if (error) {
    throw new Error(
      "The sale was not saved: " + (error.message || "unknown error") +
      (inStock && deduct ? " (stock was already reduced — correct the count in Edit Parts)" : ""));
  }

  if (inStock) {
    await addMovement({
      ts, code, type: "sale", qty: q, by_name: byName, buyer, paid, remaining,
      reason: backdated ? "Entered later for an earlier date" + (deduct ? "" : " — stock not changed") : undefined,
    });
  }
  /* The activity feed is "what happened today": a sale from three months ago does not
     belong in it, and would also email the owner about a sale that is old news. */
  if (!backdated) {
    await addNotification({ type: "sale", code: saleCode, name: saleName, qty: q, by_name: byName,
                            buyer, phone, paid, total, remaining });
  }
  return { total, ts };
}

/* ---------------------------------------------------------
   SELLING — online, offline, and "to be collected"

   sellItem (the Sell screen) and recordManualSale (a part not on the list, or a sale
   for an earlier date) both end up in postSale. postSale sends ONE database call,
   record_sale_synced, which saves the sale, takes the stock off and logs the
   movement in a single transaction, keyed by a random `ref`.

   - With signal: it goes straight through.
   - Without signal (or if the call dies on the way): the sale is kept on the phone
     (offlineQueue.js) and sent when the signal returns. Because the ref is the same,
     sending twice can never deduct twice.
   - On a database that has not had supabase/sale_collection_offline.sql run yet, the
     old two-step path is used, unchanged, so nothing stops working in the meantime.
     (Collection details need the migration; asking for them without it says so.)

   `collection` is optional everywhere:
     { fulfilment: "pending" | "collected", collector_name, collector_phone,
       collector_id_no, collect_on: "YYYY-MM-DD", collected_at }
   Leave it out and the sale is an ordinary collected one.
--------------------------------------------------------- */
const RECENT_MS = 24 * 3600 * 1000;

async function rpcRecordSale(s) {
  return supabase.rpc("record_sale_synced", {
    p_shop: s.shopId || currentShopId(),
    p_ref: s.ref,
    p_code: s.code || "MANUAL",
    p_name: s.name,
    p_qty: s.qty,
    p_buyer: s.buyer || "",
    p_phone: s.phone || "",
    p_paid: s.paid !== false,
    p_total: Number(s.total) || 0,
    p_by: s.by || "",
    p_method: s.method || "Cash",
    p_ts: s.ts || null,
    p_deduct: Boolean(s.deduct),
    p_collection: s.collection || null,
    p_reason: s.reason || null,
  });
}

function keepOnPhone(sale) {
  const entry = { ...sale, ts: sale.ts || new Date().toISOString() };
  try {
    enqueueSale(entry);
  } catch {
    throw new Error(
      "There is no signal and this phone has no room left to keep the sale, so it was NOT saved. " +
      "Write it down and enter it when the signal is back."
    );
  }
  return { queued: true, remaining: null, total: entry.total, ts: entry.ts };
}

/* Notification + owner email, once, after the database has the sale. Skipped for a
   sale from another shop's session (the phone switched shops while it waited) and
   for old sales — the feed is "what happened today". */
async function afterSale(sale, data) {
  if (data?.duplicate) return;
  if (sale.shopId && sale.shopId !== currentShopId()) return;
  const when = sale.ts ? new Date(sale.ts).getTime() : Date.now();
  if (Date.now() - when > RECENT_MS) return;
  const code = sale.code || "MANUAL";
  await addNotification({
    type: "sale", code, name: sale.name, qty: sale.qty, by_name: sale.by,
    buyer: sale.buyer, phone: sale.phone, paid: sale.paid, total: sale.total,
    remaining: data?.remaining ?? null,
  }).catch(() => {});
  if (sale.kind === "sell") {
    emailAdmin(
      `${shopName()} — stock sold: ${code}`,
      `Stock was deducted from a sale:<br><br><b>${code}</b> — ${sale.name}<br>Sold: ${sale.qty}` +
        `${data?.remaining != null ? ` (remaining: ${data.remaining})` : ""}<br>` +
        `Customer: ${sale.buyer || "—"}${sale.phone ? " · " + sale.phone : ""}<br>` +
        `Total: KES ${Number(sale.total || 0).toLocaleString()} — ${sale.paid ? "Paid" : "Pending"}` +
        `${sale.collection?.fulfilment === "pending" ? "<br>Goods: to be collected" : ""}`,
      sale.by
    );
  }
}

const hasCollectionDetails = (c) => Boolean(c) && (
  c.fulfilment === "pending" || c.collector_name || c.collector_phone || c.collector_id_no || c.collect_on);

async function postSale(sale, legacy) {
  const shopId = currentShopId();
  const s = { ...sale, ref: sale.ref || newRef(), shopId };
  if (!shopId) {
    if (hasCollectionDetails(s.collection)) {
      throw new Error("Open your shop's own link and sign in before using collection details.");
    }
    return { queued: false, remaining: await legacy(), total: s.total, ts: s.ts };
  }
  if (isOffline()) return keepOnPhone(s);

  let res;
  try { res = await rpcRecordSale(s); } catch (e) { res = { error: e, status: 0 }; }
  const { data, error, status } = res;
  if (!error) {
    await afterSale(s, data);
    return { queued: false, remaining: data?.remaining ?? null, total: s.total, ts: s.ts,
             saleId: data?.sale_id, short: Boolean(data?.short) };
  }
  if (error.code === "PGRST202" || /could not find the function/i.test(error.message || "")) {
    if (hasCollectionDetails(s.collection)) {
      throw new Error("Run supabase/sale_collection_offline.sql in the Supabase SQL editor to switch collection details on.");
    }
    return { queued: false, remaining: await legacy(), total: s.total, ts: s.ts };
  }
  if (isNetworkError(error, status)) return keepOnPhone(s);
  throw error;
}

export async function sellItem(args, byName) {
  const { qty, buyer = "", phone = "", paid, total, method = "Cash",
          deduct = true, sourceBranch = "", collection = null, when = null, fromMain = null } = args;
  let code = args.code;
  let movedFrom = "";
  if (fromMain) {
    /* The part is on the MAIN shop's shelf. Move it here first, then sell it as an
       ordinary sale of this shop's own stock, so the receipt, Undo, M-Pesa and the
       books treat it like any other sale. Needs a connection: a move cannot be
       queued on a phone, because the main shop's count has to be checked now. */
    if (isOffline()) throw new Error("Taking a part from the main shop needs a connection. Try again when there is signal.");
    const moved = await pullFromMain({ code: fromMain.code || code, qty, when, note: "Taken for a sale" }, byName);
    code = moved.toCode;
    movedFrom = moved.fromName || "the main shop";
  }
  const name = args.name || (isOffline() ? code : await itemName(code));
  return postSale({
    kind: "sell", code, name, qty, buyer, phone, paid, total, method, deduct: fromMain ? true : deduct,
    by: byName, collection,
    ts: when instanceof Date && !isNaN(when) ? when.toISOString() : null,
    reason: fromMain ? `Supplied by ${movedFrom} — moved here for this sale`
      : deduct ? undefined : `From ${sourceBranch || "another branch"} — not deducted here`,
  }, () => legacySellItem({ code, qty, buyer, phone, paid, total, method, deduct: fromMain ? true : deduct, sourceBranch }, byName));
}

export async function recordManualSale(args, byName) {
  const { when, code = "", name, qty, unitPrice, buyer = "", phone = "", paid = true,
          method = "Cash", deduct = false, collection = null } = args;
  const q = Math.max(1, Math.floor(Number(qty) || 1));
  const price = Math.max(0, Number(unitPrice) || 0);
  const date = when instanceof Date && !isNaN(when) ? when : new Date();
  const inStock = Boolean(code) && code !== "MANUAL";
  const saleName = String(name || "").trim() || (inStock ? code : "MANUAL");
  const res = await postSale({
    kind: "manual", code: inStock ? code : "MANUAL", name: saleName, qty: q, buyer, phone,
    paid, total: q * price, method, deduct: inStock && deduct, by: byName, collection,
    ts: date.toISOString(),
  }, () => legacyRecordManualSale(args, byName));
  return { ...res, total: q * price, ts: date.toISOString() };
}

/* Send what is waiting. Stops at the first sign the network is down (the rest would
   fail the same way); a sale the database refuses for its own reasons is marked
   failed so it shows in the bar and cannot block the ones behind it. */
let flushing = false;
export async function flushOfflineSales() {
  if (flushing) return { sent: 0, left: queuedSales().filter((s) => !s.failed).length };
  flushing = true;
  let sent = 0;
  try {
    for (const s of queuedSales()) {
      if (s.failed) continue;
      if (isOffline()) break;
      bumpTries(s.ref);
      let res;
      try { res = await rpcRecordSale(s); } catch (e) { res = { error: e, status: 0 }; }
      const { data, error, status } = res;
      if (!error) {
        removeSale(s.ref);
        sent++;
        await afterSale(s, data);
        continue;
      }
      if (isNetworkError(error, status) || isAuthError(error, status)) break;
      markFailed(s.ref, error.message || "The shop's database did not accept it");
    }
  } finally {
    flushing = false;
  }
  return { sent, left: queuedSales().filter((s) => !s.failed).length };
}

/* Called once by the app. Tries now, when the phone says it is back online, and
   every 20 seconds while anything is waiting. Returns the function that stops it. */
export function startOfflineSync(onSynced) {
  const tick = async () => {
    if (isOffline() || !queuedSales().some((s) => !s.failed)) return;
    const r = await flushOfflineSales();
    if (r.sent) onSynced?.(r);
  };
  window.addEventListener("online", tick);
  const id = setInterval(tick, 20000);
  tick();
  return () => { window.removeEventListener("online", tick); clearInterval(id); };
}

/* Mark goods collected / not yet collected, or fill in who. Any staff member of the
   shop may do this — it moves no money and no stock — and every change is recorded. */
export async function setSaleCollection(saleId, patch, byName) {
  const { data, error } = await supabase.rpc("set_sale_collection", {
    p_sale_id: saleId, p_by: byName, p_patch: patch,
  });
  if (error) {
    if (/set_sale_collection|schema cache|could not find/i.test(error.message || "") &&
        !/signed in|returned|nothing/i.test(error.message || "")) {
      throw new Error("Run supabase/sale_collection_offline.sql in the Supabase SQL editor to switch collection details on.");
    }
    throw error;
  }
  return data;
}

export async function adjustQty(code, newQty, reason, byName, { batch = false } = {}) {
  const { data: qty, error } = await shopRpc("set_qty", { p_code: code, p_qty: newQty });
  if (error) throw error;
  const name = await itemName(code);
  /* A bulk change gets one summary from its caller instead. Forty parts
     announced one at a time buries everything else that happened today — which
     is the pile-up the shop complained about over bulk stock. The MOVEMENT is
     always written, batch or not: the ledger is the record of what happened to
     each part and must never be summarised away. */
  if (!batch) await addNotification({ type: "adjust", code, name, qty: newQty, by_name: byName, remaining: qty });
  await addMovement({ code, type: "adjust", qty: newQty, by_name: byName, reason, remaining: qty });
  return qty;
}

async function itemName(code) {
  const { data } = await shopFrom("inventory").select("name").eq("code", code).single();
  return data?.name || code;
}

/* ---- CATEGORIES THE SHOP ADDS ITSELF ----
   The built-in thirteen are in data.js; these are the extra sections an admin
   creates in Settings (boot lights, hinges, bulbs, headlight computers…).
   See supabase/part_categories.sql. */

export async function fetchPartCategories() {
  const cols = "key,label,shelf,color,sort,created_by,created_at";
  const run = (c) =>
    shopFrom("part_categories")
      .select(c)
      .order("sort", { ascending: true })
      .order("created_at", { ascending: true });

  let { data, error } = await run(`${cols},parent`);
  /* 42703 is "column does not exist". `parent` arrived with
     supabase/subcategories_and_per_shop_admins.sql, so a database built from the
     older part_categories.sql alone has not got it. Asking again without it
     costs one round trip on that database only, and the alternative is every
     section in the shop disappearing because of a feature about headings. */
  if (error && (error.code === "42703" || /parent/i.test(error.message || ""))) {
    ({ data, error } = await run(cols));
  }
  if (error) throw error;
  return (data || []).map((c) => ({
    key: c.key,
    label: c.label,
    shelf: c.shelf || "",
    color: c.color || "#6B7480",
    parent: c.parent ? String(c.parent).toUpperCase() : null,
    createdBy: c.created_by || "",
    custom: true,
  }));
}

export async function addPartCategory({ key, label, shelf, color, parent }, byName) {
  const { data, error } = await shopFrom("part_categories")
    .insert({
      key: String(key || "").toUpperCase(),
      label: String(label || "").trim(),
      shelf: shelf || null,
      color: color || null,
      parent: parent ? String(parent).toUpperCase() : null,
      created_by: byName || null,
    })
    .select()
    .single();
  /* 23505 is a duplicate key. Two people naming a section at the same moment
     is an ordinary thing to happen in a shop, and "duplicate key value
     violates unique constraint" tells the person nothing they can act on. */
  if (error) {
    if (error.code === "23505") {
      throw new Error(`The code ${String(key).toUpperCase()} is already in use — try a different one.`);
    }
    throw error;
  }
  return {
    key: data.key,
    label: data.label,
    shelf: data.shelf || "",
    color: data.color || "#6B7480",
    parent: data.parent || null,
    custom: true,
  };
}

/* Rename a section, recolour it, or move it inside another one. The KEY is
   deliberately not editable: it is stamped into every code that category has
   ever issued, so changing it would leave the existing parts pointing at a
   category that no longer exists. The label is only what it's called, and the
   parent is only where it is listed, so both can change freely.

   Pass parent: null to bring a section back out to the top. */
export async function updatePartCategory(key, { label, shelf, color, parent }) {
  const patch = {};
  if (label !== undefined) patch.label = String(label).trim();
  if (shelf !== undefined) patch.shelf = shelf || null;
  if (color !== undefined) patch.color = color || null;
  if (parent !== undefined) patch.parent = parent ? String(parent).toUpperCase() : null;
  if (!Object.keys(patch).length) return;
  const { error } = await shopFrom("part_categories").update(patch).eq("key", key);
  if (error) throw error;
}

/* Put a section inside another one, or take it back out.
   `cat` is the whole category object, not just its key, and that is the point:
   the built-in sections in data.js have never had a row in this table, so there
   may be nothing to update. When there isn't, one is written — carrying the
   built-in's own label, shelf and colour, because the table needs a label and
   mergeCategories ignores all three in favour of the built-in anyway. The row
   exists for exactly one purpose: to remember where the shop filed it. */
export async function setCategoryParent(cat, parent, byName) {
  const key = String(cat?.key || "").toUpperCase();
  if (!key) throw new Error("Which section?");
  const p = parent ? String(parent).toUpperCase() : null;
  if (p === key) throw new Error("A section cannot be inside itself.");

  const { data, error } = await shopFrom("part_categories")
    .update({ parent: p })
    .eq("key", key)
    .select("key");
  if (error) throw error;
  if (data && data.length) return p;

  // Nothing to update, and nothing to write either: taking a built-in out of a
  // section it was never in is already true.
  if (!p) return null;

  const { error: insErr } = await shopFrom("part_categories").insert({
    key,
    label: String(cat.label || key).trim(),
    shelf: cat.shelf || null,
    color: cat.color || null,
    parent: p,
    created_by: byName || null,
  });
  if (insErr) throw insErr;
  return p;
}

/* Remove a section. The database refuses two cases and says which — it holds
   other sections, or real stock is still filed under it — so the sentence it
   returns or throws is the whole value of the call, and it is shown as-is.
   See section 8 of supabase/subcategories_and_per_shop_admins.sql. */
export async function deletePartCategory(key) {
  const { data, error } = await shopRpc("delete_part_category", {
    p_key: String(key || "").toUpperCase(),
  });
  if (error) throw new Error(error.message || "That section could not be removed.");
  return data || "Section removed.";
}

/* Live-subscribe to added/renamed categories. A section created on the counter
   phone has to reach the workshop phone, or the second person cannot file the
   part they are holding. Returns an unsubscribe function. */
export function subscribePartCategories(onChange) {
  const ch = supabase
    .channel("part-categories-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "part_categories" }, (p) => onChange(p))
    .subscribe();
  return () => supabase.removeChannel(ch);
}

/* ---- NOTIFICATIONS ---- */
// Map a DB row to the shape the UI components already expect
// (ts as a millisecond number, `by` instead of `by_name`).
export function rowToNotif(r) {
  return {
    id: r.id,
    ts: new Date(r.ts).getTime(),
    type: r.type,
    code: r.code,
    name: r.name,
    qty: r.qty,
    by: r.by_name,
    buyer: r.buyer,
    phone: r.phone,
    paid: r.paid,
    total: r.total,
    remaining: r.remaining,
    // Set once a sale has been undone (see undo_and_activity.sql).
    returnedAt: r.returned_at ? new Date(r.returned_at).getTime() : null,
    returnedBy: r.returned_by || null,
    // Where deleted stock went, and who moved it (see delete_reason.sql).
    disposal: r.disposal || "",
    takenBy: r.taken_by || "",
    logistics: r.logistics || "",
    // Set when this one entry summarises a bulk action (batch_notifications.sql).
    batchCount: r.batch_count || 0,
    batchCodes: Array.isArray(r.batch_codes) ? r.batch_codes : [],
  };
}

/* How many parts an entry accounts for. A bulk summary stands for its
   whole batch, so totals must add this rather than count rows - otherwise
   twenty parts added together would report as one. */
export const notifWeight = (n) => Number(n.batchCount) || 1;
export function rowToMovement(r) {
  return {
    ts: new Date(r.ts).getTime(),
    type: r.type,
    qty: r.qty,
    by: r.by_name,
    buyer: r.buyer,
    supplier: r.supplier,
    reason: r.reason,
    paid: r.paid,
    remaining: r.remaining,
    disposal: r.disposal || "",
    takenBy: r.taken_by || "",
    logistics: r.logistics || "",
  };
}

export async function fetchNotifications(limit = 200) {
  const { data, error } = await shopFrom("notifications")
    .select("*")
    .order("ts", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map(rowToNotif);
}
/* Columns added by a later migration. If delete_reason.sql hasn't been run
   on this database yet, an insert naming them fails outright — and losing
   the whole log entry would be far worse than losing the extra detail. So
   on that one error we drop them and write the entry anyway. */
const LATER_COLUMNS = [
  "disposal", "taken_by", "logistics",
  // batch_notifications.sql — a bulk action writes one summary entry
  "batch_count", "batch_codes",
];
const isMissingColumn = (error) =>
  error?.code === "PGRST204" ||
  LATER_COLUMNS.some((c) => String(error?.message || "").includes(`'${c}'`) ||
                            String(error?.message || "").includes(`"${c}"`));
function withoutLaterColumns(row) {
  const out = { ...row };
  for (const c of LATER_COLUMNS) delete out[c];
  return out;
}

export async function addNotification(n) {
  let { error } = await shopFrom("notifications").insert(n);
  if (error && isMissingColumn(error)) {
    ({ error } = await shopFrom("notifications").insert(withoutLaterColumns(n)));
  }
  if (error) console.error("notification insert failed", error);
}

/* Record a login so the main shop can see who signed in and when.
   Also triggers the (optional) email alert via a Supabase Edge Function. */
export async function logLogin(who) {
  await addNotification({ type: "login", name: who, by_name: who });
  // Best-effort email alert; ignored if the function isn't deployed.
  try {
    /* `shop` so the email says which shop the person signed in to. One owner reads
       alerts from both, and "somebody logged in" without saying where is not an
       alert, it is a shrug. */
    await supabase.functions.invoke("notify-login", {
      body: { who, at: new Date().toISOString(), shop: shopName() },
    });
  } catch {
    /* Edge Function not set up yet — the in-app log above still works. */
  }
}

/* Best-effort admin email for inventory events (new item, stock sold).
   Fire-and-forget: never blocks or fails the underlying action. */
export function emailAdmin(subject, message, who) {
  try {
    supabase.functions
      .invoke("notify-admin", { body: { subject, message, who, shop: shopName() } })
      .catch(() => {});
  } catch {
    /* function not deployed yet — in-app notifications still record everything */
  }
}

/* ---- STOCK MOVEMENTS ---- */
export async function fetchMovements(code) {
  return fetchAllRows(() => {
    let q = shopFrom("stock_movements").select("*")
      .order("ts", { ascending: false }).order("id", { ascending: true });
    if (code) q = q.eq("code", code);
    return q;
  });
}
export async function addMovement(m) {
  let { error } = await shopFrom("stock_movements").insert(m);
  if (error && isMissingColumn(error)) {
    ({ error } = await shopFrom("stock_movements").insert(withoutLaterColumns(m)));
  }
  if (error) console.error("movement insert failed", error);
}

/* ---- QUOTATIONS ---- */
export function rowToQuote(r) {
  return {
    id: r.id,
    number: r.number,
    ts: new Date(r.ts).getTime(),
    customer: r.customer || "",
    phone: r.phone || "",
    lines: Array.isArray(r.lines) ? r.lines : [],
    subtotal: Number(r.subtotal) || 0,
    discount: Number(r.discount) || 0,
    total: Number(r.total) || 0,
    status: r.status || "Draft",
    by: r.created_by || "",
  };
}

// Build the next human-friendly quote number: QT-<year>-<0000>.
// Uses the DB function (atomic, and told which shop — see shopRpc); falls back to
// counting this shop's own quotes if the function isn't deployed.
async function nextQuoteNumber() {
  const { data, error } = await shopRpc("next_quote_number");
  if (!error && data) return data;
  const year = new Date().getFullYear();
  const { count } = await shopFrom("quotes").select("*", { count: "exact", head: true });
  return `QT-${year}-${String((count || 0) + 1).padStart(4, "0")}`;
}

export async function fetchQuotes(limit = 200) {
  const { data, error } = await shopFrom("quotes")
    .select("*")
    .order("ts", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map(rowToQuote);
}

export async function saveQuote(q, byName) {
  const number = await nextQuoteNumber();
  const row = {
    number,
    customer: q.customer || null,
    phone: q.phone || null,
    lines: q.lines || [],
    subtotal: q.subtotal || 0,
    discount: q.discount || 0,
    total: q.total || 0,
    status: q.status || "Sent",
    created_by: byName || null,
  };
  const { data, error } = await shopFrom("quotes").insert(row).select().single();
  if (error) throw error;
  return rowToQuote(data);
}

export async function setQuoteStatus(id, status) {
  const { error } = await shopFrom("quotes").update({ status }).eq("id", id);
  if (error) throw error;
}

/* ---- RECEIPTS ---- */
export function rowToReceipt(r) {
  return {
    id: r.id,
    number: r.number,
    ts: new Date(r.ts).getTime(),
    customer: r.customer || "",
    phone: r.phone || "",
    lines: Array.isArray(r.lines) ? r.lines : [],
    subtotal: Number(r.subtotal) || 0,
    discount: Number(r.discount) || 0,
    total: Number(r.total) || 0,
    paid: Number(r.paid) || 0,
    method: r.method || "",
    vat: Number(r.vat) || 0,
    vatRate: Number(r.vat_rate) || 0,
    kraPin: r.kra_pin || "",
    buyerPin: r.buyer_pin || "",
    buyerName: r.buyer_name || "",
    docType: r.doc_type || "Receipt",
    stamp: r.stamp || "",
    customerType: r.customer_type || "",
    /* Where the figures came from, when they weren't typed. `fromQuote` is a
       quote number for the page; `fromSales` is the sale ids, so the same
       delivery cannot be receipted twice. Older receipts have neither — see
       supabase/receipt_sources.sql. */
    fromQuote: r.from_quote || "",
    fromSales: Array.isArray(r.from_sales) ? r.from_sales : [],
    deliveryFee: Number(r.delivery_fee) || 0,
    deliveryFeePayer: r.delivery_fee_payer || "",
    collectionStatus: r.collection_status || "not_requested",
    collectionMethod: r.collection_method || "",
    recipientName: r.recipient_name || "",
    recipientPhone: r.recipient_phone || "",
    collectionAt: r.collection_at ? new Date(r.collection_at).getTime() : 0,
    collectionSignature: r.collection_signature || "",
    collectionSignatureSource: r.collection_signature_source || "",
    collectionNote: r.collection_note || "",
    by: r.created_by || "",
  };
}

// Next human-friendly receipt number: RCP-<year>-<0000>.
async function nextReceiptNumber() {
  const { data, error } = await shopRpc("next_receipt_number");
  if (!error && data) return data;
  const year = new Date().getFullYear();
  const { count } = await shopFrom("receipts").select("*", { count: "exact", head: true });
  return `RCP-${year}-${String((count || 0) + 1).padStart(4, "0")}`;
}

export async function fetchReceipts(limit = 200) {
  const { data, error } = await shopFrom("receipts")
    .select("*")
    .order("ts", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map(rowToReceipt);
}

/* Customers whose PIN is already on an earlier receipt, matched by name or PIN. */
export async function findBuyers(term) {
  const t = String(term).replace(/[^\p{L}\p{N} .&'-]/gu, "").trim();
  if (t.length < 3) return [];
  const { data, error } = await shopFrom("receipts").select("buyer_pin,buyer_name")
    .not("buyer_pin", "is", null)
    .or(`buyer_name.ilike."%${t}%",buyer_pin.ilike."%${t}%"`)
    .order("ts", { ascending: false }).limit(50);
  if (error) throw error;
  const seen = new Map(data.map((r) => [r.buyer_pin, { pin: r.buyer_pin, name: r.buyer_name }]));
  return [...seen.values()].slice(0, 5);
}

export async function saveReceipt(rc, byName) {
  const number = await nextReceiptNumber();
  const row = {
    number,
    customer: rc.customer || null,
    phone: rc.phone || null,
    lines: rc.lines || [],
    subtotal: rc.subtotal || 0,
    discount: rc.discount || 0,
    total: rc.total || 0,
    paid: rc.paid || 0,
    method: rc.method || null,
    vat: rc.vat || 0,
    vat_rate: rc.vatRate || 0,
    kra_pin: rc.kraPin || null,
    doc_type: rc.docType || "Receipt",
    stamp: rc.stamp || null,
    customer_type: rc.customerType || null,
    from_quote: rc.fromQuote || null,
    from_sales: rc.fromSales || [],
    created_by: byName || null,
    // Sent only when used, so receipts still save before receipt_buyer_pin.sql is run.
    ...(rc.buyerPin ? { buyer_pin: rc.buyerPin, buyer_name: rc.buyerName } : {}),
  };
  /* The collection / delivery columns only exist once supabase/receipt_collection.sql
     has been run. Sending them on EVERY receipt made every receipt fail on a database
     that has not had it yet — so they travel only when this receipt actually uses one.
     Until then nothing changes, and once the migration is run they are written as
     soon as somebody fills them in. */
  const collection = {
    delivery_fee: Number(rc.deliveryFee) || 0,
    delivery_fee_payer: rc.deliveryFeePayer || null,
    collection_status: rc.collectionStatus && rc.collectionStatus !== "not_requested" ? rc.collectionStatus : null,
    collection_method: rc.collectionMethod || null,
    recipient_name: rc.recipientName || null,
    recipient_phone: rc.recipientPhone || null,
    collection_at: rc.collectionAt ? new Date(rc.collectionAt).toISOString() : null,
    collection_signature: rc.collectionSignature || null,
    collection_signature_source: rc.collectionSignatureSource || null,
    collection_note: rc.collectionNote || null,
  };
  for (const [k, v] of Object.entries(collection)) {
    if (v !== null && v !== 0) row[k] = v;
  }
  const { data, error } = await shopFrom("receipts").insert(row).select().single();
  if (error) {
    /* A database that has not had supabase/receipt_collection.sql run rejects the
       new columns by name. Say which file fixes it instead of showing a raw
       Postgres message to someone at the counter. */
    const usedCollection = Object.keys(collection).some((k) => k in row);
    if (usedCollection && /delivery_fee|collection_|recipient_|schema cache|does not exist/i.test(error.message || "")) {
      throw new Error("Delivery / signature details need a one-time database update. Run supabase/receipt_collection.sql in the Supabase SQL editor, then save again.");
    }
    throw error;
  }
  return rowToReceipt(data);
}

/* ============================================================
   CREDIT ACCOUNTS — garages that buy on credit.
   Charge = took goods (balance up). Payment = paid us (balance down).
   Every move is posted atomically via the post_credit_txn function.
   ============================================================ */
function rowToAccount(a) {
  return {
    id: a.id,
    name: a.name || "",
    contact: a.contact || "",
    phone: a.phone || "",
    balance: Number(a.balance) || 0,
    notes: a.notes || "",
    createdAt: a.created_at ? new Date(a.created_at).getTime() : 0,
    by: a.created_by || "",
  };
}

function rowToTxn(t) {
  return {
    id: t.id,
    accountId: t.account_id,
    ts: t.ts ? new Date(t.ts).getTime() : 0,
    kind: t.kind,                         // "charge" | "payment"
    amount: Number(t.amount) || 0,
    method: t.method || "",
    reference: t.reference || "",
    description: t.description || "",
    balanceAfter: Number(t.balance_after) || 0,
    by: t.by_name || "",
  };
}

export async function fetchCreditAccounts() {
  const { data, error } = await shopFrom("credit_accounts")
    .select("*")
    .order("name", { ascending: true });
  if (error) throw error;
  return data.map(rowToAccount);
}

export async function addCreditAccount({ name, contact, phone, notes }, byName) {
  const { data, error } = await shopFrom("credit_accounts")
    .insert({ name, contact: contact || null, phone: phone || null, notes: notes || null, created_by: byName || null })
    .select()
    .single();
  if (error) throw error;
  return rowToAccount(data);
}

export async function updateCreditAccount(id, patch) {
  const row = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.contact !== undefined) row.contact = patch.contact || null;
  if (patch.phone !== undefined) row.phone = patch.phone || null;
  if (patch.notes !== undefined) row.notes = patch.notes || null;
  const { error } = await shopFrom("credit_accounts").update(row).eq("id", id);
  if (error) throw error;
}

export async function deleteCreditAccount(id) {
  const { error } = await shopFrom("credit_accounts").delete().eq("id", id);
  if (error) throw error;
}

export async function fetchCreditTxns(accountId, limit = 300) {
  const { data, error } = await shopFrom("credit_txns")
    .select("*")
    .eq("account_id", accountId)
    .order("ts", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map(rowToTxn);
}

// Post a charge (took goods) or a payment (paid us). Returns the new balance.
export async function postCreditTxn({ accountId, kind, amount, method, reference, description }, byName) {
  const { data, error } = await supabase.rpc("post_credit_txn", {
    p_account: accountId,
    p_kind: kind,
    p_amount: amount,
    p_method: method || null,
    p_reference: reference || null,
    p_description: description || null,
    p_by: byName || null,
  });
  if (error) throw error;
  return Number(data) || 0;
}

export function subscribeCreditAccounts(onChange) {
  const ch = supabase
    .channel("credit_accounts_rt")
    .on("postgres_changes", { event: "*", schema: "public", table: "credit_accounts" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "credit_txns" }, onChange)
    .subscribe();
  return () => supabase.removeChannel(ch);
}

/* ============================================================
   BRANCH TRANSFERS — a log of stock moving between branches.
   LOG ONLY: recording a transfer does NOT change any stock count.
   ============================================================ */
function rowToTransfer(t) {
  return {
    id: t.id,
    ts: t.ts ? new Date(t.ts).getTime() : 0,
    direction: t.direction,               // "out" (taken) | "in" (received)
    otherBranch: t.other_branch || "",
    code: t.code || "",
    item: t.item || "",
    qty: Number(t.qty) || 0,
    note: t.note || "",
    by: t.by_name || "",
    /* A record made by transfer_stock / pull_from_main carries a ref shared by both
       shops' rows, and the stock really moved. One without it is the old note-only kind. */
    moved: Boolean(t.ref),
  };
}

export async function fetchTransfers(limit = 300) {
  const { data, error } = await shopFrom("transfers")
    .select("*")
    .order("ts", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map(rowToTransfer);
}

export async function addTransfer({ direction, otherBranch, code, item, qty, note }, byName) {
  const { data, error } = await shopFrom("transfers")
    .insert({
      direction,
      other_branch: otherBranch || null,
      code: code || null,
      item,
      qty: Number(qty) || 0,
      note: note || null,
      by_name: byName || null,
    })
    .select()
    .single();
  if (error) throw error;
  return rowToTransfer(data);
}

/* ---- REAL STOCK MOVES (supabase/stock_from_main.sql) ----
   The shops stock can move between: the main shop, its stores and Motomate. Empty when
   the file has not been run or this account is not in that group, which is how the
   screens know to stay hidden. */
export async function fetchStockGroup() {
  const { data, error } = await supabase.rpc("stock_group_shops");
  if (error) return [];
  return Array.isArray(data) ? data : [];
}

export async function transferStock({ fromShop, toShop, code, qty, when = null, note = "" }, byName) {
  const { data, error } = await supabase.rpc("transfer_stock", {
    p_from: fromShop, p_to: toShop, p_code: code, p_qty: Math.floor(Number(qty) || 0),
    p_when: when instanceof Date && !isNaN(when) ? when.toISOString() : null,
    p_note: note || null, p_by: byName || null,
  });
  if (error) throw moveError(error);
  return data;
}

/* What the main shop has, for the Sales screen. Read-only. */
export async function searchMainStock(query, limit = 20) {
  const { data, error } = await supabase.rpc("main_stock_search", { p_query: query || "", p_limit: limit });
  if (error) throw moveError(error);
  return (data || []).map(rowToItem);
}

export async function pullFromMain({ code, qty, when = null, note = "" }, byName) {
  const { data, error } = await supabase.rpc("pull_from_main", {
    p_to: currentShopId(), p_code: code, p_qty: Math.floor(Number(qty) || 0),
    p_when: when instanceof Date && !isNaN(when) ? when.toISOString() : null,
    p_note: note || null, p_by: byName || null,
  });
  if (error) throw moveError(error);
  return data;
}

function moveError(e) {
  if (e?.code === "PGRST202" || /could not find the function/i.test(e?.message || "")) {
    return new Error("Run supabase/stock_from_main.sql in the Supabase SQL editor to switch this on.");
  }
  return new Error(e?.message || String(e));
}

export async function deleteTransfer(id) {
  const { error } = await shopFrom("transfers").delete().eq("id", id);
  if (error) throw error;
}

export function subscribeTransfers(onChange) {
  const ch = supabase
    .channel("transfers_rt")
    .on("postgres_changes", { event: "*", schema: "public", table: "transfers" }, onChange)
    .subscribe();
  return () => supabase.removeChannel(ch);
}

/* ============================================================
   CUSTOMER REQUESTS — what people ask for at the counter.
   A notebook: recording one does NOT change any stock count. The ranking and the
   "did we have it" logic live in lib/requests.js; this is only the table.
   `key` is the same ask in a standard form ("premio headlight toyota"), so
   "Toyota Premio headlights" and "premio headlight" count as one thing.
   ============================================================ */
const REQUEST_OUTCOMES = ["sold", "had", "none"];

function rowToRequest(r) {
  return {
    id: r.id,
    ts: r.ts ? new Date(r.ts).getTime() : 0,
    text: r.text || "",
    key: r.key || requestKey(r.text),
    outcome: REQUEST_OUTCOMES.includes(r.outcome) ? r.outcome : "none",
    car: r.car || "",
    phone: r.phone || "",
    note: r.note || "",
    by: r.by_name || "",
  };
}

export async function fetchCustomerRequests(limit = 3000) {
  const { data, error } = await shopFrom("customer_requests")
    .select("*")
    .order("ts", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map(rowToRequest);
}

export async function addCustomerRequest({ text, outcome, car, phone, note }, byName) {
  const clean = String(text || "").trim();
  if (!clean) throw new Error("Type what the customer asked for.");
  const { data, error } = await shopFrom("customer_requests")
    .insert({
      text: clean,
      key: requestKey(clean),
      outcome: REQUEST_OUTCOMES.includes(outcome) ? outcome : "none",
      car: String(car || "").trim() || null,
      phone: String(phone || "").trim() || null,
      note: String(note || "").trim() || null,
      by_name: byName || null,
    })
    .select()
    .single();
  if (error) throw error;
  return rowToRequest(data);
}

export async function deleteCustomerRequest(id) {
  const { error } = await shopFrom("customer_requests").delete().eq("id", id);
  if (error) throw error;
}

export function subscribeCustomerRequests(onChange) {
  const ch = supabase
    .channel("customer_requests_rt")
    .on("postgres_changes", { event: "*", schema: "public", table: "customer_requests" }, onChange)
    .subscribe();
  return () => supabase.removeChannel(ch);
}

/* ---- SALES ---- */

/* A sales-register row in the same shape the activity feed uses, so a screen
   can read its figures from either source without caring which.

   Reports needs this. The feed is capped at 200 rows so it loads fast, which
   is right for "what happened today" and quietly wrong for "what did we take
   this year" — past a couple of weeks of trading, a month and a year read the
   same figures off the same ten days. */
export function rowToSale(r) {
  return {
    id: r.id,
    ts: new Date(r.ts).getTime(),
    type: "sale",
    code: r.code || "",
    name: r.name || "",
    qty: Number(r.qty) || 0,
    buyer: r.buyer || "",
    phone: r.phone || "",
    paid: Boolean(r.paid),
    total: Number(r.total) || 0,
    by: r.by_name || "",
    // Both arrive with later migrations; absent is fine, never fatal.
    method: r.method || "",
    returnedAt: r.returned_at ? new Date(r.returned_at).getTime() : null,
    // Arrive with supabase/edit_sale.sql; absent is fine.
    editedAt: r.edited_at ? new Date(r.edited_at).getTime() : null,
    editedBy: r.edited_by || "",
    // Arrive with supabase/sale_collection_offline.sql; absent means an ordinary collected sale.
    fulfilment: r.fulfilment === "pending" ? "pending" : "collected",
    collectorName: r.collector_name || "",
    collectorPhone: r.collector_phone || "",
    collectorIdNo: r.collector_id_no || "",
    collectOn: r.collect_on || "",
    collectedAt: r.collected_at ? new Date(r.collected_at).getTime() : null,
    handedOverBy: r.handed_over_by || "",
  };
}

export async function fetchSales(limit = 500) {
  /* Paged: a bare .limit(2000) or .limit(5000) is still cut to 1000 by the database,
     which would drop the oldest sales from long-period reports without a word. */
  return fetchAllRows(() =>
    shopFrom("sales").select("*")
      .order("ts", { ascending: false }).order("id", { ascending: true }), limit);
}

/* HOW MANY SALES THERE HAVE EVER BEEN — the number only, not the rows.
   The history screen loads a capped page of sales, and a cap nobody is told
   about is the worst kind: "all sales ever made" showing the most recent two
   thousand looks exactly like a shop that has made two thousand sales. With
   this the screen can say which it is. `head: true` asks Postgres for the
   count and no data, so it costs nothing to be honest. */
export async function countSales() {
  const { count, error } = await shopFrom("sales")
    .select("id", { count: "exact", head: true });
  if (error) throw error;
  return Number(count) || 0;
}

/* Every sale by one person, newest first. */
export async function fetchSalesBy(person, limit = 500) {
  const { data, error } = await shopFrom("sales")
    .select("*")
    .eq("by_name", person)
    .order("ts", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

/* Undo a sale: the goods come back into stock and the sale is stamped
   as returned, keeping the original date while the return gets today's.
   Nothing is erased — the books still show the sale happened.
   Returns the item's new quantity. */
export async function undoSale(saleId, byName, reason = "", restock = true) {
  const { data, error } = await supabase.rpc("undo_sale", {
    p_sale_id: saleId,
    p_by: byName,
    p_reason: reason || null,
    p_restock: restock,
  });
  if (error) throw error;
  return data;
}

/* ---- DELETING A SALE (admin only) ----
   Removes the sale from the register and the reports — including one that was already
   marked returned. A complete copy is filed in deleted_sales first, so the owner can
   always see what was removed, when and by whom. Stock is not touched: if the goods came
   back, use Returned first. The permission check is in the database function. */
export async function deleteSale(saleId, byName) {
  const { data, error } = await supabase.rpc("delete_sale", { p_sale_id: saleId, p_by: byName });
  if (error) {
    if (/delete_sale|function|schema cache/i.test(error.message || "") && !/admin|no longer/i.test(error.message || "")) {
      throw new Error("Run supabase/deleted_parts_and_sales.sql in the Supabase SQL editor to switch sale deleting on.");
    }
    throw error;
  }
  return data;
}

/* ---- CORRECTING A SALE (admin only) ----
   Changes the sale IN PLACE and writes who changed what, from what to what, to
   sale_edits. The permission check is in the database function, not here — hiding a
   button is not security. Stock is deliberately not touched: if the quantity changed,
   the count is corrected in Edit Parts, where it is recorded as its own movement.
   `patch` may hold: name, qty, total, buyer, phone, paid, method, ts (ISO string). */
export async function editSale(saleId, patch, byName, reason = "") {
  const { data, error } = await supabase.rpc("edit_sale", {
    p_sale_id: saleId,
    p_by: byName,
    p_patch: patch,
    p_reason: reason || null,
  });
  if (error) {
    if (/edit_sale|function|schema cache/i.test(error.message || "") && !/admin|nothing/i.test(error.message || "")) {
      throw new Error("Run supabase/edit_sale.sql in the Supabase SQL editor to switch sale editing on.");
    }
    throw error;
  }
  return data;
}

/* What was changed on one sale, newest first. */
export async function fetchSaleEdits(saleId) {
  const { data, error } = await shopFrom("sale_edits")
    .select("edited_at,edited_by,changes,reason")
    .eq("sale_id", saleId)
    .order("edited_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

/* ---- PER-PERSON ACTIVITY (admin only) ---- */
/* One row per person: sales, revenue, returns, items added/edited/deleted. */
export async function fetchStaffActivity() {
  const { data, error } = await shopRpc("staff_activity_summary");
  if (error) throw error;
  return data || [];
}

/* Everything one person has done, newest first. */
export async function fetchActivityBy(person, limit = 400) {
  const { data, error } = await shopFrom("notifications")
    .select("*")
    .eq("by_name", person)
    .order("ts", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map(rowToNotif);
}

/* ---- ACCOUNT APPROVALS ---- */
// Is THIS account approved to use the app? Missing column (migration not run
// yet) is treated as approved so the app never locks everyone out by mistake.
export async function getMyApproval(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("approved")
    .eq("id", userId)
    .single();
  if (error) return true; // fail open — don't trap staff if the query fails
  return data?.approved !== false;
}

// This account's granted + pending capabilities (for the staff-side UI and
// for gating delicate actions). Missing columns (migration not run) → none.
export async function getMyPermissions(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("permissions, pending_permissions")
    .eq("id", userId)
    .single();
  if (error) return { permissions: [], pending: [] };
  return {
    permissions: Array.isArray(data?.permissions) ? data.permissions : [],
    pending: Array.isArray(data?.pending_permissions) ? data.pending_permissions : [],
  };
}

/* Admin: the staff profiles, with their approval state and permissions.

   `supabase.from` on purpose, not `shopFrom` — profiles has no shop_id and never
   will. A person is one person whichever shop they work at, so who you may read
   is settled by the profiles_read policy (see
   supabase/subcategories_and_per_shop_admins.sql), which returns yourself plus
   whoever shares a shop with you. That is what makes this screen work for Keziah
   and Eunice without showing either of them the other shop's team: the narrowing
   happens in the database, where it holds, rather than in a filter here that a
   later call site could forget. */
export async function fetchProfiles() {
  const BASE = "id, full_name, approved, permissions, pending_permissions, created_at";
  /* email_verified only exists once email_verification.sql has been run. Naming
     a column that isn't there fails the WHOLE select, which would empty the
     Staff Approvals screen — so ask for it, and fall back to the columns that
     have always been there if the database says it doesn't know it. */
  let { data, error } = await supabase
    .from("profiles")
    .select(`${BASE}, email_verified`)
    .order("created_at", { ascending: false });
  if (error) {
    ({ data, error } = await supabase
      .from("profiles")
      .select(BASE)
      .order("created_at", { ascending: false }));
  }
  if (error) throw error;
  return (data || []).map((p) => ({
    id: p.id,
    name: p.full_name || "(no name)",
    approved: p.approved !== false,
    permissions: Array.isArray(p.permissions) ? p.permissions : [],
    pending: Array.isArray(p.pending_permissions) ? p.pending_permissions : [],
    createdAt: p.created_at || null,
    emailVerified: p.email_verified === true,
  }));
}

/* ---- PER-ACTION PERMISSIONS ---- */
// Staff: request / cancel a capability for my own account.
export async function requestPermission(perm) {
  const { error } = await supabase.rpc("request_permission", { perm });
  if (error) throw error;
}
export async function cancelPermissionRequest(perm) {
  const { error } = await supabase.rpc("cancel_permission_request", { perm });
  if (error) throw error;
}
// Admin: grant / revoke / deny a capability for a staff account.
export async function grantPermission(targetId, perm) {
  const { error } = await supabase.rpc("grant_permission", { target: targetId, perm });
  if (error) throw error;
}
export async function revokePermission(targetId, perm) {
  const { error } = await supabase.rpc("revoke_permission", { target: targetId, perm });
  if (error) throw error;
}
export async function denyPermissionRequest(targetId, perm) {
  const { error } = await supabase.rpc("deny_permission_request", { target: targetId, perm });
  if (error) throw error;
}

// Admin: approve or revoke an account (server checks caller is an admin).
export async function setUserApproved(targetId, approved) {
  const { error } = await supabase.rpc("set_user_approved", { target: targetId, val: approved });
  if (error) throw error;
}

// Admin: force a staff member's current session to sign out (account stays
// approved — they can log back in). The target's app reacts over realtime.
export async function forceLogout(targetId) {
  const { error } = await supabase.rpc("force_logout", { target: targetId });
  if (error) throw error;
}

// Admin: rename a staff account.
export async function renameUser(targetId, newName) {
  const { error } = await supabase.rpc("rename_user", { target: targetId, new_name: newName.trim() });
  if (error) throw error;
}

// Admin: create a staff account directly and auto-approve it, so the new
// member can log in immediately without waiting for approval. Uses an
// isolated client so it never replaces the admin's own session.
export async function adminCreateStaff({ name, password, contact = "" }) {
  const c = String(contact || "").trim();
  const usesEmail = c.includes("@");
  const email = usesEmail ? c.toLowerCase() : toLoginEmail(name);
  const iso = createIsolatedClient();
  if (!iso) throw new Error("Supabase is not configured.");
  const { data, error } = await iso.auth.signUp({
    email,
    password,
    /* shop_slug is what puts them in a shop. handle_new_user() reads it and writes
       the user_shops row; without it the admin creates an account that signs in to
       an empty app, because every policy asks which shop you belong to. The slug is
       the shop the admin is signed into, which is the only shop they can hire for. */
    options: {
      data: {
        full_name: name.trim(),
        phone: usesEmail ? "" : c,
        ...(currentShopSlug() ? { shop_slug: currentShopSlug() } : {}),
      },
    },
  });
  if (error) throw error;
  const newId = data.user?.id;
  // Auto-approve so they skip the pending screen (admin double-checks server-side).
  if (newId) {
    try { await supabase.rpc("set_user_approved", { target: newId, val: true }); } catch { /* ignore */ }
  }
  return { id: newId, email };
}

// This account's force-logout timestamp (ms) — used to detect an admin
// signing us out. Returns 0 if the column/row is missing.
export async function getForceLogoutAt(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("force_logout_at")
    .eq("id", userId)
    .single();
  if (error || !data?.force_logout_at) return 0;
  return new Date(data.force_logout_at).getTime();
}

// Live-subscribe to profile changes (new sign-ups, approvals). Returns an
// unsubscribe function.
export function subscribeProfiles(onChange) {
  const ch = supabase
    .channel("profiles-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => onChange())
    .subscribe();
  return () => supabase.removeChannel(ch);
}

/* ---- STAFF DIRECTORY (admin-typed contacts) ---- */
// Turn a typed phone into WhatsApp/international digits (no + or leading 0).
// Kenyan local numbers (07.. / 01..) become 2547.. / 2541..
export function waDigits(phone) {
  let d = String(phone || "").replace(/[^\d]/g, "");
  if (d.startsWith("0")) d = "254" + d.slice(1);
  return d;
}

export async function fetchStaffContacts() {
  const { data, error } = await shopFrom("staff_contacts")
    .select("*")
    .order("dept", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data || []).map((r) => ({
    id: r.id,
    dept: r.dept || "General",
    name: r.name || "",
    role: r.role || "",
    phone: r.phone || "",
    wa: waDigits(r.phone),
  }));
}

export async function addStaffContact({ dept, name, role, phone }) {
  const { error } = await shopFrom("staff_contacts").insert({
    dept: (dept || "General").trim(),
    name: (name || "").trim(),
    role: (role || "").trim() || null,
    phone: (phone || "").trim(),
  });
  if (error) throw error;
}

export async function deleteStaffContact(id) {
  const { error } = await shopFrom("staff_contacts").delete().eq("id", id);
  if (error) throw error;
}

export function subscribeStaffContacts(onChange) {
  const ch = supabase
    .channel("staff-contacts-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "staff_contacts" }, () => onChange())
    .subscribe();
  return () => supabase.removeChannel(ch);
}

/* ---- STAFF FEED (group chat) ---- */
export function rowToMessage(r) {
  return {
    id: r.id,
    userId: r.user_id,
    author: r.author || "Staff",
    body: r.body || "",
    ts: r.created_at ? new Date(r.created_at).getTime() : 0,
    /* Which shop it was sent from. The NAME is stored on the row rather than
       joined, because a shop can be renamed — and it was, the week this shipped —
       and a message should still say the name that was over the door when somebody
       typed it. shopId is kept as the fact the delete rule is checked against. */
    shopId: r.shop_id || "",
    shopName: r.shop_name || "",
    /* Who a direct message is for. Empty means the shared room everybody reads. The
       column comes from supabase/staff_dm.sql; before that is run it is simply absent
       and every message reads as a shared one. */
    toUser: r.to_user || null,
  };
}

// Load recent messages, oldest first (so the newest sits at the bottom).
export async function fetchMessages(limit = 400) {
  /* supabase.from, not shopFrom, and that is the whole feature: this is the one
     shop-stamped table read WITHOUT narrowing to the shop on screen. */
  const { data, error } = await supabase.from("messages")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []).map(rowToMessage).reverse();
}

export async function sendMessage({ userId, author, body, toUser = null }) {
  const text = String(body || "").trim();
  if (!text) return;
  /* Stamped by hand, because messages is no longer a scoped table and so nothing
     stamps it automatically any more. Both halves matter: shop_id is what the
     database checks the sender against, and shop_name is what the room shows. A
     message that cannot say where it came from is a message in a shared room with
     no way to tell which shop is being asked. */
  const shop = currentShop();
  const { data, error } = await supabase.from("messages")
    .insert({
      user_id: userId, author, body: text,
      shop_id: currentShopId() || null,
      shop_name: shop.name || null,
      /* Only sent when it is a direct message, so the shared room keeps working on a
         database that has not had supabase/staff_dm.sql run yet. */
      ...(toUser ? { to_user: toUser } : {}),
    })
    .select()
    .single();
  if (error) throw error;
  return rowToMessage(data);
}

export async function deleteMessage(id) {
  const { error } = await supabase.from("messages").delete().eq("id", id);
  if (error) throw error;
}

// Live-subscribe to new/removed messages. Returns an unsubscribe function.
export function subscribeMessages(onChange) {
  const ch = supabase
    .channel("messages-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, (payload) => onChange(payload))
    .subscribe();
  return () => supabase.removeChannel(ch);
}

/* ---- FINANCIAL STATEMENTS ----
   Money out, and the opening balances. Everything else the statements need
   already exists in sales / receipts / credit / inventory, so it is read
   through the fetchers above rather than copied into another table.

   All of this is admin-only, enforced by RLS in supabase/finance.sql. A
   non-admin gets an empty list from the database, not just a hidden screen. */

export function rowToExpense(r) {
  return {
    id: r.id,
    ts: r.ts,
    spentOn: r.spent_on,
    category: r.category,
    description: r.description || "",
    amount: Number(r.amount) || 0,
    method: r.method || "Cash",
    reference: r.reference || "",
    byName: r.by_name || "",
    voidedAt: r.voided_at || null,
    voidedBy: r.voided_by || "",
    voidReason: r.void_reason || "",
  };
}

export async function fetchExpenses(limit = 1000) {
  const { data, error } = await shopFrom("expenses")
    .select("*")
    .order("spent_on", { ascending: false })
    .order("ts", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []).map(rowToExpense);
}

export async function addExpense({ spentOn, category, description, amount, method, reference }, byName) {
  const { data, error } = await shopFrom("expenses")
    .insert({
      spent_on: spentOn || new Date().toISOString().slice(0, 10),
      category,
      description: description || null,
      amount: Number(amount),
      method: method || "Cash",
      reference: reference || null,
      by_name: byName || null,
    })
    .select()
    .single();
  if (error) throw error;
  /* Deliberately NOT written to `notifications`. That feed is read by every
     member of staff, and rent and salary figures are admin-only - putting
     them there would walk straight around the restriction this whole feature
     is gated by. The expenses list itself is the record. */
  return rowToExpense(data);
}

/* An expense is voided, not deleted - the row stays, stamped with who voided
   it and why. Money out is the last thing that should be able to disappear
   without trace: a deleted row changes every total above it and leaves nothing
   to explain the change. The database has no delete policy, so this is the
   only way it can go. */
export async function voidExpense(id, byName, reason = "") {
  const { error } = await shopFrom("expenses")
    .update({
      voided_at: new Date().toISOString(),
      voided_by: byName || null,
      void_reason: reason || null,
    })
    .eq("id", id);
  if (error) throw error;
}

export async function fetchExpenseCategories() {
  const { data, error } = await shopFrom("expense_categories")
    .select("*")
    .order("sort", { ascending: true });
  if (error) throw error;
  return (data || []).map((c) => ({ name: c.name, isStock: c.is_stock === true }));
}

/* The opening balances. Returns nulls when the row has never been filled in,
   so the screen can ask for it rather than silently starting from zero and
   presenting a wrong position as if it were checked. */
export async function fetchOpening() {
  const { data, error } = await shopFrom("finance_opening")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    asOf: data.as_of,
    cash: Number(data.cash) || 0,
    mpesa: Number(data.mpesa) || 0,
    bank: Number(data.bank) || 0,
    capital: Number(data.capital) || 0,
    drawings: Number(data.drawings) || 0,
    notes: data.notes || "",
    updatedAt: data.updated_at,
    updatedBy: data.updated_by || "",
  };
}

export async function saveOpening({ asOf, cash, mpesa, bank, capital, drawings, notes }, byName) {
  const { error } = await shopFrom("finance_opening").upsert({
    id: 1,
    as_of: asOf || new Date().toISOString().slice(0, 10),
    cash: Number(cash) || 0,
    mpesa: Number(mpesa) || 0,
    bank: Number(bank) || 0,
    capital: Number(capital) || 0,
    drawings: Number(drawings) || 0,
    notes: notes || null,
    updated_at: new Date().toISOString(),
    updated_by: byName || null,
  });
  if (error) throw error;
}

/* ============================================================
   THE REST OF THE BOOKS  (see supabase/finance_ledger.sql)

   Suppliers, what is owed to them, what has been paid, money the owner puts in and
   takes out, and stock written off.

   NOT ONE FUNCTION IN THIS SECTION TOUCHES A STOCK COUNT. A purchase invoice is a
   debt, not a delivery; parts still arrive through Add Stock, counted by the person
   holding them. A stock adjustment moves the VALUATION and leaves the quantity to
   the person who can see the shelf. This is the rule the SQL file is built around
   and it is repeated here because this is where it would be easiest to break.
   ============================================================ */

const dateOnly = (v) => (v ? String(v).slice(0, 10) : new Date().toISOString().slice(0, 10));

/* Every reader below swallows a missing table and returns an empty list, the same
   way fetchMpesaPayments does. A shop that has not run finance_ledger.sql should
   see empty screens that say so, not a page that will not load. */
const softList = async (q, map) => {
  const { data, error } = await q;
  if (error) return [];
  return (data || []).map(map);
};

export function rowToSupplier(r) {
  return {
    id: r.id, name: r.name || "", phone: r.phone || "", email: r.email || "",
    kraPin: r.kra_pin || "", address: r.address || "", note: r.note || "",
    isActive: r.is_active !== false, byName: r.by_name || "",
  };
}

export async function fetchSuppliers() {
  return softList(shopFrom("suppliers").select("*").order("name", { ascending: true }), rowToSupplier);
}

export async function addSupplier({ name, phone, email, kraPin, address, note }, byName) {
  const { data, error } = await shopFrom("suppliers")
    .insert({
      name: String(name || "").trim(),
      phone: phone || null, email: email || null, kra_pin: kraPin || null,
      address: address || null, note: note || null, by_name: byName || null,
    })
    .select().single();
  /* The unique index on (shop_id, name) is what stops two "Kirinyaga Motors"
     rows splitting one debt across two lines. Named, not passed through: nobody
     reads "duplicate key value violates unique constraint". */
  if (error) {
    if (String(error.message || "").includes("suppliers_shop_name_idx")) {
      throw new Error(`${String(name).trim()} is already on the supplier list.`);
    }
    throw error;
  }
  return rowToSupplier(data);
}

export function rowToPurchaseInvoice(r) {
  return {
    id: r.id, supplierId: r.supplier_id || null, supplierName: r.supplier_name || "",
    invoiceNo: r.invoice_no || "", invoicedOn: r.invoiced_on, dueOn: r.due_on || null,
    amount: Number(r.amount) || 0, note: r.note || "", byName: r.by_name || "",
    ts: r.created_at, voidedAt: r.voided_at || null, voidedBy: r.voided_by || "",
    voidReason: r.void_reason || "",
  };
}

export async function fetchPurchaseInvoices(limit = 2000) {
  return softList(
    shopFrom("purchase_invoices").select("*")
      .order("invoiced_on", { ascending: false }).limit(limit),
    rowToPurchaseInvoice);
}

export async function addPurchaseInvoice(
  { supplierId, supplierName, invoiceNo, invoicedOn, dueOn, amount, note }, byName) {
  const { data, error } = await shopFrom("purchase_invoices")
    .insert({
      supplier_id: supplierId || null,
      supplier_name: supplierName || null,
      invoice_no: invoiceNo || null,
      invoiced_on: dateOnly(invoicedOn),
      due_on: dueOn || null,
      amount: Number(amount),
      note: note || null,
      by_name: byName || null,
    })
    .select().single();
  if (error) {
    if (String(error.message || "").includes("purchase_invoices_no_idx")) {
      throw new Error(`Invoice ${invoiceNo} from that supplier is already entered.`);
    }
    throw error;
  }
  return rowToPurchaseInvoice(data);
}

export function rowToSupplierPayment(r) {
  return {
    id: r.id, supplierId: r.supplier_id || null, invoiceId: r.invoice_id || null,
    supplierName: r.supplier_name || "", paidOn: r.paid_on,
    amount: Number(r.amount) || 0, method: r.method || "Cash",
    reference: r.reference || "", note: r.note || "", byName: r.by_name || "",
    ts: r.created_at, voidedAt: r.voided_at || null, voidedBy: r.voided_by || "",
    voidReason: r.void_reason || "",
  };
}

export async function fetchSupplierPayments(limit = 2000) {
  return softList(
    shopFrom("supplier_payments").select("*")
      .order("paid_on", { ascending: false }).limit(limit),
    rowToSupplierPayment);
}

export async function addSupplierPayment(
  { supplierId, invoiceId, paidOn, amount, method, reference, note }, byName) {
  const { data, error } = await shopFrom("supplier_payments")
    .insert({
      supplier_id: supplierId || null,
      invoice_id: invoiceId || null,
      paid_on: dateOnly(paidOn),
      amount: Number(amount),
      method: method || "Cash",
      reference: reference || null,
      note: note || null,
      by_name: byName || null,
    })
    .select().single();
  if (error) throw error;
  return rowToSupplierPayment(data);
}

export function rowToEquityMovement(r) {
  return {
    id: r.id, happenedOn: r.happened_on, kind: r.kind,
    amount: Number(r.amount) || 0, method: r.method || null,
    note: r.note || "", byName: r.by_name || "", ts: r.created_at,
    voidedAt: r.voided_at || null, voidedBy: r.voided_by || "",
    voidReason: r.void_reason || "",
  };
}

export async function fetchEquityMovements(limit = 2000) {
  return softList(
    shopFrom("equity_movements").select("*")
      .order("happened_on", { ascending: false }).limit(limit),
    rowToEquityMovement);
}

export async function addEquityMovement({ happenedOn, kind, amount, method, note }, byName) {
  const { data, error } = await shopFrom("equity_movements")
    .insert({
      happened_on: dateOnly(happenedOn),
      kind,
      amount: Number(amount),
      /* Null on purpose where the owner used their own money and it never went
         through a till. The cash book then leaves it alone and only the balance
         sheet counts it — see moneyIn in src/lib/finance.js. */
      method: method || null,
      note: note || null,
      by_name: byName || null,
    })
    .select().single();
  if (error) throw error;
  return rowToEquityMovement(data);
}

export function rowToStockAdjustment(r) {
  return {
    id: r.id, happenedOn: r.happened_on, code: r.code || "",
    reason: r.reason || "", value: Number(r.value) || 0,
    qty: r.qty == null ? null : Number(r.qty),
    note: r.note || "", byName: r.by_name || "", ts: r.created_at,
    voidedAt: r.voided_at || null, voidedBy: r.voided_by || "",
    voidReason: r.void_reason || "",
  };
}

export async function fetchStockAdjustments(limit = 2000) {
  /* A bare .limit(2000) is still cut to 1000 by the database, so read it in pages. */
  try {
    const rows = await fetchAllRows(() =>
      shopFrom("stock_adjustments").select("*")
        .order("happened_on", { ascending: false }).order("id", { ascending: true }));
    return rows.slice(0, limit).map(rowToStockAdjustment);
  } catch {
    return [];
  }
}

/* `value` is stored signed. Written off is negative, so the caller is not trusted
   to remember: `direction` says which way and the sign is applied here.

   IT DOES NOT CHANGE A QUANTITY, and there is nothing in this function that
   could. Whoever is holding the damaged part corrects the count in Add Stock. */
export async function addStockAdjustment(
  { happenedOn, code, reason, value, qty, note, direction = "off" }, byName) {
  const magnitude = Math.abs(Number(value) || 0);
  const { data, error } = await shopFrom("stock_adjustments")
    .insert({
      happened_on: dateOnly(happenedOn),
      code: code || null,
      reason: reason || "Other",
      value: direction === "on" ? magnitude : -magnitude,
      qty: qty == null || qty === "" ? null : Number(qty),
      note: note || null,
      by_name: byName || null,
    })
    .select().single();
  if (error) throw error;
  return rowToStockAdjustment(data);
}

/* Voided, never deleted, on all four. The tables have no delete policy at all, so
   this is the only route — see the header of supabase/finance_ledger.sql. */
export async function voidFinanceRow(table, id, byName, reason = "") {
  const allowed = ["purchase_invoices", "supplier_payments", "equity_movements", "stock_adjustments"];
  if (!allowed.includes(table)) throw new Error(`Nothing can be voided in ${table}.`);
  const { error } = await shopFrom(table)
    .update({
      voided_at: new Date().toISOString(),
      voided_by: byName || null,
      void_reason: reason || null,
    })
    .eq("id", id);
  if (error) throw error;
}

/* Everything the statements need, in one go. Fetched together so the figures
   on screen all describe the same moment - loading them separately would let
   a sale land between two reads and make the totals disagree.

   One failing table does not sink the rest - the sales figures are still worth
   showing when the expenses table is missing. But whatever failed is reported
   back in `problems`, because a screen of zeros that looks calculated is worse
   than no screen at all: the owner cannot tell "nothing was spent" from
   "spending could not be read". */
export async function fetchFinanceData() {
  const problems = [];
  const safe = (label, p, fallback) =>
    p.then((v) => v ?? fallback).catch((e) => {
      problems.push({ what: label, message: e?.message || String(e) });
      return fallback;
    });
  const [sales, expenses, receipts, accounts, items, opening, categories,
         suppliers, purchaseInvoices, supplierPayments, equityMovements,
         stockAdjustments, mpesaPayments] = await Promise.all([
    safe("sales", fetchSales(5000), []),
    safe("expenses", fetchExpenses(5000), []),
    safe("receipts", fetchReceipts(2000), []),
    safe("credit accounts", fetchCreditAccounts(), []),
    safe("stock", fetchInventory(), []),
    safe("opening balances", fetchOpening(), null),
    safe("expense categories", fetchExpenseCategories(), []),
    safe("suppliers", fetchSuppliers(), []),
    safe("purchase invoices", fetchPurchaseInvoices(), []),
    safe("supplier payments", fetchSupplierPayments(), []),
    safe("owner's money in and out", fetchEquityMovements(), []),
    safe("stock adjustments", fetchStockAdjustments(), []),
    /* THE ONLY REASON THIS TABLE IS READ HERE. supabase/mpesa.sql forbids counting
       it as money received, because a prompt-paid sale already reaches the M-Pesa
       pot through sales.method. A REFUND is the exception: there is no other record
       of it anywhere, so leaving it out would mean money genuinely left the till
       and no statement could see it. Filtered to refunds below, on purpose. */
    safe("M-Pesa refunds", fetchMpesaPayments(2000), []),
  ]);
  /* Credit movements come per account, so they are gathered here - the cash
     book needs every payment, not one garage's. `byName` is added because the
     statements name whoever took the money, and rowToTxn calls that field
     `by` - reading the wrong name would leave the cash book anonymous. */
  const txnLists = await Promise.all(
    accounts.map((a) =>
      safe(
        `payments for ${a.name}`,
        fetchCreditTxns(a.id, 1000).then((rows) =>
          rows.map((t) => ({ ...t, accountName: a.name, byName: t.by }))
        ),
        []
      )
    )
  );
  return {
    /* `by` as well as `byName`: the cash book reads byName, the printed reports
       read by, and one of them being blank on paper is the sort of thing nobody
       notices until a month-end argument. `returnedAt` matters more — without it
       finance.js cannot tell an undone sale from a real one, and would count both
       the money and the part back on the shelf. */
    sales: (sales || []).map((s) => ({
      id: s.id, ts: s.ts, code: s.code, name: s.name, qty: s.qty, buyer: s.buyer,
      phone: s.phone, paid: s.paid, total: s.total, method: s.method,
      byName: s.by_name, by: s.by_name,
      returnedAt: s.returned_at || null,
    })),
    expenses,
    receipts,
    creditAccounts: accounts,
    creditTxns: txnLists.flat(),
    items,
    opening,
    categories,
    suppliers,
    purchaseInvoices,
    supplierPayments,
    equityMovements,
    stockAdjustments,
    /* Refunded rows only. A refund that was asked for and never went through is
       not money out, and a statement that counted it would show a drawer short of
       cash that is still in it. */
    mpesaRefunds: (mpesaPayments || []).filter(
      (m) => m.refundStatus === "refunded" && Number(m.refundAmount) > 0),
    /* Everything paid, refunded or not, for the refund screen itself. */
    mpesaPayments: mpesaPayments || [],
    problems,
  };
}

/* ============================================================
   THE PUBLIC ENQUIRY LIST — what a customer with no account sees,
   and the order they send back.

   Two calls out (a narrow view and one function, both set up in
   supabase/customer_enquiries.sql) and three calls in for staff. The public
   half never touches the inventory, notifications or sales tables: the view is
   a hand-picked list of columns, and the function is the only thing on this
   whole database an anonymous visitor is allowed to run.

   Nothing here changes a stock count. An order is a request for a call back —
   the sale is recorded by a person on the real screen, as it always was.
   ============================================================ */

/* The catalogue, in the same camelCase shape as the rest of the app so the
   public page can use the same helpers.

   NO PHOTOGRAPHS COME DOWN WITH THE LIST. The view sends has_photo and nothing
   else about the picture, so the shop window can be drawn the moment the words
   arrive. Photographs are asked for afterwards, by code, through
   fetchCataloguePhotos — because photographs here are stored inline as they came
   off a phone, and one part carrying a camera original used to mean minutes of
   blank screen and megabytes of somebody's bundle spent before a single price
   was readable. `photo` starts empty on every item and is filled in later. */
export function rowToCatalogueItem(r) {
  return {
    code: r.code,
    cat: r.cat,
    brand: r.brand || "",
    model: r.model || "",
    series: r.series || "",
    yearFrom: r.year_from,
    yearTo: r.year_to,
    condition: r.condition || "",
    side: r.side || "",
    variant: r.variant || "",
    color: r.color || "",
    name: r.name || "",
    /* 0 means nobody has written a price on this part. It is shown as "ask for
       the price" rather than as free, and rather than being hidden — most of
       this shop's shelf is priced at the counter. */
    price: Number(r.price) || 0,
    /* No quantity. The catalogue view stopped sending one: everything in it is
       in stock — that is the view's own filter — and how MANY the shop holds is
       nobody's business but the shop's. It is not read here because it does not
       arrive here, which is the only version of "the customer can't see it"
       that survives somebody opening the network tab. */
    /* False for a part with no photograph AND for one whose photograph is too
       heavy to send a customer — either way the page draws its coloured tile and
       nobody waits. */
    hasPhoto: r.has_photo === true,
    photo: "",
  };
}

/* THE CUSTOMER PAGE IS NARROWED BY SLUG, NOT BY shop_id.

   Everywhere else the shop is filtered through shopFrom(), which needs a signed-in
   session to know the shop's id. Nobody reading the parts list has one. So the
   three public views carry `shop_slug` — the same word that is in the address bar —
   and these three functions ask by that.

   Each one falls back to the unfiltered query when the column is not there yet,
   because until supabase/multishop/ has been pasted the views have no shop_slug and
   there is only one shop's stock behind them. Asking for a column that does not
   exist would take the whole parts list down for a customer standing in the shop. */
function shopSlugFilter(q) {
  const slug = currentShopSlug();
  return slug ? q.eq("shop_slug", slug) : q;
}

export async function fetchCatalogue() {
  const ask = (filtered) => {
    let q = supabase.from("catalogue").select("*");
    if (filtered) q = shopSlugFilter(q);
    return q.order("cat", { ascending: true }).order("name", { ascending: true });
  };

  let { data, error } = await ask(true);
  if (error && isNotMigrated(error)) ({ data, error } = await ask(false));
  if (error) throw error;
  return (data || []).map(rowToCatalogueItem);
}

/* The photographs for named parts, once their cards are on the screen.

   Asked for in small batches on purpose: the point of taking them out of the list
   was that nobody waits for a picture of a part they are not looking at. A batch
   that fails is not an error a customer should ever see — the cards keep their
   coloured tiles and the page carries on working, so this returns {} rather than
   throwing. */
export async function fetchCataloguePhotos(codes = []) {
  const want = [...new Set((codes || []).filter(Boolean))].slice(0, 40);
  if (!want.length) return {};
  const ask = (filtered) => {
    let q = supabase.from("catalogue_photos").select("code,photo");
    if (filtered) q = shopSlugFilter(q);
    return q.in("code", want);
  };
  try {
    let { data, error } = await ask(true);
    if (error && isNotMigrated(error)) ({ data, error } = await ask(false));
    if (error) throw error;
    const out = {};
    for (const r of data || []) if (r.photo) out[r.code] = r.photo;
    return out;
  } catch {
    return {};
  }
}

/* Section names for grouping. Optional in both directions: the app's built-in
   sections cover most of them, this covers the ones the shop added, and a shop
   that never ran part_categories.sql gets an empty list rather than an error. */
export async function fetchCatalogueSections() {
  const ask = (filtered) => {
    const q = supabase.from("catalogue_sections").select("*");
    return filtered ? shopSlugFilter(q) : q;
  };
  try {
    let { data, error } = await ask(true);
    if (error && isNotMigrated(error)) ({ data, error } = await ask(false));
    if (error) throw error;
    return (data || []).map((r) => ({ key: r.key, label: r.label, sort: r.sort ?? 100 }));
  } catch {
    return [];
  }
}

/* Send an order. The database re-reads every price and name from the inventory
   and ignores the browser's copy, so what comes back is the shop's own figures,
   not the customer's. It returns the reference to show them. */
/* "Function not found" as opposed to "the function said no". A missing function is
   a database that has not had a file pasted into it yet; anything else is a real
   answer and must not be retried or swallowed. */
function functionMissing(error) {
  const code = String(error?.code || "");
  const msg = String(error?.message || "");
  return code === "42883" || code === "PGRST202" || /could not find the function/i.test(msg);
}

export async function placeCustomerOrder({ customer, phone, note, items }) {
  const args = {
    p_customer: customer,
    p_phone: phone,
    p_note: note || "",
    p_items: (items || []).map((l) => ({ code: l.code, qty: l.qty })),
  };

  /* The shop the customer is actually standing in front of. Sent as the slug from
     the address bar, because an anonymous browser has no business holding internal
     ids — and without it every order from either storefront lands in Jaspare's
     notifications, which is a Surefit customer's basket ringing the wrong shop.

     The five-argument form only exists after multishop/04. Until then the old
     four-argument one is called, which is correct: before the migration there is
     only one shop. */
  let { data, error } = await supabase.rpc("place_customer_order", {
    ...args,
    p_shop_slug: currentShopSlug() || "",
  });
  if (error && functionMissing(error)) {
    ({ data, error } = await supabase.rpc("place_customer_order", args));
  }
  if (error) {
    /* The function raises in plain English on purpose — no name, no phone, an
       empty basket, too many in an hour — so its message is the one to show. */
    throw new Error(error.message || "That didn't send. Check your connection and try again.");
  }
  return data;
}

/* A customer reading their own order back, with no account.

   Needs BOTH the reference and the phone it was placed with, and the checking is
   done inside the database (order_lookup, in supabase/SETUP_REMAINING.sql) —
   customer_orders has no anon read policy at all, so there is no way to ask this
   question any other way. The reference alone would not be enough: they count
   upwards, and anybody could try the next one.

   Returns the order, or null for "no such order" — which is deliberately the same
   answer as "wrong number for that reference", because saying which of the two it
   was would turn this into a way of confirming that a reference exists.

   Throws { setup: true } when the function has not been created yet, so the
   screen can say "not available yet, please call" instead of showing a customer a
   Postgres error. */
export async function lookupCustomerOrder(ref, phone) {
  const args = {
    p_ref: String(ref || "").trim(),
    p_phone: String(phone || "").trim(),
  };

  /* With two shops, references start again from 0001 at each — so ENQ-2026-0001
     exists twice. The three-argument form asks within one shop and is the right
     one. The two-argument fallback is for a database that has not had multishop/04
     pasted yet; its own body refuses to answer if a reference and phone match at
     more than one shop, rather than picking whichever row came back first. */
  let { data, error } = await supabase.rpc("order_lookup", {
    ...args,
    p_shop_slug: currentShopSlug() || "",
  });
  if (error && functionMissing(error)) {
    ({ data, error } = await supabase.rpc("order_lookup", args));
  }
  if (error) {
    const msg = String(error.message || "");
    if (functionMissing(error)) {
      const e = new Error("Checking an order isn't switched on yet.");
      e.setup = true;
      throw e;
    }
    throw new Error(msg || "That couldn't be checked. Please call the shop.");
  }
  return data || null;
}

/* ---- the staff side of the same thing ---- */
function rowToCustomerOrder(r) {
  return {
    id: r.id,
    ref: r.ref,
    ts: new Date(r.ts).getTime(),
    customer: r.customer || "",
    phone: r.phone || "",
    note: r.note || "",
    lines: Array.isArray(r.items) ? r.items : [],
    pieces: Number(r.pieces) || 0,
    total: Number(r.total) || 0,
    status: r.status || "new",
    handledBy: r.handled_by || "",
    handledAt: r.handled_at ? new Date(r.handled_at).getTime() : null,
    source: r.source || "web",
  };
}

export async function fetchCustomerOrders(limit = 100) {
  const { data, error } = await shopFrom("customer_orders")
    .select("*")
    .order("ts", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []).map(rowToCustomerOrder);
}

export async function setCustomerOrderStatus(id, status, who) {
  const { error } = await shopFrom("customer_orders")
    .update({ status, handled_by: who, handled_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

/* One order, by the reference on its notification. The feed entry only carries a
   summary — "Premio front bumper and 2 more" — and somebody about to ring the
   customer needs the actual list, so the row fetches it when it's opened rather
   than every order being loaded with the feed. */
export async function fetchCustomerOrder(ref) {
  const { data, error } = await shopFrom("customer_orders")
    .select("*")
    .eq("ref", ref)
    .maybeSingle();
  if (error) throw error;
  return data ? rowToCustomerOrder(data) : null;
}

/* ============================================================
   M-PESA PROMPTS AT THE COUNTER  (see supabase/mpesa.sql)

   Three calls, and not one of them holds a key. The consumer key, the secret and
   the till's passkey live in Supabase secrets and are read by the edge function on
   the server; anything this file could reach is something every visitor to the
   site could read out of the JavaScript bundle.

   WHAT THE COUNTER IS NEVER TOLD BY THIS FILE. That money arrived. `sendMpesaPrompt`
   returns the fact that a prompt was accepted, which is not a payment.
   `checkMpesaPrompt` is the only one that can say paid, and it says it because the
   edge function asked Safaricom and Safaricom answered — not because a callback
   arrived at a public URL claiming so.
   ============================================================ */

/* Ask a customer's phone for money. Returns { ok, checkoutRequestId } on success,
   or { ok: false, error } with a sentence fit for the screen — a cashier with a
   customer waiting cannot do anything with a stack trace.

   `setup: true` on the way back means the shop has not stored its Daraja
   credentials yet, which is a different problem from a payment that failed, and
   the screen says so differently. */
export async function sendMpesaPrompt({ phone, amount, forCode, forCustomer, ref }, byName) {
  try {
    const { data, error } = await supabase.functions.invoke("mpesa-stk", {
      body: {
        action: "send",
        shopId: currentShopId() || null,
        phone, amount, forCode, forCustomer, ref,
        by: byName || "",
      },
    });
    if (error) {
      /* The function itself did not answer — not deployed, or the project is
         asleep. Named plainly rather than passed through, because "Failed to send
         a request to the Edge Function" on a counter screen tells nobody
         anything. */
      return { ok: false, setup: true,
               error: "The M-Pesa service is not answering. It may not be set up on this system yet." };
    }
    return data || { ok: false, error: "M-Pesa gave no answer." };
  } catch {
    return { ok: false, error: "No connection — the prompt was not sent." };
  }
}

/* What became of it. The one answer the till is allowed to believe. */
export async function checkMpesaPrompt(checkoutRequestId) {
  try {
    const { data, error } = await supabase.functions.invoke("mpesa-stk", {
      body: { action: "check", checkoutRequestId },
    });
    if (error) return { ok: false, error: "Could not reach M-Pesa. Try again." };
    return data || { ok: false, error: "M-Pesa gave no answer." };
  } catch {
    return { ok: false, error: "No connection — could not check." };
  }
}

/* Every prompt this shop has sent, newest first. Read straight from the table
   rather than through the function: it is this shop's own record, and row level
   security has already decided which rows those are. */
export async function fetchMpesaPayments(limit = 40) {
  const { data, error } = await shopFrom("mpesa_payments")
    /* Every column, not a hand-written list. The list used to be spelled out, and
       the refund columns added by supabase/finance_ledger.sql would then have been
       invisible on any database where that file had been run and silently broken the
       query on one where it had not. There is nothing on this table that this shop's
       own staff may not see — RLS has already decided which rows those are. */
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  /* A missing table means supabase/mpesa.sql has not been pasted yet. Returns an
     empty list rather than throwing, the same way every other reader in this file
     copes with SQL that has not been run — a screen that crashes is worse than a
     screen that is honestly empty. */
  if (error) return [];
  return (data || []).map((r) => ({
    id: r.checkout_request_id,
    checkoutRequestId: r.checkout_request_id,
    phone: r.phone || "",
    amount: Number(r.amount) || 0,
    status: r.status || "sent",
    resultDesc: r.result_desc || "",
    receipt: r.mpesa_receipt || "",
    paidAmount: r.paid_amount == null ? null : Number(r.paid_amount),
    paidAt: r.paid_at ? new Date(r.paid_at).getTime() : 0,
    forCode: r.for_code || "",
    forCustomer: r.for_customer || "",
    by: r.requested_by || "",
    env: r.env || "sandbox",
    ts: r.created_at ? new Date(r.created_at).getTime() : 0,
    /* Undefined until supabase/finance_ledger.sql has been run. Null rather than
       "" for refundStatus, because "no refund" and "a refund that failed" must not
       look the same to the screen. */
    refundStatus: r.refund_status || null,
    refundAmount: r.refund_amount == null ? null : Number(r.refund_amount),
    refundReason: r.refund_reason || "",
    refundRequestedAt: r.refund_requested_at ? new Date(r.refund_requested_at).getTime() : 0,
    refundRequestedBy: r.refund_requested_by || "",
    refundAt: r.refund_at ? new Date(r.refund_at).getTime() : 0,
    refundRef: r.refund_ref || "",
    refundResultDesc: r.refund_result_desc || "",
  }));
}

/* ---- SENDING MONEY BACK ----

   Two halves, and the split is the whole security model. `askMpesaRefund` writes
   'requested' through a database function that checks the prompt was actually paid
   and belongs to this shop. `runMpesaRefund` asks the edge function to call
   Safaricom, and only the edge function can record that the money went back.

   A cashier can therefore ask for a refund and can never mark one as made. */
export async function askMpesaRefund({ checkoutRequestId, amount, reason }, byName) {
  const { data, error } = await supabase.rpc("mpesa_refund_ask", {
    p_checkout_id: checkoutRequestId,
    p_amount: Number(amount),
    p_reason: reason || null,
    p_by: byName || null,
  });
  /* A missing function means finance_ledger.sql has not been run. Said plainly:
     "could not" and "not set up yet" send somebody to two different places. */
  if (error) return { ok: false, setup: true, error: "Refunds are not set up on this system yet." };
  const outcome = String(data || "");
  const why = {
    "not-allowed": "Only the shop owner can send money back.",
    "unknown": "That prompt is not on this system.",
    "not-paid": "That prompt was never paid, so there is nothing to send back.",
    "already-refunded": "That one has already been sent back.",
    "already-asked": "A refund has already been asked for on that one.",
    "bad-amount": "The amount must be more than nothing and no more than was paid.",
  }[outcome];
  return why ? { ok: false, error: why } : { ok: true, outcome };
}

/* Actually reverse it at Safaricom. Returns a sentence fit for a counter screen. */
export async function runMpesaRefund({ checkoutRequestId, amount, reason }, byName) {
  try {
    const { data, error } = await supabase.functions.invoke("mpesa-stk", {
      body: {
        action: "refund",
        shopId: currentShopId() || null,
        checkoutRequestId, amount, reason, by: byName || "",
      },
    });
    if (error) {
      return { ok: false, setup: true,
               error: "The M-Pesa service is not answering. It may not be set up on this system yet." };
    }
    return data || { ok: false, error: "M-Pesa gave no answer." };
  } catch {
    return { ok: false, error: "No connection — nothing was sent back." };
  }
}

export function subscribeCustomerOrders(onChange) {
  const ch = supabase
    .channel("customer_orders_rt")
    .on("postgres_changes", { event: "*", schema: "public", table: "customer_orders" }, () => onChange())
    .subscribe();
  return () => supabase.removeChannel(ch);
}

/* ---- JASPARE AUTO: compare the main shop with its stores ----
   Not shopRpc: this is deliberately NOT narrowed to the signed-in shop. The database
   function checks that the caller is an admin or manager of the MAIN shop and
   raises otherwise (supabase/multishop/16). */
export async function fetchGroupOverview(mainSlug, from, to) {
  const { data, error } = await supabase.rpc("group_overview", {
    p_slug: mainSlug,
    p_from: new Date(from).toISOString(),
    p_to: new Date(to).toISOString(),
  });
  if (error) {
    if (/group_overview|schema cache|does not exist/i.test(error.message || "")) {
      throw new Error("Run supabase/multishop/16_jaspare_main_with_two_stores.sql in the Supabase SQL editor to switch this on.");
    }
    throw error;
  }
  return data || { locations: [], people: [] };
}

/* ---- MAIN SHOP: ALL SHOPS (supabase/main_shop_all_shops.sql) ---- */
async function mainRpc(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}
export const fetchAllShopStock = (q) => mainRpc("all_shop_stock", { p_query: q });
export const fetchAllShopDebts = () => mainRpc("all_shop_debts");
export const collectDebt = (ids, amount, method, reference, by) =>
  mainRpc("collect_debt", { p_accounts: ids, p_amount: amount, p_method: method, p_reference: reference || null, p_by: by });

/* ---- PAYROLL (supabase/payroll.sql) ---- */
export const payRpc = (fn, args) => mainRpc(fn, args);

/* ---- PART PHOTOS (supabase/part_photos.sql) ---- */
export async function searchPartsForPhoto(q) {
  const words = String(q || "").replace(/[^\p{L}\p{N} -]/gu, " ").split(/\s+/).filter(Boolean);
  /* The inventory table has no `id` column: a part is (shop_id, code). The photo's file
     name is built from those two, so two shops with the same code never share a picture. */
  let query = shopFrom("inventory").select("shop_id,code,brand,model,name,side").order("code").limit(20);
  for (const w of words) query = query.or(["code", "brand", "model", "name"].map((c) => `${c}.ilike.%${w}%`).join(","));
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data || []).map((r) => ({ ...r, id: `${r.shop_id}_${String(r.code).replace(/[^A-Za-z0-9_-]/g, "_")}` }));
}
export const partPhotoUrl = (id) => supabase.storage.from("part-photos").getPublicUrl(`${id}.jpg`).data.publicUrl;
export async function uploadPartPhoto(id, blob) {
  const { error } = await supabase.storage.from("part-photos")
    .upload(`${id}.jpg`, blob, { upsert: true, contentType: "image/jpeg" });
  if (error) throw new Error(error.message);
}
