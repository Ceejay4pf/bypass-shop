import React, { useState } from "react";
import { candles, monthRun } from "./lib/candles.js";

const kes = (n) => `KES ${Math.round(n).toLocaleString()}`;
const W = 340, H = 180;

export default function SalesCandles({ sales }) {
  const [grain, setGrain] = useState("week");
  const [pick, setPick] = useState(null);
  const data = candles(sales, grain).slice(-30);
  if (!data.length) return null;
  const top = Math.max(...data.map((c) => c.high), 1);
  const y = (v) => H - 4 - (v / top) * (H - 8);
  const step = W / Math.max(data.length, 12);
  const sel = data.find((c) => c.key === pick) || data[data.length - 1];

  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const a = monthRun(sales, now.getFullYear(), now.getMonth(), now.getDate());
  const b = monthRun(sales, prev.getFullYear(), prev.getMonth());
  const max = Math.max(...a, ...b, 1);
  const line = (run) => run.map((v, i) => `${(i / 30) * W},${H - 4 - (v / max) * (H - 8)}`).join(" ");
  const same = b[Math.min(now.getDate(), b.length) - 1];

  return (
    <div className="rounded-lg p-4 mb-4 text-white" style={{ background: "#0B1220" }}>
      <div className="flex gap-2 mb-2">
        {["day", "week", "month"].map((g) => (
          <button key={g} onClick={() => { setGrain(g); setPick(null); }} className="rounded-full px-3 py-1 text-xs font-bold capitalize"
            style={{ background: grain === g ? "#2563EB" : "#1F2A3D" }}>{g}s</button>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Sales candles by ${grain}`}>
        {[0.25, 0.5, 0.75, 1].map((f) => <line key={f} x1="0" x2={W} y1={y(top * f)} y2={y(top * f)} stroke="#1F2A3D" />)}
        {data.map((c, i) => {
          const col = c.close >= c.open ? "#22C55E" : "#EF4444";
          const x = i * step + step / 2;
          return (
            <g key={c.key} onClick={() => setPick(c.key)}>
              <rect x={i * step} y="0" width={step} height={H} fill="transparent" />
              <line x1={x} x2={x} y1={y(c.high)} y2={y(c.low)} stroke={col} />
              <rect x={x - step * 0.32} width={step * 0.64} y={y(Math.max(c.open, c.close))}
                height={Math.max(2, Math.abs(y(c.open) - y(c.close)))} fill={col} />
            </g>
          );
        })}
      </svg>
      <p className="text-xs mt-2">{grain === "week" ? "Week of " : ""}{sel.key}: <b>{kes(sel.total)}</b></p>
      <p className="text-[11px] text-white/60">Open {kes(sel.open)} · High {kes(sel.high)} · Low {kes(sel.low)} · Close {kes(sel.close)}</p>
      <p className="text-[11px] text-white/60 mb-3">{grain === "day" ? "Green: more than the selling day before. Red: less." : "Green: the last selling day beat the first. Red: it did not."} Tap a candle.</p>
      <p className="text-xs font-bold">This month (blue) against last month (grey)</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="This month against last month">
        <polyline points={line(b)} fill="none" stroke="#64748B" strokeWidth="2" />
        <polyline points={line(a)} fill="none" stroke="#3B82F6" strokeWidth="3" />
      </svg>
      <p className="text-xs">By day {now.getDate()}: <b>{kes(a[a.length - 1])}</b> now, {kes(same)} last month.</p>
    </div>
  );
}
