/* Profile photos, loaded once and shared by every avatar (matched on the account name). */
import { useEffect, useState } from "react";
import { supabase } from "./supabase.js";

let map = new Map();
let loaded = false;
const subs = new Set();
const key = (n) => String(n || "").trim().toLowerCase();
const emit = () => subs.forEach((f) => f((v) => v + 1));

export async function loadPhotos() {
  loaded = true;
  const { data, error } = await supabase.from("staff_profiles").select("full_name, photo");
  if (error) { loaded = false; return; }
  map = new Map((data || []).filter((r) => r.photo).map((r) => [key(r.full_name), r.photo]));
  emit();
}

if (typeof window !== "undefined") window.addEventListener("profile-photo", () => loadPhotos());

export function usePhoto(name) {
  const [, tick] = useState(0);
  useEffect(() => {
    subs.add(tick);
    if (!loaded) loadPhotos(); else tick((v) => v + 1);
    return () => subs.delete(tick);
  }, []);
  return map.get(key(name)) || "";
}
