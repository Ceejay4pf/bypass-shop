import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { businessCardHtml, cardSheetHtml, qrRowHtml, cardInfoFromShop, cardInfoFromBranch, prettyPhone, CARD_BLUE, CARD_RED, CARD_BLACK, CARD_PICTURE, DELIVERY_LINE } from "../src/lib/businessCard.js";

const motor = { slug: "jaspare-auto", name: "Motormate Auto Spares Shop" };

test("a card is white, blue, red and black, names the shop and shows the Prado J150 headlight", () => {
  const html = businessCardHtml(cardInfoFromShop(motor), { origin: "https://x.test" });
  for (const c of [CARD_BLUE, CARD_RED, CARD_BLACK, "#fff"]) assert.ok(html.includes(c), c);
  assert.ok(html.includes("Motormate Auto Spares Shop"));
  assert.ok(html.includes(`https://x.test${CARD_PICTURE}`));
  assert.ok(html.includes("0724 450 852") && html.includes("0795 697 135"));
  assert.ok(html.includes("Near Total Northlands") && html.includes(DELIVERY_LINE));
  assert.ok(fs.existsSync(new URL(`../public${CARD_PICTURE}`, import.meta.url)), "the headlight picture is missing");
});

test("shop names and details are escaped, and a shop with no phone gets no phone line", () => {
  const html = businessCardHtml({ name: "A <b>&</b> Co", phones: [], location: "", email: "" });
  assert.ok(html.includes("A &lt;b&gt;&amp;&lt;/b&gt; Co"));
  assert.equal(cardInfoFromShop({ slug: "quickjet-autospares", name: "Quick Jet" }).phones.length, 0);
});

test("a shop's own row beats the built-in details; phones are tidied", () => {
  const i = cardInfoFromShop({ slug: "surefit-autoparts", name: "Sure Fit", location: "Elsewhere", phone: "+254791285634" });
  assert.equal(i.location, "Elsewhere");
  assert.deepEqual(i.phones, ["0791 285 634"]);
  assert.equal(prettyPhone("0724450852"), "0724 450 852");
  assert.equal(prettyPhone("n/a"), "n/a");
  assert.deepEqual(cardInfoFromBranch({ name: "M", phone: "0724 450 852 / 0795 697 135" }).phones, ["0724 450 852", "0795 697 135"]);
});

test("on a receipt the card sits between the two QR codes", () => {
  const row = qrRowHtml("<i>QR-ONE</i>", businessCardHtml({ name: "Shop" }), "<i>QR-TWO</i>");
  const a = row.indexOf("QR-ONE"), c = row.indexOf('class="bizcard"'), b = row.indexOf("QR-TWO");
  assert.ok(a > 0 && a < c && c < b);
});

test("a sheet carries up to ten cards", () => {
  assert.equal((cardSheetHtml({ name: "S" }, { copies: 10 }).match(/class="bizcard"/g) || []).length, 10);
  assert.equal((cardSheetHtml({ name: "S" }, { copies: 1 }).match(/class="bizcard"/g) || []).length, 1);
  assert.equal((cardSheetHtml({ name: "S" }, { copies: 99 }).match(/class="bizcard"/g) || []).length, 10);
});
