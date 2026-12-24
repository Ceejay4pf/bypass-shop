/* "My updates" on the profile: how many updates you have posted and how many views they got.
   Only the author is sent the numbers (supabase/profile_photo_views.sql). */
import React, { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import * as su from "./lib/staffUpdates.js";
import { myViews, viewsLabel } from "./lib/profileExtras.js";

export default function MyUpdates({ userId }) {
  const [posts, setPosts] = useState(null);
  const [views, setViews] = useState({ total: 0, posts: {} });
  useEffect(() => {
    let alive = true;
    su.fetchPosts({ userId, limit: 20 }).then((p) => alive && setPosts(p)).catch(() => alive && setPosts([]));
    myViews().then((v) => alive && setViews(v));
    return () => { alive = false; };
  }, [userId]);
  if (posts === null) return null;
  return (
    <div className="rounded-2xl border border-[#DEE3E9] bg-white p-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold text-[#1B2430]">My updates</h3>
        <span className="flex items-center gap-1 text-xs font-bold text-[#2563EB]"><Eye size={14} />{viewsLabel(views.total)} in all</span>
      </div>
      {posts.length === 0 ? (
        <p className="mt-2 text-xs text-[#5A6472]">Nothing posted yet. Share a status from Staff Feed → Updates.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {posts.slice(0, 5).map((p) => (
            <li key={p.id} className="flex items-start gap-2 rounded-lg bg-[#F3F5F8] p-2">
              {p.imageUrl && <img src={p.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-md object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xs text-[#1B2430]">{p.body || "Photo"}</p>
                <p className="mt-0.5 text-[10px] text-[#5A6472]">{su.whenLabel(p.created_at)} · {viewsLabel(views.posts[String(p.id)] || 0)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
