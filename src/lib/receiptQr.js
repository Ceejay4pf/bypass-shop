import qrcode from "qrcode-generator";
import { supabase } from "./supabase.js";
import { currentShopSlug } from "./shopScope.js";
import { SHOP_INFO } from "./shopInfo.js";
import { businessCardHtml, cardInfoFromBranch, qrRowHtml } from "./businessCard.js";

const code = (url, label) => {
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  return `<div style="text-align:center"><img alt="${label}" style="width:30mm;height:30mm;image-rendering:pixelated" src="${qr.createDataURL(4, 8)}"><div style="font-size:11px">${label}</div></div>`;
};

export const newDocToken = () => crypto.randomUUID().replace(/-/g, "");

/* Two codes: this document online, and a form to ask the shop for anything. The shop's own
   business card sits between them, in the middle. */
export function docQrs(token, number) {
  const site = window.location.origin;
  const ask = `${site}/?ask=${encodeURIComponent(currentShopSlug())}&ref=${encodeURIComponent(number || "")}`;
  const card = businessCardHtml(cardInfoFromBranch(SHOP_INFO.branch), { origin: site });
  return qrRowHtml(code(`${site}/?r=${token}`, "Scan for your copy"), card, code(ask, "Scan to order or ask"));
}

/* The online copy leaves out anything marked private, such as an M-PESA picture. */
export async function saveSharedDoc(token, html) {
  const clean = html.replace(/<!--private-->[\s\S]*?<!--\/private-->/g, "");
  const { error } = await supabase.from("shared_docs").insert({ token, html: clean });
  if (error) console.warn("Online copy not saved:", error.message);
  return !error;
}
