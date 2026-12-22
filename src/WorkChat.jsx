/* WorkChat: the team side of the Staff Feed.

   Two layers. The first is the list of chats: the shared room every shop reads, then
   one chat per colleague, with who is in today along the top and an unread count on
   each chat that has something new. The second is the conversation you open from it.

   The shared room is the feed exactly as it has always worked. A chat with one person
   is a direct message, which needs supabase/staff_dm.sql to have been run once; until
   then the shared room works as before and sending a direct message says so. */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Headset, ChevronLeft, Search, Send, Trash2, Users, Phone, AlertTriangle, MessageCircle, Lock } from "lucide-react";
import { supabase } from "./lib/supabase.js";
import * as api from "./lib/api.js";
import { askConfirm } from "./lib/dialogs.jsx";
import { SHOP_INFO } from "./lib/shopInfo.js";
import { Avatar } from "./ProfileTab.jsx";
import { ALL, dmRoom, buildRooms, threadFor, dayLabel, preview, loadReads, saveRead, takePendingRoom } from "./lib/workchat.js";

const clock = (ts) => new Date(ts).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Nairobi" });
const listTime = (ts) => (dayLabel(ts) === "Today" ? clock(ts) : dayLabel(ts) === "Yesterday" ? "Yesterday" : new Date(ts).toLocaleDateString("en-KE", { day: "2-digit", month: "short", timeZone: "Africa/Nairobi" }));
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });

function RoomAvatar({ room, size = 44, here }) {
  if (room.id === ALL) {
    return (
      <span className="flex shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white" style={{ width: size, height: size }}>
        <Users size={size * 0.45} />
      </span>
    );
  }
  return <Avatar name={room.title} size={size} dot={here} />;
}

export default function WorkChat({ userId, user, admin }) {
  const [messages, setMessages] = useState(null); // null = loading
  const [people, setPeople] = useState([]);
  const [inToday, setInToday] = useState(() => new Set());
  const [reads, setReads] = useState(() => loadReads());
  const [room, setRoom] = useState(null); // null = the chat list
  const [q, setQ] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const endRef = useRef(null);

  const load = async () => {
    try { setMessages(await api.fetchMessages()); setErr(""); }
    catch (e) { setErr(e.message || "Couldn't load the feed. Did you run supabase/chat.sql?"); setMessages([]); }
  };

  useEffect(() => {
    load();
    const off = api.subscribeMessages ? api.subscribeMessages(load) : null;
    supabase.from("staff_profiles").select("user_id, full_name, job_title, phone").then(({ data }) => setPeople(data || []));
    supabase.from("attendance").select("user_id").eq("day", today()).then(({ data }) => setInToday(new Set((data || []).map((r) => r.user_id))));
    const pending = takePendingRoom(); // "Message" on a profile opens straight to that chat
    if (pending) setRoom(pending);
    return () => { if (off) off(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const directory = useMemo(
    () => people.map((p) => ({ userId: p.user_id, name: p.full_name || "Staff", title: p.job_title || "", phone: p.phone || "" })),
    [people],
  );
  const rooms = useMemo(
    () => buildRooms({ messages: messages || [], me: userId, people: directory, reads }),
    [messages, userId, directory, reads],
  );
  const current = room ? rooms.find((r) => r.id === room) || { id: room, title: "Chat", sub: "", last: null, unread: 0 } : null;
  const thread = useMemo(() => (room ? threadFor(messages || [], userId, room) : []), [messages, userId, room]);
  const latest = thread.length ? thread[thread.length - 1].ts : 0;
  const peer = room && room !== ALL ? directory.find((p) => dmRoom(p.userId) === room) : null;

  // Opening a chat, or a message arriving while it is open, counts as reading it.
  useEffect(() => { if (room && latest) setReads(saveRead(room, latest)); }, [room, latest]);
  useEffect(() => { if (endRef.current) endRef.current.scrollIntoView({ block: "end" }); }, [latest, room]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true); setErr("");
    try {
      await api.sendMessage({ userId, author: user, body, toUser: room === ALL ? null : room.slice(3) });
      setText("");
      load(); // realtime brings it in; this is the fallback if it is slow
    } catch (e) {
      const m = e.message || "";
      setErr(/to_user/.test(m) ? "Direct messages need supabase/staff_dm.sql to be run once. Ask an admin." : m || "Couldn't send. Try again.");
    } finally { setSending(false); }
  };

  const remove = async (id) => {
    const ok = await askConfirm({ title: "Delete this message?", message: "It is removed for everyone and can't be brought back.", confirmLabel: "Delete", danger: true });
    if (!ok) return;
    try { await api.deleteMessage(id); load(); } catch (e) { setErr(e.message || "Couldn't delete."); }
  };

  const onKey = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } };

  /* ---------------- layer 1: the chat list ---------------- */
  if (!room) {
    const needle = q.trim().toLowerCase();
    const shown = rooms.filter((r) => !needle || r.title.toLowerCase().includes(needle));
    const started = shown.filter((r) => r.id === ALL || r.last);
    const fresh = shown.filter((r) => r.id !== ALL && !r.last);
    const here = directory.filter((p) => p.userId !== userId && inToday.has(p.userId));
    const row = (r) => (
      <button key={r.id} onClick={() => { setRoom(r.id); setErr(""); }} className="flex w-full items-center gap-3 border-b border-[#EEF2F6] px-3 py-2.5 text-left active:bg-[#EEF2F6]">
        <RoomAvatar room={r} here={r.id !== ALL && inToday.has(r.id.slice(3))} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-extrabold text-[#1B2430]">{r.title}</span>
            {r.last && <span className={`shrink-0 text-[11px] ${r.unread ? "font-bold text-[#2563EB]" : "text-[#5A6472]"}`}>{listTime(r.last.ts)}</span>}
          </span>
          <span className="flex items-center justify-between gap-2">
            <span className={`truncate text-xs ${r.unread ? "font-semibold text-[#1B2430]" : "text-[#5A6472]"}`}>
              {r.last ? (r.id === ALL && r.last.userId !== userId ? `${r.last.author}: ${preview(r.last, userId)}` : preview(r.last, userId)) : r.sub || "No messages yet"}
            </span>
            {r.unread > 0 && (
              <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#2563EB] px-1.5 text-[11px] font-extrabold text-white">{r.unread > 99 ? "99+" : r.unread}</span>
            )}
          </span>
        </span>
      </button>
    );
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-2 flex shrink-0 items-center gap-2 rounded-xl border border-[#DEE3E9] bg-[#FFFFFF] px-3 py-2">
          <Search size={15} className="text-[#5A6472]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats and people" className="w-full bg-transparent text-sm outline-none" />
        </div>
        {err && <div className="mb-2 flex shrink-0 items-start gap-2 rounded-md border border-[#DC3B2E] bg-[#FBEAE8] p-3 text-sm text-[#DC3B2E]"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{err}</div>}
        <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-[#DEE3E9] bg-[#FFFFFF]">
          {here.length > 0 && (
            <div className="border-b border-[#EEF2F6] px-3 py-3">
              <div className="mb-2 text-xs font-extrabold text-[#1B2430]">In today</div>
              <div className="flex gap-3 overflow-x-auto">
                {here.map((p) => (
                  <button key={p.userId} onClick={() => setRoom(dmRoom(p.userId))} className="flex w-14 shrink-0 flex-col items-center gap-1">
                    <Avatar name={p.name} size={44} dot />
                    <span className="w-full truncate text-center text-[10px] text-[#5A6472]">{p.name.split(" ")[0]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages === null ? <p className="p-4 text-sm text-[#5A6472]">Loading chats…</p> : (
            <>
              {started.map(row)}
              {fresh.length > 0 && <div className="bg-[#EEF2F6] px-3 py-1.5 text-[11px] font-bold text-[#5A6472]">Start a chat</div>}
              {fresh.map(row)}
              {shown.length === 0 && <p className="p-4 text-sm text-[#5A6472]">No chat matches that.</p>}
              {directory.length <= 1 && !needle && (
                <p className="p-4 text-xs text-[#5A6472]">Colleagues appear here once they have saved their staff profile.</p>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  /* ---------------- layer 2: one conversation ---------------- */
  const isAll = room === ALL;
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#DEE3E9] bg-[#FFFFFF]">
      <div className="flex shrink-0 items-center gap-2 border-b border-[#DEE3E9] px-2 py-2">
        <button onClick={() => { setRoom(null); setErr(""); }} className="flex h-9 w-9 items-center justify-center rounded-full text-[#2563EB]" aria-label="Back to chats"><ChevronLeft size={22} /></button>
        <RoomAvatar room={current} size={38} here={!isAll && inToday.has(room.slice(3))} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-extrabold text-[#1B2430]">{current.title}</div>
          <div className="truncate text-[11px] text-[#5A6472]">
            {isAll ? "Staff at every shop" : `${peer?.title || current.sub || "Staff"}${inToday.has(room.slice(3)) ? " · in today" : ""}`}
          </div>
        </div>
        {peer?.phone && (
          <a href={`tel:${peer.phone.replace(/[^\d+]/g, "")}`} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EEF2F6] text-[#2563EB]" aria-label={`Call ${peer.name}`}><Phone size={16} /></a>
        )}
      </div>

      <div className="flex shrink-0 items-start gap-2 bg-[#EEF2F6] px-3 py-1.5 text-[11px] text-[#5A6472]">
        {isAll ? <Users size={13} className="mt-0.5 shrink-0 text-[#2563EB]" /> : <Lock size={13} className="mt-0.5 shrink-0 text-[#2563EB]" />}
        <span>{isAll ? "One shared room. Staff at every connected shop can read what you send." : `Only you and ${current.title} can read this chat.`}</span>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
        {thread.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center text-[#5A6472]">
            <MessageCircle size={30} className="mb-2 text-[#2563EB]" />
            <div className="font-semibold text-[#1B2430]">No messages yet</div>
            <div className="mt-1 text-xs">{isAll ? "Say hello, ask a price, or ask the other shop whether they have a part." : `Say hello to ${current.title}.`}</div>
          </div>
        ) : thread.map((m, i) => {
          const mine = m.userId === userId;
          const newDay = i === 0 || dayLabel(m.ts) !== dayLabel(thread[i - 1].ts);
          const sameAsAbove = !newDay && thread[i - 1].userId === m.userId;
          const mayBin = mine || (admin && isAll);
          return (
            <div key={m.id}>
              {newDay && (
                <div className="my-2 text-center">
                  <span className="rounded-full bg-[#EEF2F6] px-2.5 py-1 text-[10px] font-bold text-[#5A6472]">{dayLabel(m.ts)}</span>
                </div>
              )}
              <div className={`group flex items-end gap-2 ${mine ? "flex-row-reverse" : ""} ${sameAsAbove ? "mt-0.5" : "mt-2"}`}>
                {!mine && (isAll ? (sameAsAbove ? <span className="w-8 shrink-0" /> : (!m.userId && m.author === "Customer Assistant"
                  ? <span className="w-8 h-8 shrink-0 rounded-full bg-[#2563EB] text-white flex items-center justify-center"><Headset size={17} /></span>
                  : <Avatar name={m.author} size={32} />)) : null)}
                <div className={`flex max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}>
                  {isAll && !mine && !sameAsAbove && (
                    <div className="mb-0.5 px-1 text-[11px] text-[#5A6472]">
                      <span className="font-bold text-[#1B2430]">{m.author}</span>
                      {m.shopName && m.shopName !== SHOP_INFO.branch.name && <span className="font-semibold text-[#2563EB]"> · {m.shopName}</span>}
                    </div>
                  )}
                  <div className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${mine ? "rounded-br-md bg-[#2563EB] text-white" : "rounded-bl-md bg-[#EEF2F6] text-[#1B2430]"}`}>
                    {m.body}
                    <span className={`ml-2 inline-block translate-y-0.5 text-[10px] ${mine ? "text-white/70" : "text-[#5A6472]"}`}>{clock(m.ts)}</span>
                  </div>
                </div>
                {mayBin && (
                  <button onClick={() => remove(m.id)} className="mb-1 shrink-0 text-[#5A6472] opacity-0 transition-opacity hover:text-[#DC3B2E] focus:opacity-100 group-hover:opacity-100" aria-label="Delete message"><Trash2 size={13} /></button>
                )}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {err && <div className="mx-3 mb-2 flex shrink-0 items-start gap-2 rounded-md border border-[#DC3B2E] bg-[#FBEAE8] p-2.5 text-xs text-[#DC3B2E]"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{err}</div>}
      <div className="flex shrink-0 items-end gap-2 border-t border-[#DEE3E9] p-2">
        <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} rows={1}
          placeholder={isAll ? "Message all shops…" : `Message ${current.title}…`}
          className="max-h-32 flex-1 resize-none rounded-2xl border border-[#DEE3E9] bg-[#FFFFFF] px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB]" />
        <button onClick={send} disabled={sending || !text.trim()} aria-label="Send"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white disabled:opacity-50"><Send size={17} /></button>
      </div>
    </div>
  );
}
