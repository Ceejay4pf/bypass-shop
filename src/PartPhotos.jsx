import React, { useEffect, useState } from "react";
import * as api from "./lib/api.js";

const TARGET = 20 * 1024;
const box = "border border-[#DEE3E9] rounded-md bg-white p-3 mb-2 text-sm text-[#1B2430] flex gap-3 items-center";

/* Shrinks a phone photo (often several MB) to about 20 KB before it leaves the phone. */
async function shrink(file) {
  const img = await createImageBitmap(file);
  for (let side = 480; side >= 160; side -= 80) {
    const k = Math.min(1, side / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    const g = c.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    for (const quality of [0.75, 0.6, 0.45]) {
      const blob = await new Promise((done) => c.toBlob(done, "image/jpeg", quality));
      if (blob.size <= TARGET) return blob;
    }
  }
  throw new Error("Could not make that photo small enough. Try another one.");
}

export default function PartPhotos() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [msg, setMsg] = useState("");
  const [version, setVersion] = useState({});
  useEffect(() => {
    const t = setTimeout(() => api.searchPartsForPhoto(q).then(setItems).catch((e) => setMsg(e.message)), 300);
    return () => clearTimeout(t);
  }, [q]);
  const add = async (item, file) => {
    if (!file) return;
    setMsg("Uploading…");
    try {
      const blob = await shrink(file);
      await api.uploadPartPhoto(item.id, blob);
      setVersion((v) => ({ ...v, [item.id]: Date.now() }));
      setMsg(`Photo saved for ${item.code} (${Math.ceil(blob.size / 1024)} KB).`);
    } catch (e) { setMsg(e.message); }
  };
  return (
    <div>
      <input className="border border-[#DEE3E9] rounded-md px-2 py-2 text-sm bg-white text-[#1B2430] w-full mb-2"
        placeholder="Search part, car or code" value={q} onChange={(e) => setQ(e.target.value)} />
      {msg && <p className="text-xs text-[#5A6472] mb-2">{msg}</p>}
      {items.map((i) => (
        <div key={i.id} className={box}>
          <img key={version[i.id] || 0} alt="" loading="lazy" className="w-16 h-16 object-cover rounded bg-[#EEF1F4]"
            src={`${api.partPhotoUrl(i.id)}${version[i.id] ? `?v=${version[i.id]}` : ""}`}
            onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
          <div className="flex-1 min-w-0">
            <div className="font-bold">{[i.brand, i.model, i.name, i.side].filter(Boolean).join(" ")}</div>
            <div className="text-xs text-[#5A6472]">{i.code}</div>
            <input type="file" accept="image/*" className="text-xs mt-1 max-w-full"
              onChange={(e) => { add(i, e.target.files?.[0]); e.target.value = ""; }} />
          </div>
        </div>
      ))}
    </div>
  );
}
