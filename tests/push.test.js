import test from "node:test";
import assert from "node:assert/strict";
import { pushStatus, urlBase64ToUint8Array } from "../src/lib/pushCore.js";

test("the button says what is true: unsupported, no key, blocked, off, on", () => {
  assert.equal(pushStatus({ supported: false, key: "k", permission: "default", subscribed: false }), "unsupported");
  assert.equal(pushStatus({ supported: true, key: "", permission: "default", subscribed: false }), "nokey");
  assert.equal(pushStatus({ supported: true, key: "k", permission: "denied", subscribed: true }), "denied");
  assert.equal(pushStatus({ supported: true, key: "k", permission: "default", subscribed: false }), "off");
  assert.equal(pushStatus({ supported: true, key: "k", permission: "granted", subscribed: false }), "off");
  assert.equal(pushStatus({ supported: true, key: "k", permission: "granted", subscribed: true }), "on");
});

test("a VAPID public key (url-safe base64) becomes the 65 bytes the browser wants", () => {
  const key = "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U";
  const bytes = urlBase64ToUint8Array(key);
  assert.equal(bytes.length, 65);
  assert.equal(bytes[0], 4);
});
