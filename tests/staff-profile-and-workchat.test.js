import test from "node:test";
import assert from "node:assert/strict";
import { monthGrid, workingDays, attendanceRate, rateLabel, weekBars, dayWindow, initialsOf, hueOf, isSunday } from "../src/lib/staffProfile.js";
import { buildRooms, roomOf, threadFor, totalUnread, dmRoom, ALL, dayLabel, preview } from "../src/lib/workchat.js";

test("December 2026 starts on a Tuesday and Sundays are marked", () => {
  const weeks = monthGrid(2026, 11, new Set(["2026-12-03"]), "2026-12-20");
  assert.equal(weeks[0].filter(Boolean)[0].key, "2026-12-01");
  assert.equal(weeks[0][0], null); // Monday blank
  assert.equal(weeks[0][1].key, "2026-12-01"); // Tuesday
  const flat = weeks.flat().filter(Boolean);
  assert.equal(flat.length, 31);
  assert.equal(flat.find((c) => c.key === "2026-12-03").present, true);
  assert.equal(flat.find((c) => c.key === "2026-12-20").today, true);
  assert.equal(flat.find((c) => c.key === "2026-12-20").sunday, true);
  assert.equal(flat.find((c) => c.key === "2026-12-21").future, true);
  assert.ok(weeks.every((w) => w.length === 7));
});

test("attendance counts open days only", () => {
  assert.equal(isSunday("2026-12-20"), true);
  assert.equal(workingDays("2026-12-14", "2026-12-20"), 6);
  assert.equal(attendanceRate(["2026-12-14", "2026-12-15", "2026-12-16"], "2026-12-14", "2026-12-20"), 50);
  assert.equal(attendanceRate(["2026-12-20"], "2026-12-14", "2026-12-20"), 0); // a Sunday sign-in is not counted
  assert.equal(attendanceRate([], "2026-12-20", "2026-12-20"), 0); // no open days at all
  assert.equal(rateLabel(95), "Excellent");
  assert.equal(rateLabel(72), "Good");
  assert.equal(rateLabel(50), "Fair");
  assert.equal(rateLabel(10), "Low");
});

test("the week bars cover seven days, skip returned sales, and use Nairobi days", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  const bars = weekBars([
    { ts: "2026-12-18T06:00:00Z", total: 500 },
    { ts: "2026-12-18T07:00:00Z", total: 250, returned_at: "2026-12-18T08:00:00Z" },
    { ts: "2026-12-17T21:30:00Z", total: 100 }, // 00:30 on the 18th in Nairobi
  ], now);
  assert.equal(bars.length, 7);
  assert.equal(bars[6].key, "2026-12-18");
  assert.equal(bars[6].count, 2);
  assert.equal(bars[6].revenue, 600);
});

test("a day's window runs from first to last action", () => {
  const w = dayWindow([{ ts: "2026-12-18T06:00:00Z" }, { ts: "2026-12-18T11:00:00Z" }, { ts: "2026-12-17T06:00:00Z" }], "2026-12-18");
  assert.equal(w.count, 2);
  assert.equal(w.first, "2026-12-18T06:00:00.000Z");
  assert.equal(dayWindow([], "2026-12-18"), null);
});

test("initials and colours are stable", () => {
  assert.equal(initialsOf("josphat mbugua kagiri"), "JM");
  assert.equal(initialsOf(""), "?");
  assert.equal(hueOf("Keziah"), hueOf("Keziah"));
});

const msg = (id, userId, author, ts, body, toUser = null) => ({ id, userId, author, ts, body, toUser });

test("messages without a recipient stay in the shared room; direct ones go to the other person's room", () => {
  const me = "u1";
  assert.equal(roomOf(msg(1, "u2", "Ann", 1, "hi"), me), ALL);
  assert.equal(roomOf(msg(2, "u2", "Ann", 2, "psst", "u1"), me), dmRoom("u2"));
  assert.equal(roomOf(msg(3, "u1", "Me", 3, "reply", "u2"), me), dmRoom("u2"));
  const all = [msg(1, "u2", "Ann", 1, "hi"), msg(2, "u2", "Ann", 2, "psst", "u1"), msg(3, "u1", "Me", 3, "reply", "u2")];
  assert.equal(threadFor(all, me, dmRoom("u2")).length, 2);
  assert.equal(threadFor(all, me, ALL).length, 1);
});

test("rooms: shared room first, then newest chat; unread counts only others' messages after the read mark", () => {
  const me = "u1";
  const people = [{ userId: "u2", name: "Ann", title: "Sales" }, { userId: "u3", name: "Bo", title: "" }, { userId: "u1", name: "Me" }];
  const messages = [
    msg(1, "u2", "Ann", 100, "hello all"),
    msg(2, "u3", "Bo", 200, "ping", "u1"),
    msg(3, "u2", "Ann", 300, "psst", "u1"),
    msg(4, "u1", "Me", 400, "sure", "u2"),
  ];
  const rooms = buildRooms({ messages, me, people, reads: { [dmRoom("u2")]: 300 } });
  assert.deepEqual(rooms.map((r) => r.id), [ALL, dmRoom("u2"), dmRoom("u3")]);
  assert.equal(rooms[0].unread, 1);
  assert.equal(rooms[1].unread, 0); // read up to 300, and 400 is mine
  assert.equal(rooms[2].unread, 1);
  assert.equal(totalUnread(rooms), 2);
  assert.equal(preview(rooms[1].last, me), "You: sure");
  assert.equal(preview(null, me), "No messages yet");
});

test("somebody not in the directory still gets a room named from the message", () => {
  const rooms = buildRooms({ messages: [msg(1, "u9", "Stranger", 5, "hi", "u1")], me: "u1", people: [] });
  assert.equal(rooms[1].title, "Stranger");
});

test("day labels", () => {
  const now = new Date("2026-12-20T09:00:00Z");
  assert.equal(dayLabel("2026-12-20T05:00:00Z", now), "Today");
  assert.equal(dayLabel("2026-12-19T05:00:00Z", now), "Yesterday");
});
