import React from "react";
import { ArrowRight, Phone } from "lucide-react";
import { SlidePictures, useSlideshow } from "./PartsShow.jsx";
import { slidesFor } from "./lib/slides.js";
import { currentShopSlug } from "./lib/shopScope.js";
import { SHOP_INFO } from "./lib/shopInfo.js";

/* THE OPENING PAGE. The shop's own photographs (its sign, its front, its shelves) turn
   slowly behind its name, then what it stocks, a tap-to-call row, a strip of the shop
   to flick through, and one button. Every word comes from the shop's own details and
   photographs: nothing is promised here that the owner has not confirmed.

   Used for the first screen and for a shop's own address. */
const SECTIONS = ["Headlights", "Taillights", "Doors", "Side mirrors", "Boots"];
const MORE = { "jaspare-auto": ["Grilles", "Bumpers", "Bonnets", "Side mirrors", "Headlights", "Boots"] };

/* A shop whose sign is part of its name: lettered the way the sign is. */
const SIGNS = {
  "jaspare-auto": [
    { text: "Motormate", style: { color: "#FFE600", fontStyle: "italic", fontSize: "1.9rem", textShadow: "0 0 16px rgba(255,230,0,0.55), 0 2px 8px rgba(0,0,0,0.6)" } },
    { text: "AUTOSPARES", style: { color: "#FF2D2D", fontSize: "2.7rem", letterSpacing: "0.02em", textShadow: "0 1px 0 #fff, 0 3px 0 #9B0D0D, 0 8px 16px rgba(0,0,0,0.55), 0 0 22px rgba(255,45,45,0.45)" } },
  ],
};

/* 254724450852 -> "0724 450 852" */
const localNumber = (intl) => {
  const d = String(intl || "").replace(/\D/g, "");
  if (!/^254\d{9}$/.test(d)) return "";
  const l = `0${d.slice(3)}`;
  return `${l.slice(0, 4)} ${l.slice(4, 7)} ${l.slice(7)}`;
};

export default function Advert({ name, tagline, label = "Continue", onContinue, children }) {
  const slug = currentShopSlug();
  const slides = slidesFor(slug);
  const show = useSlideshow(slides.length);
  const on = slides[show.at] || slides[0];
  const title = name || SHOP_INFO.branch.name;
  const sign = SIGNS[String(slug || "").toLowerCase()];
  const sections = MORE[String(slug || "").toLowerCase()] || SECTIONS;
  const own = slides.map((s, i) => ({ s, i })).filter((x) => x.s.own);
  const phones = [SHOP_INFO.branch.phoneIntl, SHOP_INFO.branch.phone2Intl].filter((n) => localNumber(n));
  const line = tagline || SHOP_INFO.branch.tagline;
  const rise = (ms) => ({ animationDelay: `${ms}ms` });

  return (
    <div className="bp-pan relative min-h-screen overflow-hidden bg-[#070B12] flex flex-col justify-end">
      <SlidePictures slides={slides} at={show.at} reached={show.reached} decorative />
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(7,11,18,0.18) 0%, rgba(7,11,18,0.55) 45%, rgba(7,11,18,0.9) 72%, #070B12 100%)" }} />
      <div className="relative mx-auto w-full max-w-md px-6 pb-10 pt-24 text-white">
        <p className="bp-rise text-[#67E8F9] text-xs font-bold uppercase tracking-[0.18em]" style={rise(60)}>Welcome to</p>

        {sign ? (
          <h1 className="bp-rise mt-1 font-extrabold leading-none" style={rise(160)} aria-label={title}>
            {sign.map((p, i) => (
              <span key={p.text} className={`block ${i === 1 ? "bp-glow" : ""}`} style={p.style}>{p.text}</span>
            ))}
          </h1>
        ) : (
          <h1 className="bp-rise mt-1 text-4xl font-extrabold leading-tight" style={{ ...rise(160), textShadow: "0 2px 14px rgba(0,0,0,0.5)" }}>{title}</h1>
        )}

        {line && <p className="bp-rise mt-3 text-[#DCEBFA] text-base" style={rise(260)}>{line}</p>}
        <p className="bp-rise mt-1 text-xs text-[#9FB3CC]" style={rise(320)}>{on?.own ? `${on.part}${on.sub ? ` · ${on.sub}` : ""}` : on?.car ? `${on.car} · ${on.part}` : on?.part}</p>

        <div className="bp-rise mt-4 flex flex-wrap gap-2" style={rise(380)}>
          {sections.map((s) => (
            <span key={s} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/20 backdrop-blur-sm">{s}</span>
          ))}
        </div>

        {own.length > 1 && (
          <div className="bp-rise mt-5" style={rise(460)}>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#9FB3CC]">Inside the shop</p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {own.map(({ s, i }) => (
                <button
                  key={s.image}
                  onClick={() => show.go(i)}
                  aria-label={s.part}
                  className={`shrink-0 overflow-hidden rounded-xl ring-2 transition ${show.at === i ? "ring-[#67E8F9] scale-105" : "ring-white/20 opacity-80"}`}
                >
                  <img src={s.thumb || s.image} alt="" loading="lazy" className="h-[72px] w-[56px] object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}

        {phones.length > 0 && (
          <div className="bp-rise mt-5 flex flex-wrap gap-2" style={rise(540)}>
            {phones.map((n) => (
              <a key={n} href={`tel:+${String(n).replace(/\D/g, "")}`}
                 className="flex items-center gap-1.5 rounded-full bg-[#15926A]/90 px-3.5 py-2 text-sm font-bold text-white shadow-lg active:scale-95">
                <Phone size={14} /> {localNumber(n)}
              </a>
            ))}
          </div>
        )}

        <button onClick={onContinue} className="bp-rise mt-7 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#06B6D4] py-4 text-base font-extrabold text-white shadow-xl active:scale-[0.98]" style={rise(620)}>
          {label} <ArrowRight size={18} />
        </button>
        <div className="bp-rise" style={rise(700)}>{children}</div>
      </div>
    </div>
  );
}
