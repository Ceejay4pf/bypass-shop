/* Receipt decoration: our own honeycomb-and-B monogram in all four corners, and a JMK signature. */
const hex = (x, y, r) => Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI / 3) * i;
  return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`;
}).join(" ");

const bee = (x, y) => `<g transform="translate(${x} ${y})"><ellipse rx="3.2" ry="4.6" fill="#8A6420"/><path d="M-3 -1h6M-3 2h6" stroke="#fff" stroke-width="1"/><ellipse cx="-4.5" cy="-3" rx="3.5" ry="2" fill="none" stroke="#8A6420"/><ellipse cx="4.5" cy="-3" rx="3.5" ry="2" fill="none" stroke="#8A6420"/></g>`;

function corner(fx, fy) {
  const X = (x) => (fx ? 150 - x : x), Y = (y) => (fy ? 150 - y : y);
  const r = 13;
  let cells = "";
  for (let c = 0; c < 9; c++) {
    for (let w = 0; w < 9; w++) {
      const x = c * r * 1.5 + 8;
      const y = w * r * 1.732 + (c % 2) * r * 0.866 + 8;
      const d = Math.hypot(x, y);
      if (d > 150) continue;
      const mark = (c + w) % 3 === 0
        ? `<text x="${X(x)}" y="${Y(y) + 4.5}" text-anchor="middle" font-family="Georgia,serif" font-size="13" font-weight="700" fill="#8A6420">B</text>`
        : (c * 2 + w) % 7 === 3 ? bee(X(x), Y(y)) : "";
      cells += `<g opacity="${(1 - d / 175).toFixed(2)}"><polygon points="${hex(X(x), Y(y), r - 1)}" fill="none" stroke="#B8892F" stroke-width="1.3"/>${mark}</g>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150">${cells}</svg>`;
}

const uri = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

const SIGNATURE = `<svg xmlns="http://www.w3.org/2000/svg" width="170" height="80" viewBox="0 0 170 80" fill="none" stroke="#14215C" stroke-linecap="round" stroke-linejoin="round">
<path stroke-width="2.4" d="M30 12C38 8 52 9 50 16C48 30 42 58 28 64C16 68 10 58 18 52"/>
<path stroke-width="2.2" d="M52 58C56 44 60 26 66 18C68 30 68 40 72 46C78 38 86 22 94 16C92 30 90 46 92 56"/>
<path stroke-width="2.4" d="M108 16C106 30 102 46 100 58M136 14C126 24 114 34 104 38C116 40 122 56 138 56C146 56 152 50 158 44"/>
<path stroke-width="1.2" d="M14 72C60 64 112 68 156 60"/></svg>`;

export const isReceiptTitle = (t) => /^(receipt|invoice|delivery note|proof of delivery|payment slip)/i.test(String(t || "").trim());

export function decorateReceipt(html) {
  const s = String(html || "");
  const title = (s.match(/<title>([\s\S]*?)<\/title>/i) || [])[1];
  if (!isReceiptTitle(title) || s.includes('class="deco"')) return s;
  const img = (pos, fx, fy) => `<img alt="" src="${uri(corner(fx, fy))}" style="position:absolute;${pos};width:150px;height:150px;opacity:.6">`;
  const deco = `<div class="deco" aria-hidden="true" style="position:fixed;inset:0;z-index:0;pointer-events:none">${
    img("top:0;left:0", false, false)}${img("top:0;right:0", true, false)}${img("bottom:0;left:0", false, true)}${img("bottom:0;right:0", true, true)}<img alt="JMK signature" src="${uri(SIGNATURE)}" style="position:absolute;right:40px;bottom:36px;width:150px;height:70px"></div>`;
  const style = `<style>body{padding-bottom:110px!important}.wrap{position:relative;z-index:1}@media print{.deco{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style>`;
  return s.replace(/<body([^>]*)>/i, (m) => `${m}${style}${deco}`);
}
