/* Profile photo and the "seen by" counts on updates. Database: supabase/profile_photo_views.sql */
import { supabase } from "./supabase.js";

/* A square, 256 px JPEG as a data URL: small enough to live in the profile row itself. */
export async function squarePhoto(file, size = 256, quality = 0.82) {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  return c.toDataURL("image/jpeg", quality);
}

export async function fetchMyPhoto(userId) {
  const { data } = await supabase.from("staff_profiles").select("photo").eq("user_id", userId).maybeSingle();
  return data?.photo || "";
}

export async function saveMyPhoto(userId, photo) {
  const { error } = await supabase.from("staff_profiles").upsert({ user_id: userId, photo });
  if (error) throw error;
  window.dispatchEvent(new Event("profile-photo"));
}

export async function recordViews(ids) {
  if (!ids.length) return;
  await supabase.rpc("record_post_views", { p_ids: ids }).catch(() => {});
}

export async function myViews() {
  const { data, error } = await supabase.rpc("my_post_views");
  if (error) return { total: 0, posts: {} };
  return data || { total: 0, posts: {} };
}

/* "1 view", "2 views", "1.2k views" */
export function viewsLabel(n) {
  const v = Number(n) || 0;
  const t = v >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(v);
  return `${t} ${v === 1 ? "view" : "views"}`;
}
