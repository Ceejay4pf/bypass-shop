import test from "node:test";
import assert from "node:assert/strict";
import { KNOWN_SHOPS, mergeShops, resolveRoute, storesOf, topLevelShops, groupOf, isStore } from "../src/lib/shopRoute.js";

test("the picker knows the four independent shops, then Jaspare Auto and its two stores", () => {
  assert.deepEqual(
    KNOWN_SHOPS.map((s) => s.slug),
    ["jaspare-auto", "surefit-autoparts", "jeyden-autospares", "quickjet-autospares",
     "jaspare-main", "jaspare-city-beans", "jaspare-go-down"],
  );
});

test("Jaspare Auto is one ordinary main shop (no hub), closed until migration 16 has run", () => {
  const main = KNOWN_SHOPS.find((s) => s.slug === "jaspare-main");
  assert.equal(main.name, "Jaspare Auto — Main Shop");
  assert.ok(!main.group);
  assert.equal(main.ready, false);
  assert.equal(main.setupFile, "supabase/multishop/16_jaspare_main_with_two_stores.sql");
});

test("City Beans is Store 1 and Go Down is Store 2, both inside the main shop", () => {
  const stores = storesOf(KNOWN_SHOPS, "jaspare-main");
  assert.deepEqual(stores.map((s) => [s.slug, s.storeNo]), [["jaspare-city-beans", 1], ["jaspare-go-down", 2]]);
});

test("the picker hides the stores: they live inside Jaspare Auto, not beside it", () => {
  const top = topLevelShops(KNOWN_SHOPS).map((s) => s.slug);
  assert.ok(top.includes("jaspare-main"));
  assert.ok(!top.includes("jaspare-city-beans"));
  assert.ok(!top.includes("jaspare-go-down"));
  assert.equal(top.length, KNOWN_SHOPS.length - 2);
});

test("the main shop and each store know the same family; other shops have none", () => {
  const fromMain = groupOf(KNOWN_SHOPS, "jaspare-main");
  const fromStore = groupOf(KNOWN_SHOPS, "jaspare-go-down");
  assert.equal(fromMain.main.slug, "jaspare-main");
  assert.deepEqual(fromMain.stores.map((s) => s.slug), ["jaspare-city-beans", "jaspare-go-down"]);
  assert.equal(fromStore.main.slug, "jaspare-main");
  assert.deepEqual(fromStore.stores.map((s) => s.slug), fromMain.stores.map((s) => s.slug));
  assert.equal(groupOf(KNOWN_SHOPS, "surefit-autoparts"), null);
  assert.equal(groupOf(KNOWN_SHOPS, "nope"), null);
  assert.equal(isStore(KNOWN_SHOPS.find((s) => s.slug === "jaspare-city-beans")), true);
  assert.equal(isStore(KNOWN_SHOPS.find((s) => s.slug === "jaspare-main")), false);
});

test("every shop, the main shop included, opens its ordinary door", () => {
  const list = mergeShops([{ slug: "jaspare-main", name: "Jaspare Auto — Main Shop" }, { slug: "surefit-autoparts", name: "Sure Fit" }]);
  assert.equal(resolveRoute({ path: "/jaspare-main", shops: list }).view, "door");
  assert.equal(resolveRoute({ path: "/surefit-autoparts", shops: list }).view, "door");
  assert.equal(resolveRoute({ path: "/jaspare-main/login", shops: list }).view, "staff");
  assert.equal(resolveRoute({ path: "/jaspare-city-beans", shops: list }).view, "door");
});

test("database rows activate the group tiles and keep the relationship", () => {
  const merged = mergeShops([{ slug: "jaspare-main", name: "x" }, { slug: "jaspare-go-down", name: "y" }]);
  const main = merged.find((s) => s.slug === "jaspare-main");
  const go = merged.find((s) => s.slug === "jaspare-go-down");
  const city = merged.find((s) => s.slug === "jaspare-city-beans");
  assert.equal(main.ready, true);
  assert.ok(!main.group);
  assert.equal(go.parentSlug, "jaspare-main");
  assert.equal(city.ready, false);
});

test("Jaspare Auto (main) and Motomate are the two oversight shops", () => {
  const over = KNOWN_SHOPS.filter((s) => s.oversight).map((s) => s.slug).sort();
  assert.deepEqual(over, ["jaspare-auto", "jaspare-main"]);
  const merged = mergeShops([{ slug: "jaspare-auto", name: "Motomate" }]);
  assert.equal(merged.find((s) => s.slug === "jaspare-auto").oversight, true);
  assert.ok(!merged.find((s) => s.slug === "surefit-autoparts").oversight);
});

import { screensFor, screenAllowed } from "../src/lib/shopModules.js";

test("Jaspare stores keep stock screens only: no sales, orders, requests, quotes, receipts, papers or credit", () => {
  for (const slug of ["jaspare-city-beans", "jaspare-go-down"]) {
    for (const id of ["inventory", "prices", "transfers", "feed", "print", "reports"]) assert.ok(screenAllowed(slug, id), `${slug} ${id}`);
    for (const id of ["sell", "orders", "requests", "quote", "receipt", "papers", "credit"]) assert.ok(!screenAllowed(slug, id), `${slug} ${id}`);
  }
  assert.equal(screensFor("jaspare-main"), null);
});


test("a main-shop admin looking into a store has every screen; the store's own staff keep stock only", () => {
  assert.equal(screenAllowed("jaspare-city-beans", "sales"), false);
  assert.equal(screenAllowed("jaspare-city-beans", "sales", true), true);
  assert.equal(screenAllowed("jaspare-city-beans", "inventory"), true);
  assert.equal(screenAllowed("jaspare-go-down", "transfers", true), true);
});
