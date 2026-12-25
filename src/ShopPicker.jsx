import React, { useState } from "react";
import { LogIn, ShieldCheck, Search, Phone, MessageCircle, ArrowLeft, MapPin, Truck, Mail, ChevronDown } from "lucide-react";
import { topLevelShops } from "./lib/shopRoute.js";
import { SlidePictures, useSlideshow } from "./PartsShow.jsx";
import { SHOP_PHOTOS } from "./lib/slides.js";
import { cardInfoFromShop, cardInfoJaspareAuto, prettyPhone } from "./lib/businessCard.js";
import BusinessCards from "./BusinessCards.jsx";

/* THE FIRST PAGE. White, and it scrolls: a welcome, the shops with their pictures and where
   they are, the main branch, contacts, delivery, and business cards to print. Tapping a
   shop (or one of the three buttons at the top) carries on into the app as before.
   The shop this phone used last is offered first. Colours are written inline on purpose:
   this page stays white even when the app is in dark mode. */
const MAIN = "jaspare-main";
const KEY = "bp-my-shop";
/* Public page: owners and management only. Staff numbers live inside the signed-in app. */
const MANAGEMENT = ["0729 695 400", "0724 450 852", "0718 223 756"];
const plain = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, "");
const BLUE = "#1D4ED8", RED = "#DC2626", INK = "#111827", MUTED = "#4B5563", LINE = "#E5E7EB", SOFT = "#F3F6FB";
const YARD = [["team", "Our team is ready to serve you"], ["street", "Visit our shop"], ["bumpers", "Front bumpers"],
  ["headlights", "Headlights in stock"], ["headlamp", "Headlamps"], ["taillight", "Tail lights"], ["grilles", "Grilles"],
  ["front-bumper", "Bumpers with grilles"], ["doors", "Doors"], ["van-cab", "Van cabs and body parts"]]
  .map(([n, part]) => ({ image: `/shops/yard-${n}.jpg`, part }));
const HERO = [...YARD, ...Object.values(SHOP_PHOTOS).flat()];
const mapLink = (name, at) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name}, ${at}, Nairobi`)}`;
const askLink = (part) => `https://wa.me/254729695400?text=${encodeURIComponent(`Hello Jaspare Auto, I am asking about ${part.toLowerCase()}. My car is: `)}`;
const goTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

const H2 = ({ id, children }) => (
  <h2 id={id} className="text-xl font-extrabold scroll-mt-16" style={{ color: INK }}>
    {children}<span className="block mt-1 h-[3px] w-10 rounded" style={{ background: RED }} />
  </h2>
);

export default function ShopPicker({ shops = [], onStaff, onBrowse, onOwner = null }) {
  const [q, setQ] = useState("");
  const [want, setWant] = useState(null); // null | "staff" | "parts" | "call"
  const [mine] = useState(() => { try { return localStorage.getItem(KEY); } catch { return null; } });
  const show = useSlideshow(HERO.length);
  const all = topLevelShops(shops).sort((a, b) => (b.slug === MAIN) - (a.slug === MAIN));
  const list = all.filter((s) => s.ready !== false);
  const mainShop = all.find((s) => s.slug === MAIN) || null;
  const term = plain(q);
  const shown = term ? list.filter((s) => plain(s.name).includes(term))
    : [...list].sort((a, b) => (b.slug === mine) - (a.slug === mine));
  const remember = (s) => { try { localStorage.setItem(KEY, s.slug); } catch { /* private mode */ } };
  const choose = (s) => { remember(s); (want === "staff" ? onStaff : onBrowse)(s); };
  const btn = { background: "#fff", border: `1px solid ${LINE}`, color: INK, boxShadow: "0 1px 3px rgba(0,0,0,.06)" };
  const on = HERO[show.at] || HERO[0];

  return (
    <div className="min-h-screen" style={{ background: "#fff", color: INK, colorScheme: "light" }}>
      {/* top bar */}
      <header className="sticky top-0 z-20 flex items-center gap-2 px-4 py-2.5" style={{ background: "#fff", borderBottom: `1px solid ${LINE}` }}>
        <span className="text-lg font-extrabold" style={{ color: BLUE }}>Jaspare <span style={{ color: RED }}>Auto</span></span>
        <nav className="ml-auto flex gap-3 overflow-x-auto text-xs font-bold" style={{ color: MUTED }}>
          {[["shops", "Shops"], ["main", "Main branch"], ["contact", "Contact"], ["delivery", "Delivery"], ["cards", "Cards"]].map(([id, t]) => (
            <button key={id} onClick={() => goTo(id)} className="shrink-0">{t}</button>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-md px-4 pb-14">
        {/* welcome + pictures */}
        <section className="pt-5">
          <h1 className="text-4xl font-extrabold leading-tight" style={{ color: BLUE }}>Jaspare <span style={{ color: RED }}>Auto</span></h1>
          <p className="mt-2 text-lg font-bold" style={{ color: INK }}>Welcome.</p>
          <p className="text-base" style={{ color: MUTED }}>We are dealers in motor vehicle parts.</p>

          <div className="relative mt-4 w-full overflow-hidden rounded-2xl" style={{ aspectRatio: "4 / 3", background: SOFT, boxShadow: "0 8px 24px rgba(17,24,39,.15)" }}>
            <SlidePictures slides={HERO} at={show.at} reached={show.reached} decorative />
            <div className="absolute inset-x-0 bottom-0 px-3 pb-2 pt-8 text-xs font-bold text-white" style={{ background: "linear-gradient(to top, rgba(0,0,0,.65), rgba(0,0,0,0))" }}>
              {on?.part}{on?.sub ? ` · ${on.sub}` : ""}
            </div>
          </div>
          <div className="mt-2 flex justify-center gap-1.5">
            {HERO.map((s, i) => (
              <button key={s.image} aria-label={s.part} onClick={() => show.go(i)} className="h-1.5 rounded-full transition-all"
                style={{ width: i === show.at ? 22 : 8, background: i === show.at ? RED : "#CBD5E1" }} />
            ))}
          </div>
        </section>

        {/* the three ways in */}
        <section className="mt-6">
          {!want ? (
            <div className="grid gap-2">
              {[["staff", LogIn, "Sign in to the app", "For staff and management"],
                ["parts", Search, "Find a spare part", "Browse a shop and send an order"],
                ["call", Phone, "Speak to us", "Call or WhatsApp management"]].map(([k, Icon, title, sub]) => (
                <button key={k} onClick={() => setWant(k)} className="flex items-center gap-3 rounded-xl p-3.5 text-left" style={btn}>
                  <Icon size={20} style={{ color: BLUE }} className="shrink-0" />
                  <span><span className="block text-sm font-bold">{title}</span><span className="block text-xs" style={{ color: MUTED }}>{sub}</span></span>
                </button>
              ))}
              <button onClick={() => goTo("shops")} className="mx-auto mt-1 flex items-center gap-1 text-xs font-bold" style={{ color: MUTED }}>
                Scroll to see our shops <ChevronDown size={14} />
              </button>
            </div>
          ) : (
            <div>
              <button onClick={() => { setWant(null); setQ(""); }} className="mb-3 flex items-center gap-1 text-sm font-bold" style={{ color: BLUE }}><ArrowLeft size={15} /> Back</button>
              {(want === "staff" || want === "parts") && (
                <>
                  <h2 className="mb-2 font-bold">Which shop would you like?</h2>
                  <input aria-label="Shop name" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search shops"
                    className="mb-3 w-full rounded-xl px-3 py-3 text-base" style={{ background: "#fff", color: INK, border: `1px solid ${LINE}` }} />
                  {shown.map((s) => (
                    <button key={s.slug} onClick={() => choose(s)} className="mb-2 flex w-full items-center gap-3 rounded-xl p-3.5 text-left" style={btn}>
                      <span><span className="block text-sm font-bold">{s.name}</span>
                        <span className="block text-xs" style={{ color: MUTED }}>{s.slug === MAIN ? "Main shop" : "Branch"}{s.slug === mine ? " (last used)" : ""}</span></span>
                    </button>
                  ))}
                  {!shown.length && <p className="text-sm" style={{ color: MUTED }}>No shop by that name.</p>}
                </>
              )}
              {want === "call" && (
                <>
                  <h2 className="mb-2 font-bold">Owners and management</h2>
                  {MANAGEMENT.map((n) => {
                    const d = n.replace(/\s/g, "");
                    return (
                      <div key={d} className="mb-2 flex items-center gap-2 rounded-xl p-3.5" style={btn}>
                        <span className="flex-1 font-bold">{n}</span>
                        <a href={`tel:${d}`} aria-label={`Call ${n}`} className="p-2" style={{ color: BLUE }}><Phone size={18} /></a>
                        <a href={`https://wa.me/254${d.slice(1)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${n}`} className="p-2" style={{ color: "#15803D" }}><MessageCircle size={18} /></a>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          )}
        </section>

        {/* our shops */}
        <section className="mt-10">
          <H2 id="shops">Our shops</H2>
          <p className="mt-2 text-sm" style={{ color: MUTED }}>Find us at any of these. Tap a shop to see its parts or sign in.</p>
          <div className="mt-4 grid gap-3">
            {all.map((s) => {
              const info = cardInfoFromShop(s);
              const photo = SHOP_PHOTOS[s.slug]?.[0];
              const open = s.ready !== false;
              return (
                <article key={s.slug} className="overflow-hidden rounded-2xl" style={{ border: `1px solid ${LINE}`, boxShadow: "0 2px 10px rgba(17,24,39,.07)" }}>
                  <div className="relative h-32 w-full" style={{ background: `linear-gradient(135deg, ${BLUE}, #0B2A8A)` }}>
                    {photo ? (
                      <img src={photo.image} alt={`${s.name}, the shop`} loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: photo.focus || "center" }} />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center text-5xl font-extrabold text-white/90">{String(s.name).trim()[0]}</span>
                    )}
                    {s.slug === MAIN && <span className="absolute left-2 top-2 rounded px-2 py-0.5 text-[10px] font-extrabold uppercase text-white" style={{ background: RED }}>Main branch</span>}
                  </div>
                  <div className="p-3.5">
                    <h3 className="text-base font-extrabold" style={{ color: INK }}>{s.name}</h3>
                    {info.location && <p className="mt-1 flex items-start gap-1.5 text-sm" style={{ color: MUTED }}><MapPin size={14} className="mt-0.5 shrink-0" style={{ color: RED }} />{info.location}</p>}
                    <p className="mt-1 text-sm" style={{ color: MUTED }}>
                      {info.location ? `You will find ${s.name} at this location. Call before you come and we will guide you.` : "Call management and we will direct you to this shop."}
                    </p>
                    {info.location && info.location !== "Nairobi" && (
                      <a href={mapLink(s.name, info.location)} target="_blank" rel="noreferrer" className="mt-1 mb-1 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white" style={{ background: INK }}><MapPin size={13} />Get directions</a>
                    )}
                    {info.phones.map((p) => (
                      <a key={p} href={`tel:+254${p.replace(/\D/g, "").replace(/^0/, "")}`} className="mt-1 flex items-center gap-1.5 text-sm font-bold" style={{ color: BLUE }}><Phone size={14} />{p}</a>
                    ))}
                    <div className="mt-3 flex gap-2">
                      <button disabled={!open} onClick={() => { remember(s); onBrowse(s); }} className="flex-1 rounded-lg py-2 text-xs font-bold text-white disabled:opacity-40" style={{ background: BLUE }}>{open ? "See parts" : "Opening soon"}</button>
                      <button disabled={!open} onClick={() => { remember(s); onStaff(s); }} className="flex-1 rounded-lg py-2 text-xs font-bold disabled:opacity-40" style={{ border: `1px solid ${BLUE}`, color: BLUE }}>Staff sign-in</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* photographs from our shops */}
        <section className="mt-10">
          <H2 id="photos">What we have</H2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {YARD.map((p) => (
              <figure key={p.image}>
                <img src={p.image} alt={p.part} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                <figcaption className="mt-1 text-xs font-bold" style={{ color: MUTED }}>{p.part}</figcaption>
                {!/yard-(team|street)/.test(p.image) && (
                  <a href={askLink(p.part)} target="_blank" rel="noreferrer" className="mt-1 flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold text-white" style={{ background: "#15803D" }}><MessageCircle size={13} />Ask on WhatsApp</a>
                )}
              </figure>
            ))}
          </div>
        </section>

        {/* main branch */}
        <section className="mt-10">
          <H2 id="main">Main branch</H2>
          <div className="mt-3 rounded-2xl p-4" style={{ background: SOFT, border: `1px solid ${LINE}` }}>
            <p className="font-extrabold" style={{ color: BLUE }}>Jaspare Auto — Main Shop</p>
            {(() => {
              const i = cardInfoJaspareAuto(mainShop);
              return (
                <>
                  <p className="mt-1 flex items-center gap-1.5 text-sm" style={{ color: MUTED }}><MapPin size={14} style={{ color: RED }} />{i.location}</p>
                  {i.phones.map((p) => <a key={p} href={`tel:+254${p.replace(/\D/g, "").replace(/^0/, "")}`} className="mt-1 flex items-center gap-1.5 text-sm font-bold" style={{ color: BLUE }}><Phone size={14} />{p}</a>)}
                  {i.email && <a href={`mailto:${i.email}`} className="mt-1 flex items-center gap-1.5 text-sm" style={{ color: MUTED }}><Mail size={14} />{i.email}</a>}
                </>
              );
            })()}
            <p className="mt-2 text-xs" style={{ color: MUTED }}>The main shop looks after our branches.</p>
          </div>
        </section>

        {/* contacts */}
        <section className="mt-10">
          <H2 id="contact">Contact us</H2>
          <p className="mt-2 text-sm" style={{ color: MUTED }}>Owners and management. Call or message on WhatsApp.</p>
          <div className="mt-3 grid gap-2">
            {MANAGEMENT.map((n) => {
              const d = n.replace(/\s/g, "");
              return (
                <div key={d} className="flex items-center gap-2 rounded-xl p-3" style={btn}>
                  <span className="flex-1 font-bold">{prettyPhone(n)}</span>
                  <a href={`tel:${d}`} aria-label={`Call ${n}`} className="rounded-lg p-2 text-white" style={{ background: BLUE }}><Phone size={16} /></a>
                  <a href={`https://wa.me/254${d.slice(1)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${n}`} className="rounded-lg p-2 text-white" style={{ background: "#15803D" }}><MessageCircle size={16} /></a>
                </div>
              );
            })}
          </div>
        </section>

        {/* delivery */}
        <section className="mt-10">
          <H2 id="delivery">Delivery</H2>
          <div className="mt-3 flex items-start gap-3 rounded-2xl p-4 text-white" style={{ background: INK }}>
            <Truck size={28} className="mt-0.5 shrink-0" style={{ color: "#FCA5A5" }} />
            <div>
              <p className="text-base font-extrabold">We deliver to wherever you are.</p>
              <p className="mt-1 text-sm text-white/80">To your garage, or anywhere else. Tell us the part and where to bring it.</p>
            </div>
          </div>
        </section>

        {/* business cards */}
        <section className="mt-10">
          <H2 id="cards">Our business cards</H2>
          <p className="mt-2 mb-3 text-sm" style={{ color: MUTED }}>Choose Jaspare Auto or any shop, then print its card.</p>
          <BusinessCards shops={all} main={mainShop} />
        </section>

        {onOwner && (
          <button onClick={onOwner} className="mt-10 inline-flex items-center gap-1 text-xs" style={{ color: "#6B7280" }}>
            <ShieldCheck size={13} /> Owner&apos;s console
          </button>
        )}
      </main>
    </div>
  );
}
