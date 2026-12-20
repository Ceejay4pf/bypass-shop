/* ---------------------------------------------------------
   JASPARE AUTO — optional collection acknowledgement + delivery charge

   Rules locked in by the owner (see IMPLEMENTATION-ROADMAP.md):

   - A customer's signature is OPTIONAL. Staff can ask for one, the customer can
     decline, or it can be left unrequested. A missing signature never blocks a
     sale, a receipt or a collection.
   - The record says exactly how a signature was captured. A picture received on
     WhatsApp is a picture, not a cryptographically verified digital signature,
     and the paper says so.
   - A delivery / transport charge is its own line. It is never folded into an
     item price, never added to `receipts.total` (which the Z-report and sales
     figures read), and never counted as product revenue.

   Nothing here touches React or the database, so it can be tested by reading it.
   Field names match supabase/receipt_collection.sql through api.saveReceipt.
--------------------------------------------------------- */

export const COLLECTION_STATUSES = ["not_requested", "pending", "signed", "declined"];
export const COLLECTION_METHODS = ["collected", "delivered", "courier"];
export const SIGNATURE_SOURCES = ["touch", "whatsapp", "upload"];
export const FEE_PAYERS = ["customer", "shop", "shared"];

export const STATUS_LABEL = {
  not_requested: "Not requested",
  pending: "Pending",
  signed: "Signed",
  declined: "Customer declined to sign",
};

export const METHOD_LABEL = {
  collected: "Collected by customer",
  delivered: "Delivered by the shop",
  courier: "Sent by courier / rider",
};

/* Said plainly on paper and in the app, so nobody mistakes a photo for more than
   it is. */
export const SOURCE_LABEL = {
  touch: "Signed on the shop's device",
  whatsapp: "Signature image received on WhatsApp (an image, not a verified digital signature)",
  upload: "Customer-supplied signature image (uploaded; not a verified digital signature)",
};

export const PAYER_LABEL = {
  customer: "Customer pays",
  shop: "Shop absorbs it",
  shared: "Shared between customer and shop",
};

/* A signature is stored as a small image string inside the receipt row. Capped so
   one oversized photo cannot make every receipt list slow to load. */
export const MAX_SIGNATURE_CHARS = 150000;
const IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export function emptyCollection() {
  return {
    deliveryFee: "",
    deliveryFeePayer: "",
    collectionStatus: "not_requested",
    collectionMethod: "",
    recipientName: "",
    recipientPhone: "",
    collectionAt: 0,
    collectionSignature: "",
    collectionSignatureSource: "",
    collectionNote: "",
  };
}

export const feeAmount = (c) => Math.max(0, Math.round(Number(c?.deliveryFee) || 0));

/* What the CUSTOMER owes for delivery on top of the items.
   Only when the customer is the payer. "shop" is the shop's own cost, and
   "shared" has no agreed split recorded anywhere, so it is written on the paper
   but not added to what the customer must pay — adding a guessed half would be
   changing somebody's bill without being told to. */
export function customerDeliveryCharge(c) {
  return c?.deliveryFeePayer === "customer" ? feeAmount(c) : 0;
}

export function isSafeSignature(s) {
  return typeof s === "string" && s.length <= MAX_SIGNATURE_CHARS && IMAGE_DATA_URL.test(s);
}

/* "" when it can be saved, otherwise a sentence for the person at the counter.
   Only a SIGNED status demands anything. Everything else saves freely. */
export function validateCollection(c) {
  const col = { ...emptyCollection(), ...(c || {}) };
  if (!COLLECTION_STATUSES.includes(col.collectionStatus)) return "Pick a signature status.";
  if (col.deliveryFee !== "" && (Number(col.deliveryFee) < 0 || !Number.isFinite(Number(col.deliveryFee)))) {
    return "The delivery charge must be zero or more.";
  }
  if (feeAmount(col) > 0 && !FEE_PAYERS.includes(col.deliveryFeePayer)) {
    return "Say who pays the delivery charge: customer, shop or shared.";
  }
  if (col.collectionStatus === "signed") {
    if (!col.recipientName.trim()) return "Type the name of the person who signed.";
    if (!col.collectionSignature) return "Draw or upload the signature, or change the status.";
    if (!isSafeSignature(col.collectionSignature)) return "That signature image is not usable. Draw it again or upload a PNG / JPG.";
    if (!SIGNATURE_SOURCES.includes(col.collectionSignatureSource)) return "Say how the signature was captured.";
  }
  return "";
}

/* The collection fields as api.saveReceipt wants them. A signature is only kept
   when the status is Signed; a stale drawing left behind after switching to
   Declined must not be saved as if the customer had signed. */
export function toReceiptFields(c) {
  const col = { ...emptyCollection(), ...(c || {}) };
  const signed = col.collectionStatus === "signed";
  const decided = signed || col.collectionStatus === "declined";
  const fee = feeAmount(col);
  return {
    deliveryFee: fee,
    deliveryFeePayer: fee > 0 ? col.deliveryFeePayer : "",
    collectionStatus: col.collectionStatus,
    collectionMethod: col.collectionMethod || "",
    recipientName: col.recipientName.trim(),
    recipientPhone: col.recipientPhone.trim(),
    collectionAt: decided ? col.collectionAt || Date.now() : 0,
    collectionSignature: signed ? col.collectionSignature : "",
    collectionSignatureSource: signed ? col.collectionSignatureSource : "",
    collectionNote: col.collectionNote.trim(),
  };
}

/* True when there is anything worth printing beyond the ordinary receipt. */
export function hasCollectionContent(c) {
  if (!c) return false;
  return (
    feeAmount(c) > 0 ||
    (c.collectionStatus && c.collectionStatus !== "not_requested") ||
    Boolean(c.recipientName) ||
    Boolean(c.collectionMethod)
  );
}

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

const when = (ts) =>
  ts
    ? new Date(ts).toLocaleString("en-KE", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "";

/* The "Collection confirmation" block for the bottom of a receipt. It is a
   separate section, linked to the receipt by sitting on it and carrying its
   number, and it is honest about what happened:
     signed        -> the image, who, when, and how it was captured
     declined      -> says the customer declined; nothing implies a signature
     pending       -> an empty signature line to be signed on paper
     not_requested -> nothing at all (unless a delivery charge or recipient exists) */
export function collectionHtml(c, { receiptNumber = "", escape = esc } = {}) {
  if (!c) return "";
  const status = c.collectionStatus || "not_requested";
  const hasRecipient = Boolean(c.recipientName || c.recipientPhone || c.collectionMethod);
  if (status === "not_requested" && !hasRecipient) return "";

  const meta = [];
  if (c.collectionMethod) meta.push(`<tr><td>Handover</td><td class="b">${escape(METHOD_LABEL[c.collectionMethod] || c.collectionMethod)}</td></tr>`);
  if (c.recipientName) meta.push(`<tr><td>Received by</td><td class="b">${escape(c.recipientName)}</td></tr>`);
  if (c.recipientPhone) meta.push(`<tr><td>Phone</td><td>${escape(c.recipientPhone)}</td></tr>`);
  if (c.collectionAt && (status === "signed" || status === "declined")) meta.push(`<tr><td>Recorded</td><td>${escape(when(c.collectionAt))}</td></tr>`);
  if (c.collectionNote) meta.push(`<tr><td>Note</td><td>${escape(c.collectionNote)}</td></tr>`);

  let signature = "";
  if (status === "signed" && isSafeSignature(c.collectionSignature)) {
    signature = `<div class="sigbox"><img src="${c.collectionSignature}" alt="Customer signature" style="max-height:90px;max-width:100%"/>
      <div class="sigcap">${escape(SOURCE_LABEL[c.collectionSignatureSource] || "Signature")}</div></div>`;
  } else if (status === "declined") {
    signature = `<div class="sigbox"><div class="sigcap"><b>The customer declined to sign.</b> This does not affect the sale or the receipt.</div></div>`;
  } else if (status === "pending") {
    signature = `<div class="sigbox"><div style="border-bottom:1px solid #1B2430;height:46px"></div><div class="sigcap">Customer signature (to be signed on collection)</div></div>`;
  }

  return `<div class="collect">
    <div class="collecthead">Collection confirmation${receiptNumber ? ` · linked to ${escape(receiptNumber)}` : ""} · ${escape(STATUS_LABEL[status] || status)}</div>
    ${meta.length ? `<table class="collectmeta">${meta.join("")}</table>` : ""}
    ${signature}
  </div>`;
}

export const COLLECTION_CSS = `
  .collect { margin-top:20px; border:1px solid #DEE3E9; border-radius:8px; padding:12px 16px; break-inside:avoid; }
  .collecthead { font-size:13px; font-weight:800; text-transform:uppercase; letter-spacing:1px; color:#5A6472; margin-bottom:8px; }
  table.collectmeta td { padding:3px 0; font-size:15px; vertical-align:top; }
  table.collectmeta td:first-child { color:#5A6472; width:120px; }
  .sigbox { margin-top:10px; }
  .sigcap { font-size:12.5px; color:#5A6472; margin-top:4px; }
`;

/* Rows for the totals table: the delivery charge on its own line, then what the
   customer actually has to pay. `money` formats a number as "KES 1,200". Returns
   "" when there is no delivery charge so an ordinary receipt is unchanged. */
export function deliveryRowsHtml(c, grand, money, escape = esc) {
  const fee = feeAmount(c);
  if (!fee) return "";
  const payer = c.deliveryFeePayer;
  if (payer === "customer") {
    return `<tr><td>Delivery charge</td><td class="r">${money(fee)}</td></tr>
      <tr class="grand"><td>Amount payable</td><td class="r">${money(grand + fee)}</td></tr>`;
  }
  const note = payer === "shop" ? "paid by the shop" : "shared with the shop";
  return `<tr><td>Delivery charge (${escape(note)}, not added)</td><td class="r">${money(fee)}</td></tr>`;
}
