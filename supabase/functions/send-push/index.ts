// Sends the phone pop-ups. The database calls this (see supabase/push_alerts.sql) whenever a
// notification, a staff message, a customer enquiry or a customer request is saved.
//
// Secrets (Supabase > Edge Functions > Secrets, or `supabase secrets set`):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY   from:  npx web-push generate-vapid-keys
//   VAPID_SUBJECT                         e.g.  mailto:you@example.com
//   PUSH_SECRET                           the same text as push_config.secret in the SQL
// Deploy:  supabase functions deploy send-push --no-verify-jwt
//
// Optional: PUSH_TYPES = comma list of notification types to push (default: every type).

import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
webpush.setVapidDetails(
  Deno.env.get("VAPID_SUBJECT") ?? "mailto:admin@example.com",
  Deno.env.get("VAPID_PUBLIC_KEY") ?? "",
  Deno.env.get("VAPID_PRIVATE_KEY") ?? "",
);
const SECRET = Deno.env.get("PUSH_SECRET") ?? "";
const TYPES = (Deno.env.get("PUSH_TYPES") ?? "").split(",").map((s) => s.trim()).filter(Boolean);

const money = (n: unknown) => (n == null ? "" : ` (KSh ${Number(n).toLocaleString("en-KE")})`);
const clip = (s: unknown, n = 140) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

async function members(shopId: string | null, roles?: string[]): Promise<string[]> {
  if (!shopId) return [];
  let q = db.from("user_shops").select("user_id, role").eq("shop_id", shopId);
  if (roles) q = q.in("role", roles);
  const { data } = await q;
  return (data ?? []).map((r: { user_id: string }) => r.user_id);
}

async function shopName(shopId: string | null): Promise<string> {
  if (!shopId) return "";
  const { data } = await db.from("shops").select("name").eq("id", shopId).maybeSingle();
  return data?.name ?? "";
}

Deno.serve(async (req) => {
  if (!SECRET || req.headers.get("x-push-secret") !== SECRET) return new Response("no", { status: 401 });
  try {
    const { table, record: r } = await req.json();
    let title = "Bypass Shop", body = "", tag = table, to: string[] = [];
    const shopId: string | null = r?.shop_id ?? null;

    if (table === "notifications") {
      if (TYPES.length && !TYPES.includes(String(r.type))) return new Response("skipped");
      const who = r.by_name || "Someone";
      const what: Record<string, string> = {
        sale: `${who} sold ${r.qty ?? ""} × ${r.name ?? "a part"}${money(r.total)}`,
        new_item: `${who} added ${r.name ?? "a part"}`,
        stock: `${who} stocked ${r.qty ?? ""} × ${r.name ?? "a part"}`,
        adjust: `${who} adjusted ${r.name ?? "a part"}`,
        delete: `${who} deleted ${r.name ?? "a part"}`,
      };
      title = [r.type === "sale" ? "Sale" : "Stock update", await shopName(shopId)].filter(Boolean).join(" · ");
      body = what[String(r.type)] ?? `${r.type}: ${r.name ?? ""}`;
      to = await members(shopId, ["admin", "manager"]);
    } else if (table === "messages") {
      // The assistant only repeats what already sent its own alert.
      if (!r.user_id && r.author === "Customer Assistant") return new Response("skipped");
      title = clip(r.author || "Staff Feed", 40);
      body = clip(r.body);
      tag = "chat";
      to = r.to_user ? [r.to_user] : await members(shopId);
      to = to.filter((id) => id !== r.user_id);            // not to the person who wrote it
    } else if (table === "customer_inbox") {
      title = `Customer enquiry · ${clip(r.name, 30)}`;
      body = clip(r.message);
      to = await members(shopId);
    } else if (table === "customer_requests") {
      title = "Customer request";
      body = clip([r.text, r.car ? `(${r.car})` : ""].join(" "));
      to = await members(shopId);
    } else {
      return new Response("ignored");
    }
    to = [...new Set(to)];
    if (!to.length) return new Response("nobody");

    const { data: subs } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", to);
    const payload = JSON.stringify({ title, body, tag, url: "/" });
    const dead: string[] = [];
    await Promise.all((subs ?? []).map(async (s: { id: string; endpoint: string; p256dh: string; auth: string }) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: "high" });
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.id);     // the phone removed the app or the permission
      }
    }));
    if (dead.length) await db.from("push_subscriptions").delete().in("id", dead);
    return new Response(`sent ${(subs ?? []).length - dead.length}`);
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
