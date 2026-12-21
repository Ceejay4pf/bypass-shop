/* Phone alerts: pop-ups that arrive even when the app is closed (Web Push).
   The phone gives this app a private address (a "subscription"); we save it against
   the signed-in person, and supabase/functions/send-push sends to it. */
import { supabase } from "./supabase.js";
import { pushStatus, urlBase64ToUint8Array } from "./pushCore.js";

const KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || "";

const supported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export async function currentPushStatus() {
  let subscribed = false;
  if (supported()) {
    try {
      const reg = await navigator.serviceWorker.ready;
      subscribed = Boolean(await reg.pushManager.getSubscription());
    } catch { /* treated as off */ }
  }
  return pushStatus({
    supported: supported(), key: KEY,
    permission: supported() ? Notification.permission : "default", subscribed,
  });
}

export async function enablePush() {
  if (!supported()) throw new Error("This browser can't show phone alerts.");
  if (!KEY) throw new Error("Phone alerts are not set up on this site yet.");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Alerts were not allowed. Allow them in the phone's settings for this app.");
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(KEY) });
  }
  const j = sub.toJSON();
  const { error } = await supabase.rpc("save_push_sub", {
    p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh || "", p_auth: j.keys?.auth || "",
  });
  if (error) throw new Error(error.message);
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  await supabase.rpc("drop_push_sub", { p_endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe();
}
