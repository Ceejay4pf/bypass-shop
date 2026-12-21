/* The pure parts of phone alerts (no browser, no database), so they can be tested. */
export function urlBase64ToUint8Array(b64) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/* One word for what the button should say. Pure, so it can be tested.
   unsupported = this browser cannot do it (an iPhone tab: install to the Home Screen first)
   nokey       = the site was built without the public key
   denied      = the person said No in the phone's settings
   on | off    = working */
export function pushStatus({ supported, key, permission, subscribed }) {
  if (!supported) return "unsupported";
  if (!key) return "nokey";
  if (permission === "denied") return "denied";
  return subscribed && permission === "granted" ? "on" : "off";
}
