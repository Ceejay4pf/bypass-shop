/* Pure helpers for the WorkChat staff feed: which room a message belongs to, the
   room list with its unread counts, and the day dividers. No React, no database.

   Two kinds of room. "all" is the shared room every shop reads (the feed as it has
   always been). "dm:<userId>" is a private chat between two people: a message with a
   to_user is a direct message, a message without one is for everybody. Old messages
   have no to_user, so they all stay in the shared room. */

export const ALL = "all";

export const dmRoom = (otherId) => `dm:${otherId}`;

/* The room a message sits in, from the point of view of `me`. */
export function roomOf(m, me) {
  if (!m.toUser) return ALL;
  return dmRoom(m.userId === me ? m.toUser : m.userId);
}

export function threadFor(messages = [], me, room) {
  return messages.filter((m) => roomOf(m, me) === room);
}

/* Rooms newest first, the shared room always on top. `people` is
   [{ userId, name, title }]. Somebody who has been messaged but is not in `people`
   still gets a room, named from the message, so a chat can never go missing. */
export function buildRooms({ messages = [], me, people = [], reads = {} }) {
  const named = new Map(people.filter((p) => p.userId && p.userId !== me).map((p) => [p.userId, { name: p.name, title: p.title || "" }]));
  const rooms = new Map();
  const touch = (id, title, sub) => {
    if (!rooms.has(id)) rooms.set(id, { id, title, sub, last: null, unread: 0 });
    return rooms.get(id);
  };
  touch(ALL, "All shops", "Everyone on staff");
  for (const [uid, p] of named) touch(dmRoom(uid), p.name, p.title);
  for (const m of messages) {
    const id = roomOf(m, me);
    const room = id === ALL ? rooms.get(ALL)
      : touch(id, (m.userId === me ? null : m.author) || "Staff", "");
    if (!room.last || m.ts > room.last.ts) room.last = m;
    if (m.userId !== me && m.ts > (reads[id] || 0)) room.unread += 1;
  }
  const list = [...rooms.values()];
  list.sort((a, b) => (a.id === ALL ? -1 : b.id === ALL ? 1 : (b.last?.ts || 0) - (a.last?.ts || 0)));
  return list;
}

export const totalUnread = (rooms) => rooms.reduce((n, r) => n + r.unread, 0);

/* Same-day runs for the dividers. `label` is "Today", "Yesterday" or the date. */
export function dayLabel(ts, now = new Date()) {
  const key = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
  if (key(ts) === key(now)) return "Today";
  if (key(ts) === key(now.getTime() - 864e5)) return "Yesterday";
  return new Date(ts).toLocaleDateString("en-KE", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Nairobi" });
}

/* A one-line preview for the room list. */
export function preview(m, me) {
  if (!m) return "No messages yet";
  const body = String(m.body || "").replace(/\s+/g, " ").trim();
  return m.userId === me ? `You: ${body}` : body;
}

/* What each person has read is kept on the phone: it is that person's own place in
   the conversation, not a shop record. Wrapped so a blocked localStorage cannot
   stop the feed opening. */
const KEY = "bypass.workchat.reads.v1";
export function loadReads() {
  try { return JSON.parse(window.localStorage.getItem(KEY) || "{}") || {}; } catch { return {}; }
}
export function saveRead(room, ts) {
  try {
    const all = loadReads();
    all[room] = Math.max(all[room] || 0, ts);
    window.localStorage.setItem(KEY, JSON.stringify(all));
    return all;
  } catch { return { [room]: ts }; }
}

/* "Message Ann" on her profile opens the feed already on her chat. The profile and
   the feed are two screens that are never open together, so the hand-over is one
   value held here and taken once by the feed when it opens. */
let pendingRoom = null;
export const setPendingRoom = (room) => { pendingRoom = room; };
export function takePendingRoom() { const r = pendingRoom; pendingRoom = null; return r; }
