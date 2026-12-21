// KRA PIN Checker (GavaConnect). Secrets: KRA_CONSUMER_KEY, KRA_CONSUMER_SECRET
// (optional KRA_BASE_URL, e.g. https://sbx.kra.go.ke for testing). Keys stay on the server.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    // Staff only: the caller must be signed in and belong to a shop.
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: who } = await db.auth.getUser(jwt);
    const { data: shops } = who?.user
      ? await db.from("user_shops").select("shop_id").eq("user_id", who.user.id).limit(1)
      : { data: null };
    if (!shops?.length) return reply({ error: "Sign in as shop staff first." });

    const { pin } = await req.json();
    if (!/^[AP]\d{9}[A-Z]$/.test(pin ?? "")) return reply({ error: "That is not a valid KRA PIN format." });
    const key = Deno.env.get("KRA_CONSUMER_KEY"), secret = Deno.env.get("KRA_CONSUMER_SECRET");
    if (!key || !secret) return reply({ error: "KRA keys are not set up yet." });
    const base = Deno.env.get("KRA_BASE_URL") || "https://api.kra.go.ke";
    const auth = await fetch(`${base}/v1/token/generate?grant_type=client_credentials`,
      { headers: { Authorization: "Basic " + btoa(`${key}:${secret}`) } });
    const token = (await auth.json()).access_token;
    if (!token) return reply({ error: "KRA did not accept the keys." });
    const res = await fetch(`${base}/checker/v1/pinbypin`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ KRAPIN: pin }),
    });
    const out = await res.json();
    if (!out?.PINDATA?.Name) return reply({ error: out?.ErrorMessage || "KRA found no name for that PIN." });
    return reply({ name: out.PINDATA.Name, status: out.PINDATA.StatusOfPIN });
  } catch (_e) {
    return reply({ error: "Could not reach KRA. Try again." });
  }
});
