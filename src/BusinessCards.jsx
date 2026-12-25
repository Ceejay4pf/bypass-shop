/* "Our business cards": pick Jaspare Auto or any shop, see its card, print one or a sheet of ten.
   The card itself is built in src/lib/businessCard.js, the same one printed on receipts. */
import React, { useMemo, useState } from "react";
import { Printer } from "lucide-react";
import { businessCardHtml, cardSheetHtml, cardInfoFromShop, cardInfoJaspareAuto } from "./lib/businessCard.js";

const SCALE = 0.9;   // 90 x 55 mm is about 340 x 208 px; a little smaller fits a phone
const BLUE = "#1D4ED8", RED = "#DC2626", INK = "#111827";

function openPrint(html) {
  const w = window.open("", "_blank");
  if (!w) { alert("Allow pop-ups for this site to print."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

export default function BusinessCards({ shops = [], main = null }) {
  const options = useMemo(
    () => [{ key: "group", label: "Jaspare Auto", info: cardInfoJaspareAuto(main) },
      ...shops.filter((s) => s.slug !== "jaspare-main").map((s) => ({ key: s.slug, label: s.name.replace(/ — Main Shop$/, ""), info: cardInfoFromShop(s) }))],
    [shops, main]
  );
  const [pick, setPick] = useState("group");
  const cur = options.find((o) => o.key === pick) || options[0];
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const print = (copies) => openPrint(cardSheetHtml(cur.info, { copies, origin }));

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-2">
        {options.map((o) => (
          <button key={o.key} onClick={() => setPick(o.key)}
            className="shrink-0 rounded-full px-3 py-1.5 text-xs font-bold"
            style={o.key === pick ? { background: BLUE, color: "#fff", border: `1px solid ${BLUE}` } : { background: "#fff", color: INK, border: "1px solid #D1D5DB" }}>
            {o.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex justify-center">
        <div style={{ width: 340 * SCALE, height: 208 * SCALE, boxShadow: "0 6px 20px rgba(0,0,0,.18)", borderRadius: 8 }}>
          <div style={{ transform: `scale(${SCALE})`, transformOrigin: "top left" }}
            dangerouslySetInnerHTML={{ __html: businessCardHtml(cur.info, { origin }) }} />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button onClick={() => print(1)} className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white" style={{ background: BLUE }}>
          <Printer size={15} /> Print this card
        </button>
        <button onClick={() => print(10)} className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white" style={{ background: RED }}>
          <Printer size={15} /> Print a sheet of 10
        </button>
      </div>
    </div>
  );
}
