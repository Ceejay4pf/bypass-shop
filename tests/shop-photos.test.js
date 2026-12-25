import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SHOP_PHOTOS, ownPhotosFor, slidesFor, slideAlt, SLIDES } from "../src/lib/slides.js";

test("every shop photograph exists, is a sensible size, and has a thumbnail", () => {
  for (const [slug, list] of Object.entries(SHOP_PHOTOS)) {
    assert.ok(list.length > 0, slug);
    for (const p of list) {
      for (const f of [p.image, p.thumb]) {
        const path = new URL(`../public${f}`, import.meta.url);
        assert.ok(fs.existsSync(path), `${slug}: ${f} is missing`);
      }
      assert.ok(fs.statSync(new URL(`../public${p.image}`, import.meta.url)).size < 300_000, `${p.image} is too heavy for a phone`);
      assert.equal(p.own, true);
    }
  }
});

test("a shop's own photographs open its page, with the stock ones behind them", () => {
  const motor = slidesFor("jaspare-auto");
  assert.equal(motor[0].image, "/shops/motormate-sign.jpg");
  assert.equal(motor.length, ownPhotosFor("jaspare-auto").length + SLIDES.length);
  assert.deepEqual(slidesFor("jeyden-autospares").slice(0, 1).map((s) => s.image), ["/shops/jeyden-front.jpg"]);
});

test("shops without photographs are unchanged, and the description says 'at the shop'", () => {
  assert.equal(slidesFor("surefit-autoparts").some((s) => s.own), false);
  assert.equal(slidesFor("nobody").length, SLIDES.length);
  assert.match(slideAlt(SHOP_PHOTOS["jaspare-auto"][0]), /at the shop$/);
});
