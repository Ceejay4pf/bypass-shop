/* Pure helpers for the Workers page (no browser, no database), so they can be tested. */
export const SHOP_ORDER = ["Jaspare Main", "Motomate", "Jeyden", "Sure Fit", "Quick Jet"];

export function initials(name) {
  const w = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!w.length) return "?";
  return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase();
}

export function splitSkills(text) {
  return String(text || "").split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
}

/* [{ shop, workers: [...] }] in the shop order above, then any other shop, workers by name. */
export function groupByShop(list) {
  const map = new Map();
  for (const w of Array.isArray(list) ? list : []) {
    if (!map.has(w.shop)) map.set(w.shop, []);
    map.get(w.shop).push(w);
  }
  const rank = (s) => { const i = SHOP_ORDER.indexOf(s); return i < 0 ? 99 : i; };
  return [...map.entries()]
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]))
    .map(([shop, workers]) => ({ shop, workers: workers.slice().sort((a, b) => String(a.name).localeCompare(String(b.name))) }));
}

/* The salary is only sent to the pay admin, so its presence is the test. */
export const canSeePay = (list) => (Array.isArray(list) ? list : []).some((w) => w.weekly != null);
