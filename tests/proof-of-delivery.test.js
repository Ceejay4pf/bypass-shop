import test from "node:test";
import assert from "node:assert/strict";
import { proofOfDeliveryHtml } from "../src/lib/proofOfDelivery.js";

const info = { branch: { name: "Shop" } };
const receipt = { number: "R-1", customer: "<b>A</b>", lines: [{ desc: "Mirror", qty: 2, price: 4321 }] };
const make = (extra) => proofOfDeliveryHtml({ info, receipt: { ...receipt, ...extra } });

test("lists items without prices and escapes text", () => {
  const h = make();
  assert.match(h, /Total items: 2/);
  assert.ok(!h.includes("4321") && !h.includes("4,321"));
  assert.ok(!h.includes("<b>A</b>"));
  assert.match(h, /Received by \(name/);
});

test("a declined signature gets no signing line", () => {
  const h = make({ collectionStatus: "declined" });
  assert.match(h, /declined to sign/);
  assert.ok(!h.includes("Received by (name"));
});
