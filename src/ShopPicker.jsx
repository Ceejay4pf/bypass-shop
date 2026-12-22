import React, { useState } from "react";
import { LogIn, ShieldCheck, Search, Store } from "lucide-react";
import { topLevelShops } from "./lib/shopRoute.js";
import Advert from "./Advert.jsx";

/* First the advert (once per visit), then every shop as a tidy card.
   Typing narrows the list; the shop this phone used last is marked. */
const MAIN = "jaspare-main";
const KEY = "bp-my-shop";
const SEEN = "bp-advert-seen";
const plain = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, "");

export default function ShopPicker({ shops = [], onStaff, onBrowse, onOwner = null }) {
  const [q, setQ] = useState("");
  const [intro, setIntro] = useState(() => { try { return !sessionStorage.getItem(SEEN); } catch { return true; } });
  const [mine] = useState(() => { try { return localStorage.getItem(KEY); } catch { return null; } });
  const list = topLevelShops(shops).filter((s) => s.ready !== false)
    .sort((a, b) => (b.slug === MAIN) - (a.slug === MAIN) || String(a.name).localeCompare(String(b.name)));
  const term = plain(q);
  const shown = term ? list.filter((s) => plain(s.name).includes(term)) : list;
  const open = (s, go) => { try { localStorage.setItem(KEY, s.slug); } catch { /* private mode */ } go(s); };
  const start = () => { try { sessionStorage.setItem(SEEN, "1"); } catch { /* private mode */ } setIntro(false); };

  if (intro) return <Advert label="Find your shop" onContinue={start} />;

  return (
    <div className="min-h-screen bg-[#070B12] px-4 pb-10 pt-12">
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-white text-2xl font-extrabold">Choose your shop</h1>
        <p className="mt-1 mb-4 text-sm text-[#9FB3CC]">{list.length} shops. Tap yours to sign in.</p>
        <div className="relative mb-4">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6F8299]" />
          <input aria-label="Shop name" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search shops"
            className="w-full rounded-xl bg-[#101A2E] py-3 pl-9 pr-3 text-base text-white ring-1 ring-white/15" />
        </div>
        <div className="grid gap-3">
          {shown.map((s) => (
            <div key={s.slug} className="rounded-2xl bg-[#101A2E] p-4 ring-1 ring-white/15">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2563EB]/25 text-[#67E8F9]"><Store size={20} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-white">{s.name}</div>
                  <div className="text-xs text-[#9FB3CC]">{s.slug === MAIN ? "Main shop" : "Branch"}{s.slug === mine ? " · used last" : ""}</div>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button onClick={() => open(s, onStaff)} className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#06B6D4] py-2.5 text-sm font-bold text-white">
                  <LogIn size={15} /> Staff sign in
                </button>
                <button onClick={() => open(s, onBrowse)} className="rounded-xl bg-white/10 py-2.5 text-sm font-semibold text-[#DCEBFA] ring-1 ring-white/15">Parts list</button>
              </div>
            </div>
          ))}
        </div>
        {!shown.length && <p className="py-6 text-center text-sm text-[#C7D6E8]">No shop by that name.</p>}
        {onOwner && (
          <div className="text-center"><button onClick={onOwner} className="mt-6 inline-flex items-center gap-1 text-xs text-[#6F8299]">
            <ShieldCheck size={13} /> Owner&apos;s console
          </button></div>
        )}
      </div>
    </div>
  );
}
