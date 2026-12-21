/* Week = Monday to Saturday. Salary is paid per day present (weekly / 6).
   Daily transport is paid Monday to Friday. A weekly transport amount is paid in full
   if the person came at least once. */
export function weekPay(w, days) {
  const came = days.filter(Boolean).length;
  const salary = Math.round((Number(w.weekly) * came) / 6);
  const t = Number(w.transport) || 0;
  const transport = w.transport_weekly ? (came ? t : 0) : t * days.slice(0, 5).filter(Boolean).length;
  return { came, salary, transport, total: salary + transport };
}

export function mondayOf(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
export function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const todayNairobi = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });

/* What a period would cost if nobody missed a day, at today's pay. Work and fuel days
   are Monday to Saturday; staff transport is Monday to Friday. Public holidays count. */
export function estimate(staff, from, to, fuel, by = "month") {
  const sum = (key) => staff.reduce((s, w) => s + Number(w[key] || 0), 0);
  const weekly = sum("weekly");
  const transport = sum("transport");
  const rows = new Map();
  for (let d = from; d && d <= to; d = addDays(d, 1)) {
    const dow = new Date(`${d}T12:00:00Z`).getUTCDay();
    if (dow === 0) continue;
    const key = by === "week" ? mondayOf(d) : by === "year" ? d.slice(0, 4) : d.slice(0, 7);
    const r = rows.get(key) || { period: key, salary: 0, transport: 0, car: 0, pickup: 0, boda: 0 };
    r.salary += weekly / 6;
    if (dow <= 5) r.transport += transport;
    r.car += Number(fuel.car) || 0;
    r.pickup += Number(fuel.pickup) || 0;
    r.boda += Number(fuel.boda) || 0;
    rows.set(key, r);
  }
  return [...rows.values()].map((r) => {
    const salary = Math.round(r.salary);
    return { ...r, salary, total: salary + r.transport + r.car + r.pickup + r.boda };
  });
}
