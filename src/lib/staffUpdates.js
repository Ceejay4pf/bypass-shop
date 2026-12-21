/* STAFF UPDATES — daily status posts with one photo, kept in staff_posts and the private
   staff-media bucket (supabase/staff_updates.sql). Who sees a post is decided by the database. */
import { supabase } from "./supabase.js";
import { cleanText, checkImage } from "./staffUpdatesCore.js";
export * from "./staffUpdatesCore.js";

/* ---------------- Photos ---------------- */

/* Shrinks a photo to something a phone on mobile data can upload: 1280 px, JPEG. */
export async function compressImage(file, max = 1280, quality = 0.8) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((res) => c.toBlob(res, "image/jpeg", quality));
  if (!blob) throw new Error("Could not prepare the picture.");
  return blob;
}

const BUCKET = "staff-media";

async function withUrls(posts) {
  const paths = posts.map((p) => p.image_path).filter(Boolean);
  if (!paths.length) return posts;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  const url = new Map((data || []).map((d) => [d.path, d.signedUrl]));
  return posts.map((p) => ({ ...p, imageUrl: p.image_path ? url.get(p.image_path) || null : null }));
}

/* ---------------- Updates ---------------- */

export async function fetchPosts({ userId = null, limit = 60 } = {}) {
  let q = supabase.from("staff_posts").select("*").order("created_at", { ascending: false }).limit(limit);
  if (userId) q = q.eq("user_id", userId);
  const { data, error } = await q;
  if (error) throw error;
  return withUrls(data || []);
}

export async function createPost({ userId, author, body, file }) {
  const text = cleanText(body);
  if (!text && !file) throw new Error("Write something or add a picture.");
  let path = null;
  if (file) {
    const bad = checkImage(file);
    if (bad) throw new Error(bad);
    const blob = await compressImage(file);
    path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
    if (up.error) throw up.error;
  }
  const { error } = await supabase.from("staff_posts").insert({ user_id: userId, author, body: text, image_path: path });
  if (error) {
    if (path) await supabase.storage.from(BUCKET).remove([path]);
    throw error;
  }
}

export async function deletePost(post) {
  const { error } = await supabase.from("staff_posts").delete().eq("id", post.id);
  if (error) throw error;
  if (post.image_path) await supabase.storage.from(BUCKET).remove([post.image_path]);
}

export function subscribePosts(onChange) {
  const ch = supabase.channel("staff-posts-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "staff_posts" }, onChange)
    .subscribe();
  return () => supabase.removeChannel(ch);
}
