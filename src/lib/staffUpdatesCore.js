/* STAFF UPDATES — the parts with no browser or database in them, so they can be tested. */

export const hueFor = (name) => {
  let h = 0;
  for (const c of String(name || "")) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
};

export const initials = (name) => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
};

export const cleanText = (s, max = 2000) => String(s || "").replace(/\r\n/g, "\n").trim().slice(0, max);

/* "Now", "5 min ago", "Today 14:05", "Yesterday 14:05", "12 Dec". */
export function whenLabel(ts, now = new Date()) {
  const d = new Date(ts);
  if (isNaN(d)) return "";
  const mins = Math.floor((now - d) / 60000);
  if (mins < 1) return "Now";
  if (mins < 60) return `${mins} min ago`;
  const clock = d.toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return `Today ${clock}`;
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `Yesterday ${clock}`;
  return d.toLocaleDateString("en-KE", { day: "2-digit", month: "short" });
}

/* Only real pictures, and not huge ones, ever reach the upload. */
export function checkImage(file) {
  if (!file) return "";
  if (!/^image\/(jpeg|png|webp|gif|heic|heif)$/i.test(file.type || "")) return "That file is not a picture.";
  if (file.size > 15 * 1024 * 1024) return "That picture is too large (15 MB maximum).";
  return "";
}
