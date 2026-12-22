import React from "react";
import { ArrowRight } from "lucide-react";
import { SlidePictures, useSlideshow } from "./PartsShow.jsx";
import { slidesFor } from "./lib/slides.js";
import { currentShopSlug } from "./lib/shopScope.js";
import { SHOP_INFO } from "./lib/shopInfo.js";

/* The opening advert: the shop's own car photographs, its name, what it stocks, and
   one button. Used for the first screen and for a shop's own address. */
const SECTIONS = ["Headlights", "Taillights", "Doors", "Side mirrors", "Boots"];

export default function Advert({ name, tagline, label = "Continue", onContinue, children }) {
  const slides = slidesFor(currentShopSlug());
  const show = useSlideshow(slides.length);
  const on = slides[show.at] || slides[0];
  const title = name || SHOP_INFO.branch.name;
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#070B12] flex flex-col justify-end">
      <SlidePictures slides={slides} at={show.at} reached={show.reached} decorative />
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(7,11,18,0.25) 0%, rgba(7,11,18,0.82) 55%, #070B12 100%)" }} />
      <div className="relative mx-auto w-full max-w-md px-6 pb-10 pt-24 text-white">
        <p className="text-[#67E8F9] text-sm font-semibold">{on?.car ? `${on.car} · ${on.part}` : on?.part}</p>
        <h1 className="mt-2 text-4xl font-extrabold leading-tight" style={{ textShadow: "0 2px 14px rgba(0,0,0,0.5)" }}>{title}</h1>
        {(tagline || SHOP_INFO.branch.tagline) && <p className="mt-2 text-[#DCEBFA] text-base">{tagline || SHOP_INFO.branch.tagline}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <span key={s} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/20">{s}</span>
          ))}
        </div>
        <button onClick={onContinue} className="mt-8 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#06B6D4] py-4 text-base font-extrabold text-white shadow-xl active:scale-[0.99]">
          {label} <ArrowRight size={18} />
        </button>
        {children}
      </div>
    </div>
  );
}
