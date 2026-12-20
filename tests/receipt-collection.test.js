import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyCollection, customerDeliveryCharge, validateCollection, toReceiptFields,
  collectionHtml, deliveryRowsHtml, isSafeSignature, feeAmount,
} from "../src/lib/receiptCollection.js";

const PNG = "data:image/png;base64,iVBORw0KGgo=";
const money = (n) => `KES ${Math.round(n).toLocaleString()}`;

test("an untouched form is valid and sends nothing special", () => {
  const c = emptyCollection();
  assert.equal(validateCollection(c), "");
  const f = toReceiptFields(c);
  assert.equal(f.collectionStatus, "not_requested");
  assert.equal(f.deliveryFee, 0);
  assert.equal(f.collectionSignature, "");
  assert.equal(collectionHtml(c), "");
  assert.equal(deliveryRowsHtml(c, 1000, money), "");
});

test("declined, pending and not requested never block a save", () => {
  for (const s of ["declined", "pending", "not_requested"]) {
    assert.equal(validateCollection({ ...emptyCollection(), collectionStatus: s }), "");
  }
});

test("signed needs a name, a usable image and a capture method", () => {
  const base = { ...emptyCollection(), collectionStatus: "signed" };
  assert.match(validateCollection(base), /name/);
  assert.match(validateCollection({ ...base, recipientName: "Jane" }), /signature/i);
  assert.match(validateCollection({ ...base, recipientName: "Jane", collectionSignature: "javascript:alert(1)", collectionSignatureSource: "touch" }), /not usable/);
  assert.match(validateCollection({ ...base, recipientName: "Jane", collectionSignature: PNG }), /how the signature/);
  assert.equal(validateCollection({ ...base, recipientName: "Jane", collectionSignature: PNG, collectionSignatureSource: "touch" }), "");
});

test("only image data URLs under the cap count as a signature", () => {
  assert.equal(isSafeSignature(PNG), true);
  assert.equal(isSafeSignature("data:text/html;base64,AAAA"), false);
  assert.equal(isSafeSignature(`data:image/png;base64,${"A".repeat(200000)}`), false);
  assert.equal(isSafeSignature(`data:image/png;base64,"><script>`), false);
});

test("a stale drawing is dropped when status is no longer signed", () => {
  const f = toReceiptFields({ ...emptyCollection(), collectionStatus: "declined", collectionSignature: PNG, collectionSignatureSource: "touch" });
  assert.equal(f.collectionSignature, "");
  assert.equal(f.collectionSignatureSource, "");
  assert.ok(f.collectionAt > 0);
});

test("a delivery charge needs a payer and is only billed to the customer when they pay it", () => {
  assert.match(validateCollection({ ...emptyCollection(), deliveryFee: "300" }), /who pays/i);
  assert.equal(customerDeliveryCharge({ deliveryFee: "300", deliveryFeePayer: "customer" }), 300);
  assert.equal(customerDeliveryCharge({ deliveryFee: "300", deliveryFeePayer: "shop" }), 0);
  assert.equal(customerDeliveryCharge({ deliveryFee: "300", deliveryFeePayer: "shared" }), 0);
  assert.equal(feeAmount({ deliveryFee: "-5" }), 0);
  assert.match(validateCollection({ ...emptyCollection(), deliveryFee: "-5", deliveryFeePayer: "customer" }), /zero or more/);
});

test("the delivery charge prints on its own line and never changes the item total", () => {
  const html = deliveryRowsHtml({ deliveryFee: "300", deliveryFeePayer: "customer" }, 5000, money);
  assert.match(html, /Delivery charge/);
  assert.match(html, /KES 5,300/);
  const shop = deliveryRowsHtml({ deliveryFee: "300", deliveryFeePayer: "shop" }, 5000, money);
  assert.doesNotMatch(shop, /Amount payable/);
});

test("the paper is honest about how a signature was captured", () => {
  const signed = collectionHtml({ ...emptyCollection(), collectionStatus: "signed", recipientName: "Jane <b>", collectionSignature: PNG, collectionSignatureSource: "whatsapp", collectionAt: 1700000000000 }, { receiptNumber: "RCP-2026-0001" });
  assert.match(signed, /received on WhatsApp/);
  assert.match(signed, /not a verified digital signature/);
  assert.match(signed, /Jane &lt;b&gt;/);
  const declined = collectionHtml({ ...emptyCollection(), collectionStatus: "declined" });
  assert.match(declined, /declined to sign/);
  assert.doesNotMatch(declined, /<img/);
});
