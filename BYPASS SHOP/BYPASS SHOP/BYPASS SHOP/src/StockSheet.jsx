import { useState } from "react";
import * as api from "./lib/api.js";

const COLS = ["code", "name", "qty", "price", "min", "location", "qty_when_downloaded"];
const NUM = ["qty", "price", "min"];
const cell = (v) => `"${String(v ?? "").replace(/^(?=[=+@])/, "'").replace(/"/g, '""')}"`;

function parseCsv(text) {
  const sep = text.split("\n")[0].includes(";") ? ";" : ",";
  const rows = [[]]; let v = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c !== '"') v += c; else if (text[i + 1] === '"') { v += c; i++; } else q = false; }
    else if (c === '"') q = true;
    else if (c === sep) { rows.at(-1).push(v); v = ""; }
    else if (c === "\n") { rows.at(-1).push(v); v = ""; rows.push([]); }
    else if (c !== "\r") v += c;
  }
  rows.at(-1).push(v);
  return rows.filter((r) => r.some((x) => x.trim()));
}

export default function StockSheet({ items, byName }) {
  const [changes, setChanges] = useState([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const download = () => {
    const lines = [COLS.join(","), ...items.map((i) =>
      COLS.map((k) => cell(k === "qty_when_downloaded" ? i.qty : i[k])).join(","))];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv" }));
    a.download = `stock-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const upload = async (e) => {
    const file = e.target.files[0]; e.target.value = "";
    if (!file) return;
    const [head, ...rows] = parseCsv((await file.text()).replace(/^\ufeff/, ""));
    const at = (r, k) => (r[head.indexOf(k)] ?? "").trim().replace(/^'(?=[=+@])/, "");
    if (!COLS.every((k) => head.includes(k))) return setMsg("Use the file downloaded here, with its headings unchanged.");
    const found = [], skipped = [];
    for (const r of rows) {
      const item = items.find((i) => i.code === at(r, "code"));
      if (!item) { skipped.push(`${at(r, "code")} (unknown code)`); continue; }
      for (const k of COLS.slice(1, 6)) {
        let to = at(r, k);
        if (to === "") continue; // blank cells never erase anything
        if (NUM.includes(k)) {
          to = Number(to.replace(/,/g, ""));
          if (!(to >= 0) || (k !== "price" && !Number.isInteger(to))) { skipped.push(`${item.code} ${k} (bad number)`); continue; }
          if (item[k] != null && to === Number(item[k])) continue;
        } else if (to === String(item[k] ?? "").trim()) continue;
        if (k === "qty" && Number(at(r, "qty_when_downloaded")) !== item.qty) {
          skipped.push(`${item.code} qty (stock moved since download)`); continue;
        }
        found.push({ item, k, to });
      }
    }
    setChanges(found);
    setMsg(`${found.length} change(s) found.${skipped.length ? " Skipped: " + skipped.join(", ") : ""}`);
  };

  const apply = async () => {
    setBusy(true);
    const failed = [];
    const edits = {};
    for (const c of changes) {
      try {
        if (c.k === "qty") await api.adjustQty(c.item.code, c.to, "Stock sheet upload", byName);
        else (edits[c.item.code] ||= { ...c.item })[c.k] = c.to;
      } catch (err) { failed.push(`${c.item.code}: ${err.message}`); }
    }
    for (const [code, patch] of Object.entries(edits)) {
      try { await api.updateItem(code, patch, byName, { reason: "Stock sheet upload" }); }
      catch (err) { failed.push(`${code}: ${err.message}`); }
    }
    setChanges([]); setBusy(false);
    setMsg(failed.length ? "Some failed: " + failed.join("; ") : "Changes applied.");
  };

  const btn = "px-3 py-2 rounded-lg border text-sm font-semibold";
  return (
    <div className="mb-4 p-3 rounded-xl border space-y-2 text-sm">
      <div className="font-bold">Edit stock in Excel</div>
      <button className={btn} onClick={download}>Download stock sheet</button>{" "}
      <label className={btn}>Upload edited sheet<input type="file" accept=".csv" hidden onChange={upload} /></label>
      {msg && <p>{msg}</p>}
      {changes.length > 0 && (
        <>
          <ul className="max-h-60 overflow-auto">
            {changes.map((c) => <li key={c.item.code + c.k}>{c.item.code} {c.k}: {String(c.item[c.k] ?? "—")} → <b>{c.to}</b></li>)}
          </ul>
          <p>Do you want these changes applied?</p>
          <button className={btn} disabled={busy} onClick={apply}>{busy ? "Applying…" : "Yes, apply"}</button>{" "}
          <button className={btn} disabled={busy} onClick={() => { setChanges([]); setMsg("Nothing changed."); }}>No, cancel</button>
        </>
      )}
    </div>
  );
}
