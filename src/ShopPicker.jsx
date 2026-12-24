import React, { useState } from "react";
import { LogIn, ShieldCheck, Search, Phone, MessageCircle, ArrowLeft } from "lucide-react";
import { topLevelShops } from "./lib/shopRoute.js";
import Advert from "./Advert.jsx";

/* The landing page. Type 3 letters of a shop's name, or open the complete list.
   The shop this phone used last is offered first. */
const MAIN = "jaspare-main";
const KEY = "bp-my-shop";
/* Public page: owners and management only. Staff numbers live inside the signed-in app. */
const MANAGEMENT = ["0729 695 400", "0724 450 852", "0718 223 756"];
const SEEN = "bp-advert-seen";
const plain = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, "");

export default function ShopPicker({ shops = [], onStaff, onBrowse, onOwner = null }) {
  const [q, setQ] = useState("");
  const [intro, setIntro] = useState(() => { try { return !sessionStorage.getItem(SEEN); } catch { return true; } });
  const [want, setWant] = useState(null); // null | "staff" | "parts" | "call"
  const [mine] = useState(() => { try { return localStorage.getItem(KEY); } catch { return null; } });
  const list = topLevelShops(shops).filter((s) => s.ready !== false)
    .sort((a, b) => (b.slug === MAIN) - (a.slug === MAIN));
  const term = plain(q);
  const shown = term ? list.filter((s) => plain(s.name).includes(term))
    : [...list].sort((a, b) => (b.slug === mine) - (a.slug === mine));
  const open = (s) => {
    try { localStorage.setItem(KEY, s.slug); } catch { /* private mode */ }
    (want === "staff" ? onStaff : onBrowse)(s);
  };
  const choice = "w-full text-left rounded-xl bg-[#101A2E] ring-1 ring-white/15 p-4 mb-2 flex items-center gap-3 text-white";

  const start = () => { try { sessionStorage.setItem(SEEN, "1"); } catch { /* private mode */ } setIntro(false); };
  if (intro) return <Advert label="Continue" onContinue={start} />;

  return (
    <div className="min-h-screen bg-[#070B12] flex items-start justify-center p-5 pt-12">
      <main className="w-full max-w-sm bp-pop">
        <h1 className="text-white text-3xl font-extrabold">Jaspare Auto</h1>
        <p className="text-[#C7D6E8] text-sm mt-2 leading-relaxed">
          Welcome. We are dealers in motor vehicle spare parts, serving customers from our main shop and branches.
        </p>

        {!want && (
          <section className="mt-6">
            <h2 className="text-white font-bold mb-3">How may I help you?</h2>
            {[["staff", LogIn, "Sign in to the app", "For staff and management"],
              ["parts", Search, "Find a spare part", "Browse a shop and send an order"],
              ["call", Phone, "Speak to us", "Call or WhatsApp management"]].map(([k, Icon, title, sub]) => (
              <button key={k} onClick={() => setWant(k)} className={choice}>
                <Icon size={20} className="text-[#67E8F9] shrink-0" />
                <span><span className="block font-bold text-sm">{title}</span><span className="block text-xs text-[#9FB3CC]">{sub}</span></span>
              </button>
            ))}
          </section>
        )}

        {want && (
          <button onClick={() => { setWant(null); setQ(""); }} className="mt-5 mb-3 text-[#67E8F9] text-sm flex items-center gap-1">
            <ArrowLeft size={15} /> Back
          </button>
        )}

        {(want === "staff" || want === "parts") && (
          <section>
            <h2 className="text-white font-bold mb-3">Which shop would you like?</h2>
            <input aria-label="Shop name" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search shops"
              className="w-full rounded-xl bg-[#101A2E] ring-1 ring-white/15 text-white px-3 py-3 text-base mb-3" />
            {shown.map((s) => (
              <button key={s.slug} onClick={() => open(s)} className={choice}>
                <span><span className="block font-bold text-sm">{s.name}</span>
                  <span className="block text-xs text-[#9FB3CC]">{s.slug === MAIN ? "Main shop" : "Branch"}{s.slug === mine ? " (last used)" : ""}</span></span>
              </button>
            ))}
            {!shown.length && <p className="text-[#C7D6E8] text-sm">No shop by that name.</p>}
          </section>
        )}

        {want === "call" && (
          <section>
            <h2 className="text-white font-bold mb-3">Owners and management</h2>
            {MANAGEMENT.map((n) => {
              const d = n.replace(/\s/g, "");
              return (
                <div key={d} className={choice}>
                  <span className="flex-1 font-bold">{n}</span>
                  <a href={`tel:${d}`} aria-label={`Call ${n}`} className="p-2 text-[#67E8F9]"><Phone size={18} /></a>
                  <a href={`https://wa.me/254${d.slice(1)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${n}`} className="p-2 text-[#86EFAC]"><MessageCircle size={18} /></a>
                </div>
              );
            })}
          </section>
        )}

        {onOwner && !want && (
          <button onClick={onOwner} className="mt-4 text-[#6F8299] text-xs inline-flex items-center gap-1">
            <ShieldCheck size={13} /> Owner&apos;s console
          </button>
        )}
      </main>
    </div>
  );
}
