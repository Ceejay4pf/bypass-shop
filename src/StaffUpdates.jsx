/* STAFF UPDATES — the "Updates" pill in Staff Feed: a status board where staff post a
   few words and/or a photo for everyone who shares a shop. Database: supabase/staff_updates.sql */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Send, Trash2, X, Users, Eye } from "lucide-react";
import * as su from "./lib/staffUpdates.js";
import { usePhoto } from "./lib/photos.js";
import { recordViews, myViews, viewsLabel } from "./lib/profileExtras.js";
import { askConfirm } from "./lib/dialogs.jsx";

const SETUP_HINT = "Could not load. Has supabase/staff_updates.sql been run?";
const errText = (e, fallback) => e?.message || fallback;

/* ---------------- Little pieces ---------------- */

export function Avatar({ name, size = 32, onClick, ring = false }) {
  const photo = usePhoto(name);
  const h = su.hueFor(name);
  const style = {
    width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)),
    background: `linear-gradient(135deg, hsl(${h} 62% 46%), hsl(${(h + 40) % 360} 70% 38%))`,
    boxShadow: ring ? "0 0 0 3px rgba(255,255,255,.55)" : undefined,
  };
  const cls = "rounded-full flex items-center justify-center text-white font-bold shrink-0 select-none";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} active:scale-95`} style={style} title={name} aria-label={`Open ${name}'s profile`}>{photo ? <img src={photo} alt="" className="w-full h-full rounded-full object-cover" /> : su.initials(name)}</button>
  ) : (
    <div className={cls} style={style} title={name}>{photo ? <img src={photo} alt="" className="w-full h-full rounded-full object-cover" /> : su.initials(name)}</div>
  );
}

function Notice({ children, tone = "error" }) {
  const c = tone === "error" ? "bg-[#FBEAE8] border-[#DC3B2E] text-[#DC3B2E]" : "bg-[#EEF2F6] border-[#DEE3E9] text-[#5A6472]";
  return <div className={`${c} border rounded-md p-3 text-sm mb-3`}>{children}</div>;
}

/* ---------------- Updates ---------------- */

function PostCard({ post, me, admin, onOpenProfile, onDelete, compact = false, views = null }) {
  const mine = post.user_id === me;
  return (
    <div className="bg-white border border-[#DEE3E9] rounded-xl p-3">
      {!compact && (
        <div className="flex items-center gap-2 mb-2">
          <Avatar name={post.author} size={34} onClick={onOpenProfile ? () => onOpenProfile(post.user_id, post.author) : undefined} />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-[#1B2430] truncate">{mine ? "You" : post.author}</div>
            <div className="text-[11px] text-[#5A6472]">{su.whenLabel(post.created_at)}</div>
          </div>
          {(mine || admin) && onDelete && (
            <button onClick={() => onDelete(post)} className="text-[#5A6472] hover:text-[#DC3B2E] p-1" aria-label="Delete update"><Trash2 size={14} /></button>
          )}
        </div>
      )}
      {post.body && <p className="text-sm text-[#1B2430] whitespace-pre-wrap break-words">{post.body}</p>}
      {post.image_path && (
        post.imageUrl
          ? <img src={post.imageUrl} alt="" loading="lazy" className="mt-2 w-full max-h-80 object-cover rounded-lg bg-[#F3F5F8]" />
          : <div className="mt-2 text-xs text-[#9AA3AF] bg-[#F3F5F8] rounded-lg py-6 text-center">Picture unavailable</div>
      )}
      {compact && <div className="text-[11px] text-[#5A6472] mt-2">{su.whenLabel(post.created_at)}</div>}
      {mine && views !== null && (
        <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-[#5A6472]"><Eye size={12} />{viewsLabel(views)}</div>
      )}
    </div>
  );
}

export function UpdatesPane({ userId, user, admin }) {
  const [posts, setPosts] = useState(null);
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pick = useRef(null);
  const [counts, setCounts] = useState({ total: 0, posts: {} });

  const load = useCallback(async () => {
    try {
      const list = await su.fetchPosts();
      setPosts(list); setErr("");
      recordViews(list.filter((p) => p.user_id !== userId).map((p) => p.id));   // being shown counts as seen
      myViews().then(setCounts);
    }
    catch (e) { setErr(errText(e, SETUP_HINT)); setPosts([]); }
  }, []);

  useEffect(() => {
    load();
    const off = su.subscribePosts(load);
    return () => off();
  }, [load]);

  useEffect(() => {
    if (!file) { setPreview(""); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const choose = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const bad = su.checkImage(f);
    if (bad) { setErr(bad); return; }
    setErr(""); setFile(f);
  };

  const post = async () => {
    if (busy || (!text.trim() && !file)) return;
    setBusy(true); setErr("");
    try {
      await su.createPost({ userId, author: user, body: text, file });
      setText(""); setFile(null);
      await load();
    } catch (e) { setErr(errText(e, "Could not post. Try again.")); }
    finally { setBusy(false); }
  };

  const remove = async (p) => {
    const ok = await askConfirm({ title: "Delete this update?", message: "It is removed for everyone.", confirmLabel: "Delete", danger: true });
    if (!ok) return;
    try { await su.deletePost(p); load(); } catch (e) { setErr(errText(e, "Could not delete.")); }
  };

  return (
    <div className="flex-1 overflow-y-auto space-y-3 pb-2">
      <div className="bg-white border border-[#DEE3E9] rounded-xl p-3">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={2000}
          placeholder="Share today's status, a win, or a photo…"
          className="w-full resize-none text-sm outline-none" />
        {preview && (
          <div className="relative mt-2">
            <img src={preview} alt="" className="w-full max-h-52 object-cover rounded-lg" />
            <button onClick={() => setFile(null)} className="absolute top-1.5 right-1.5 bg-black/60 text-white rounded-full p-1" aria-label="Remove picture"><X size={14} /></button>
          </div>
        )}
        <div className="flex items-center gap-2 mt-2">
          <input ref={pick} type="file" accept="image/*" className="hidden" onChange={choose} />
          <button onClick={() => pick.current?.click()} className="flex items-center gap-1.5 text-xs font-semibold text-[#5A6472] bg-[#F3F5F8] border border-[#DEE3E9] rounded-lg px-3 py-2"><ImagePlus size={14} /> Photo</button>
          <button onClick={post} disabled={busy || (!text.trim() && !file)} className="ml-auto flex items-center gap-1.5 bg-[#2563EB] text-white font-semibold rounded-lg px-4 py-2 text-sm disabled:opacity-50">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Post
          </button>
        </div>
      </div>
      {err && <Notice>{err}</Notice>}
      {posts === null ? <div className="text-sm text-[#5A6472] text-center py-6">Loading updates…</div>
        : posts.length === 0 ? <div className="text-center text-[#5A6472] py-8"><Users size={28} className="mx-auto text-[#2563EB] mb-2" /><div className="font-semibold text-[#1B2430]">No updates yet</div><div className="text-xs mt-1">Be the first to share how today is going.</div></div>
          : posts.map((p) => <PostCard key={p.id} post={p} me={userId} admin={admin} onDelete={remove} views={counts.posts[String(p.id)] || 0} />)}
    </div>
  );
}

