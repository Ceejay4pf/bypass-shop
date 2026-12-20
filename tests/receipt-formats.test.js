import test from "node:test";
import assert from "node:assert/strict";
import { renderReceipt, RECEIPT_FORMATS, resolveFormat } from "../src/lib/receiptFormats.js";

const base = (over = {}) => ({
  docTitle: "Receipt", number: "RC-2026-0042", isDelivery: false,
  customer: "Jane <script>alert(1)</script> Wanjiru", phone: "0712345678",
  when: "20 December 2026, 10:15", user: "Brian",
  lines: [
    { desc: "Toyota Fielder front left headlight", qty: "1", price: 8500, total: 8500 },
    { desc: "Brake pads (set) Honda CR-V 2012-2016", qty: "2", price: 3200, total: 6400 },
  ],
  totalQty: 3, gross: 14900, disc: 400, vatOn: false, vatMode: "inclusive", vatPct: 16,
  net: 14500, vat: 0, grand: 14500, method: "M-PESA", payRef: "SLK12345AB", paid: 15000, change: 500, balance: 0,
  stamp: "DISCOUNTED", stampColor: "#B45309", customStamp: "",
  accent: "#2563EB",
  brand: { name: "Sure Fit Auto Spares", tagline: "Quality parts", location: "Bypass, Thika", phone: "0700 000 000", email: "info@example.com", kraPin: "P000000000X" },
  taglineHtml: "Quality parts", terms: "Goods once sold are not returnable.", footer: "Thank you for shopping with us",
  words: "Fourteen thousand five hundred shillings only",
  ...over,
});

test("there are 8 formats, each with a unique key", () => {
  assert.equal(RECEIPT_FORMATS.length, 8);
  assert.equal(new Set(RECEIPT_FORMATS.map((f) => f.key)).size, 8);
});

test("every format renders a full document with the number, total and customer", () => {
  for (const f of RECEIPT_FORMATS) {
    const html = renderReceipt(f.key, base());
    assert.ok(html.startsWith("<!doctype html>"), f.key);
    assert.ok(html.includes("RC-2026-0042"), `${f.key}: number`);
    assert.ok(/14,500/.test(html), `${f.key}: total`);
    assert.ok(html.includes("Toyota Fielder front left headlight"), `${f.key}: item`);
    assert.ok(html.includes("window.print"), `${f.key}: prints`);
  }
});

test("formats marked 'no table' contain no table markup, 'table' ones do", () => {
  for (const f of RECEIPT_FORMATS) {
    const html = renderReceipt(f.key, base());
    const hasTable = /<table[\s>]/.test(html);
    assert.equal(hasTable, f.table, `${f.key} table=${f.table} but hasTable=${hasTable}`);
  }
});

test("customer text is escaped in every format", () => {
  for (const f of RECEIPT_FORMATS) {
    const html = renderReceipt(f.key, base());
    assert.ok(!html.includes("<script>alert(1)"), `${f.key} leaked raw script`);
  }
});

test("a delivery note shows no prices or money in any format", () => {
  for (const f of RECEIPT_FORMATS) {
    const html = renderReceipt(f.key, base({ isDelivery: true, docTitle: "Delivery Note" }));
    assert.ok(!/KES/.test(html), `${f.key} shows KES`);
    assert.ok(!/8,500|3,200|14,500/.test(html), `${f.key} shows a price`);
    assert.ok(/Received/i.test(html), `${f.key} has the received line`);
  }
});

test("VAT lines appear when VAT is on", () => {
  for (const f of RECEIPT_FORMATS) {
    const html = renderReceipt(f.key, base({ vatOn: true, vat: 2000, net: 12500, docTitle: "Tax Invoice" }));
    assert.ok(/VAT 16%/.test(html), `${f.key}: VAT row`);
    assert.ok(/P000000000X/.test(html), `${f.key}: PIN`);
  }
});

test("credit sale shows the balance due", () => {
  for (const f of RECEIPT_FORMATS) {
    const html = renderReceipt(f.key, base({ paid: 5000, change: 0, balance: 9500, stamp: "ON CREDIT", stampColor: "#DC3B2E" }));
    assert.ok(/9,500/.test(html), `${f.key}: balance`);
  }
});

test("custom stamp wording prints; old saved names still resolve", () => {
  for (const f of RECEIPT_FORMATS) {
    assert.ok(renderReceipt(f.key, base({ customStamp: "RECEIVED WITH THANKS" })).includes("RECEIVED WITH THANKS"), f.key);
  }
  assert.equal(resolveFormat("Modern"), "Modern cards");
  assert.equal(resolveFormat("Narrow (80mm roll)"), "Narrow (80mm roll)");
  assert.equal(resolveFormat("nonsense"), "Classic");
  assert.ok(renderReceipt("nonsense", base()).includes("RC-2026-0042"));
});
