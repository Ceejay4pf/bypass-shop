import React, { useEffect, useRef, useState } from "react";
import { decorateReceipt } from "./lib/receiptArt.js";
import { createRoot } from "react-dom/client";
import { ArrowLeft, Download, Printer, Loader2, MessageCircle, Check, AlertTriangle, Camera, FileText, Image as ImageIcon, FileType, FolderOpen, Trash2, X } from "lucide-react";
import { askConfirm } from "./lib/dialogs.jsx";
import { lastPhoneLink } from "./lib/snapShare.js";
import { savePaper, listPapers, deletePaper, clearPapers } from "./lib/paperStore.js";

/* ======================= DOCUMENT VIEWER =======================
   Every printable paper in the shop — reports, receipts, quotations, delivery
   notes, statements, the stock list — used to open in a new browser tab with the
   print box already up. On a phone that tab has no way back to the system, and
   "Save as PDF" then hunting for the file to send it was the long way round.

   Now the paper opens HERE, on top of the system, with:

     ← Back to the system      always at the top; the phone's own back button
                               does the same thing
     Download & Share          saves a PDF and then opens the phone's share sheet
                               straight away — WhatsApp, Gmail, Drive, anything
                               that takes a file
     Print                     the old behaviour, still there

   The PDF is built in the background the moment the paper opens, so the button
   is ready by the time somebody reaches for it. (A phone only allows the share
   sheet to open straight off a tap; building the file AFTER the tap is what
   makes "share" silently do nothing on some phones.) */

const A4_W = 794;  // an A4 page at 96 dpi, in CSS pixels
const A4_H = 1123;
/* The strip at the foot of every PDF sheet that holds "Page 2 of 3". Pages are
   cut short of the paper's edge by this much so the numbers never sit on top of
   a row of the document. */
const FOOT = 34;
const PAGE_H = A4_H - FOOT;
export const SHEET_PX = PAGE_H; // exported so a paper that plans its own sheets can match the PDF cut

/* The papers were written to print themselves. Inside the viewer that would pop
   the print box over the screen the moment it opened, so it is taken out. */
const stripAutoPrint = (html) =>
  String(html || "").replace(/<script>[^]*?window\.print\(\)[^]*?<\/script>/gi, "");

const titleOf = (html, fallback) =>
  fallback || (String(html).match(/<title>([^<]*)<\/title>/i)?.[1] || "").trim() || "Document";

const fileNameOf = (title) => {
  const day = new Date().toISOString().slice(0, 10);
  const base = String(title).replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "Document";
  return `${base}-${day}`;
};

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/* Every step of the PDF build gets a deadline. Without one, a single step that
   never answers on Safari (fonts, an image, html2canvas) leaves the button on
   "Making PDF..." forever. With one, the build fails fast and the fallback runs. */
const withTimeout = (p, ms, what) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${what} timed out`)), ms);
    Promise.resolve(p).then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); }
    );
  });

/* The paper laid out at A4 width in a hidden frame, so the PDF looks like the
   printed page whatever the width of the phone it was made on. */
function renderOffscreen(html) {
  return new Promise((resolve, reject) => {
    const f = document.createElement("iframe");
    f.setAttribute("aria-hidden", "true");
    f.style.cssText = `position:fixed;left:-10000px;top:0;width:${A4_W}px;height:${A4_H}px;border:0;visibility:hidden;`;
    f.sandbox = "allow-same-origin";
    f.onload = () => resolve(f);
    f.onerror = () => reject(new Error("Could not lay the page out."));
    f.srcdoc = html;
    document.body.appendChild(f);
  });
}

/* The two PDF libraries are the biggest download in the app. They are fetched
   once, ahead of time (see warmPdfTools, called when the app is idle), so the
   first paper a person opens does not wait for them on a phone's connection. */
let toolsPromise = null;
export function warmPdfTools() {
  if (!toolsPromise) {
    toolsPromise = withTimeout(Promise.all([import("html2canvas"), import("jspdf")]), 90000, "Loading the PDF tools").catch((e) => {
      toolsPromise = null;
      throw e;
    });
  }
  return toolsPromise;
}

/* Where each PDF page ends. A fixed A4 slice cut straight through rows of
   text; this walks back from the page edge to the nearest row/paragraph bottom
   so a line is never sliced in half. Headings and header rows are not offered
   as places to cut, so a heading is never left alone at the foot of a page. */
function pageBreaks(doc, height) {
  const top = doc.defaultView?.scrollY || 0;
  const cands = [];
  doc.querySelectorAll("tr, .r, li, p, h1, h2, h3, .box, .totals, .foot").forEach((el) => {
    if (el.closest("thead")) return;
    const bottom = Math.round(el.getBoundingClientRect().bottom + top);
    if (bottom > 0 && bottom < height) cands.push(bottom);
  });
  cands.sort((x, y) => x - y);
  const breaks = [0];
  let start = 0;
  /* The last sheet may run 26px long: the paper's own bottom padding is blank,
     so it can share that strip with the page number, and a document that is only
     a hair over one sheet is not pushed onto a second one for nothing. */
  while (height - start > PAGE_H + 26) {
    const limit = start + PAGE_H;
    const least = start + PAGE_H * 0.55;
    let cut = limit;
    for (let i = cands.length - 1; i >= 0; i--) {
      if (cands[i] <= limit) { if (cands[i] >= least) cut = cands[i]; break; }
    }
    breaks.push(cut);
    start = cut;
  }
  breaks.push(height);
  return breaks;
}

/* jsPDF's built-in fonts are Latin-only; a dash or a curly quote in a title
   would print as a box. */
const pdfSafe = (t) =>
  String(t || "").replace(/[\u2012-\u2015]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[^\x20-\x7E]/g, "");

/* ---- 1 + 2. Build the PDF and the pictures. ----

   HOW IT IS BUILT, AND WHY IT IS SLOW ON AN IPHONE AND FAST ON A SAMSUNG.
   Drawing a paper means painting it onto a canvas. Android lets one big canvas
   through in about a second. iOS Safari caps canvas memory hard and quietly gives
   up (or kills the page) when asked for a big one, so on an iPhone the paper is
   drawn ONE SHEET AT A TIME on small canvases, each handed back to the phone before
   the next is drawn. It takes longer - up to a minute for a long paper - but it does
   not run out of memory. The PDF and the pictures come out of the same pass.

   IT NEVER GIVES UP AFTER ONE TRY. Three ways, quickest first (an iPhone skips the
   first):  1. one big canvas   2. one sheet at a time   3. one sheet at a time, plain
   and small. Each has a generous deadline, the screen says what it is doing and for
   how long, and if all three fail the reason is shown (and Word, Screenshot and
   See as pictures still work). */
const SLOWPHONE = isIOS();
const LIMITS = {
  layout: SLOWPHONE ? 25000 : 8000,
  draw: SLOWPHONE ? 120000 : 25000,
};
const tick = () => new Promise((r) => setTimeout(r, 40)); // let the screen repaint between heavy steps

const canvasBlob = (c) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("png"))), "image/png"));

/* A copy of one band of a canvas (or the whole of it), for cutting a long drawing
   into sheets and for trimming the last sheet to the real end of the paper. */
const bandOf = (canvas, sy, sh) => {
  const part = document.createElement("canvas");
  const h = Math.max(1, Math.min(canvas.height - sy, sh));
  part.width = canvas.width;
  part.height = h;
  const ctx = part.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, part.width, h);
  ctx.drawImage(canvas, 0, sy, canvas.width, h, 0, 0, canvas.width, h);
  return part;
};
const freeCanvas = (c) => { try { c.width = c.height = 0; } catch { /* already gone */ } };

async function buildOnce(html, filename, title, mode, onStage) {
  const [{ default: html2canvas }, { jsPDF }] = await withTimeout(warmPdfTools(), 95000, "Loading the PDF tools");
  onStage("Laying out the page");
  await tick();
  const frame = await withTimeout(renderOffscreen(html), LIMITS.layout, "Page layout");
  try {
    const doc = frame.contentDocument;
    if (!doc) throw new Error("No document in frame");
    try { await withTimeout(doc.fonts?.ready, 4000, "Fonts"); } catch { /* slow fonts: go on */ }
    try {
      await withTimeout(
        Promise.all([...doc.images].map((im) => (im.complete ? null : new Promise((r) => { im.onload = im.onerror = r; })))),
        8000, "Images"
      );
    } catch { /* draw without it */ }
    const contentH = Math.ceil(doc.documentElement.scrollHeight);
    const height = Math.max(contentH, A4_H);
    const breaks = pageBreaks(doc, height);
    const pages = breaks.length - 1;

    for (const wm of doc.querySelectorAll(".wm, .deco")) {
      const proto = wm.cloneNode(true);
      wm.remove();
      for (let p = 0; p < pages; p++) {
        const layer = proto.cloneNode(true);
        layer.style.cssText = `position:absolute;left:0;width:${A4_W}px;top:${breaks[p]}px;height:${breaks[p + 1] - breaks[p]}px;z-index:0;pointer-events:none;`;
        doc.body.appendChild(layer);
      }
    }

    const draw = (from, to, scale) =>
      html2canvas(doc.documentElement, {
        scale, backgroundColor: "#ffffff", useCORS: true, logging: false, imageTimeout: 6000,
        x: 0, y: from, scrollX: 0, scrollY: 0,
        width: A4_W, height: to - from, windowWidth: A4_W, windowHeight: height,
      });

    let whole = null;
    let wholeScale = 1;
    let sheetScale = mode === "safe" ? 1 : 1.5;
    if (mode === "fast") {
      wholeScale = Math.max(1, Math.min(2, Math.sqrt(12e6 / (A4_W * height))));
      if (Math.round(A4_W * wholeScale) * Math.round(height * wholeScale) > 15e6) throw new Error("Paper too long for one canvas");
      onStage("Drawing the page");
      await tick();
      whole = await withTimeout(draw(0, height, wholeScale), LIMITS.draw, "Drawing the page");
    }

    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    const printed = new Date().toLocaleString("en-KE", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    pdf.setProperties({ title: pdfSafe(title) || filename, creator: "Bypass Shop" });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const images = [];

    for (let p = 0; p < pages; p++) {
      const from = breaks[p];
      const to = breaks[p + 1];
      onStage(pages > 1 ? `Drawing sheet ${p + 1} of ${pages}` : "Drawing the page");
      await tick();
      let sheet;
      let scale;
      if (whole) {
        scale = wholeScale;
        sheet = bandOf(whole, Math.round(from * scale), Math.round((to - from) * scale));
      } else {
        scale = sheetScale;
        sheet = await withTimeout(draw(from, to, scale), LIMITS.draw, `Drawing sheet ${p + 1}`);
      }

      /* PDF page */
      if (p > 0) pdf.addPage();
      pdf.addImage(sheet.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, pageW, ((to - from) / A4_H) * pageH, undefined, "FAST");
      pdf.setDrawColor(222, 227, 233);
      pdf.setLineWidth(0.2);
      pdf.line(10, pageH - 9, pageW - 10, pageH - 9);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.5);
      pdf.setTextColor(110, 120, 132);
      pdf.text(pdfSafe(`${title}  |  Printed ${printed}`).slice(0, 110), 10, pageH - 5);
      pdf.text(`Page ${p + 1} of ${pages}`, pageW - 10, pageH - 5, { align: "right" });

      /* Picture of the same sheet; the last one is trimmed to the real end of the paper. */
      const lastEnd = p === pages - 1 ? Math.min(to, Math.max(contentH, from + 200)) : to;
      const pic = lastEnd < to ? bandOf(sheet, 0, Math.round((lastEnd - from) * scale)) : sheet;
      const blob = await canvasBlob(pic);
      images.push(new File([blob], pages > 1 ? `${filename}-${p + 1}of${pages}.png` : `${filename}.png`, { type: "image/png" }));
      if (pic !== sheet) freeCanvas(pic);
      freeCanvas(sheet); // hand the memory back to the phone before the next sheet
      await tick();
    }
    if (whole) freeCanvas(whole);

    onStage("Finishing the PDF");
    await tick();
    const pdfFile = new File([pdf.output("blob")], `${filename}.pdf`, { type: "application/pdf" });
    return { pdf: pdfFile, images };
  } finally {
    frame.remove();
  }
}

/* The three ways, in order. An iPhone starts with the careful one. */
async function buildFiles(html, filename, title, onStage) {
  const ways = SLOWPHONE ? ["sheets", "safe"] : ["fast", "sheets", "safe"];
  let lastErr = null;
  for (let i = 0; i < ways.length; i++) {
    try {
      return await buildOnce(html, filename, title, ways[i], onStage);
    } catch (e) {
      lastErr = e;
      if (i < ways.length - 1) { onStage("That did not work. Trying a gentler way"); await tick(); }
    }
  }
  throw lastErr || new Error("Could not draw the page");
}

/* ---- 2c. Word: the paper as a Word-readable document. Built straight from the
        HTML (no drawing), so it is instant, works on any phone and opens in Word,
        Pages and Google Docs. Tables and text stay editable. ---- */
function toWord(html, filename) {
  let inner = html;
  try {
    const d = new DOMParser().parseFromString(html, "text/html");
    d.querySelectorAll("script, .wm, meta[name=viewport]").forEach((n) => n.remove());
    d.querySelectorAll(".pg").forEach((n) => { n.style.minHeight = "0"; });
    inner = d.documentElement.outerHTML;
  } catch { /* use the raw paper */ }
  inner = inner.replace(/<html[^>]*>/i, "").replace(/<\/html>\s*$/i, "");
  const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>@page { size:210mm 297mm; margin:12mm; } body { width:auto !important; }</style>
${inner}</html>`;
  return new File(["\ufeff", doc], `${filename}.doc`, { type: "application/msword" });
}

function saveFile(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const FORMATS = [
  { key: "pdf", label: "PDF", Icon: FileText },
  { key: "image", label: "Image", Icon: ImageIcon },
  { key: "word", label: "Word", Icon: FileType },
];

function DocViewer({ html, title, onClose }) {
  const [fmt, setFmt] = useState("pdf");
  const [made, setMade] = useState("preparing"); // preparing | ready | failed
  const [stage, setStage] = useState("Starting");
  const [secs, setSecs] = useState(0);
  const [why, setWhy] = useState("");
  const [attempt, setAttempt] = useState(0); // bumped by "Try again"
  const [note, setNote] = useState("");
  const [shared, setShared] = useState(false);
  const [shot, setShot] = useState(false);
  const [hint, setHint] = useState(true);
  const [pics, setPics] = useState(null); // null = closed, else [{url,name}]
  const [vp, setVp] = useState({ w: 390, h: 800 });
  const files = useRef({ pdf: null, image: null, word: null });
  const [, setTick] = useState(0);
  const frameRef = useRef(null);
  const boxRef = useRef(null);
  const filename = fileNameOf(title);

  /* ---------- the preview: the whole paper, scaled to the screen ---------- */
  const [box, setBox] = useState({ w: 360, h: 600 });
  const [docH, setDocH] = useState(A4_H);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    read();
    let ro = null;
    try { ro = new ResizeObserver(read); ro.observe(el); } catch { window.addEventListener("resize", read); }
    return () => { if (ro) ro.disconnect(); else window.removeEventListener("resize", read); };
  }, []);
  const measure = () => {
    try {
      const d = frameRef.current?.contentDocument;
      if (d) setDocH(Math.max(200, Math.ceil(d.documentElement.scrollHeight)));
    } catch { /* keep the A4 guess */ }
  };
  const PAD = 10;
  const fitW = (box.w - PAD * 2) / A4_W;
  const fitH = (box.h - PAD * 2) / docH;
  /* One sheet: shrink until ALL of it is on screen. Several sheets: fit the width
     and scroll down through them. */
  const scale = Math.max(0.2, docH <= A4_H * 1.03 ? Math.min(fitW, fitH) : fitW);

  /* ---------- build the files behind the preview ---------- */
  useEffect(() => {
    let dead = false;
    const t0 = Date.now();
    files.current = { pdf: null, image: null, word: null };
    setMade("preparing"); setStage("Starting"); setSecs(0); setWhy("");
    try { files.current.word = toWord(html, filename); setTick((n) => n + 1); } catch { /* Word unavailable */ }
    const clock = setInterval(() => { if (!dead) setSecs(Math.round((Date.now() - t0) / 1000)); }, 1000);
    const t = setTimeout(async () => {
      try {
        const out = await buildFiles(html, filename, title, (m) => { if (!dead) setStage(m); });
        if (dead) return;
        files.current.pdf = out.pdf;
        files.current.image = out.images;
        setMade("ready");
      } catch (e) {
        if (!dead) { setWhy(String(e?.message || e)); setMade("failed"); }
      } finally {
        clearInterval(clock);
      }
    }, 120);
    return () => { dead = true; clearTimeout(t); clearInterval(clock); };
  }, [html, filename, title, attempt]);

  useEffect(() => {
    try { window.history.pushState({ docViewer: true }, ""); } catch { /* ignore */ }
    const onPop = (e) => { e.stopImmediatePropagation(); onClose(); };
    window.addEventListener("popstate", onPop, true);
    return () => window.removeEventListener("popstate", onPop, true);
  }, [onClose]);

  /* SCREENSHOT VIEW: the whole paper, nothing else on the screen, as large as
     it will go — so one screenshot catches all of it. */
  const openShot = () => {
    setVp({ w: window.innerWidth, h: window.innerHeight });
    setHint(true);
    setShot(true);
    setTimeout(() => setHint(false), 3000);
  };

  /* THE PICTURES VIEW: the paper as ordinary images, on screen. It needs no download
     and no share list, so it works on every phone: press and hold a picture and
     choose Save to Photos / Share, or just take a screenshot of it. If the pictures
     could not be drawn on this phone, the Screenshot view (which draws nothing) is
     used instead. */
  const openPics = () => {
    const list = files.current.image;
    if (!Array.isArray(list) || !list.length) {
      if (made === "failed") { openShot(); return; }
      setNote("The pictures are still being made. Try again in a moment, or use Screenshot.");
      return;
    }
    setPics(list.map((f) => ({ url: URL.createObjectURL(f), name: f.name })));
  };
  const closePics = () => {
    (pics || []).forEach((p) => URL.revokeObjectURL(p.url));
    setPics(null);
  };

  /* An iPhone home-screen app very often ignores a "download" link. Open the file
     itself instead (Safari shows it with its own share button), and always say what
     else to do, rather than claiming it was saved when it may not have been. */
  const openFileForIOS = (file) => {
    if (fmt === "image") { openPics(); return; }
    try {
      const url = URL.createObjectURL(file);
      const w = window.open(url, "_blank");
      if (!w) { setNote("Could not open it. Tap \"See as pictures\" below, or use Screenshot."); return; }
      setTimeout(() => URL.revokeObjectURL(url), 180000);
      setNote("Opened. Tap the share button, then Save to Files. If it does not open, use \"See as pictures\".");
    } catch { setNote("Could not open it. Tap \"See as pictures\" below, or use Screenshot."); }
  };

  const back = () => {
    if (window.history.state?.docViewer) window.history.back();
    else onClose();
  };

  const current = () => {
    const f = files.current[fmt];
    return Array.isArray(f) ? f : f ? [f] : [];
  };
  /* Word needs no drawing; PDF and Image wait for the picture. */
  const fmtReady = fmt === "word" ? !!files.current.word : made === "ready";
  const fmtFailed = fmt !== "word" && made === "failed";

  const canShare = (list) => {
    try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: list })); }
    catch { return false; }
  };

  /* Straight off the tap, with the file already made: the share sheet opens on
     every phone, including iPhone. */
  const send = async (hint = "") => {
    const list = current();
    if (!list.length) return;
    setNote("");
    if (canShare(list)) {
      try {
        await navigator.share({ files: list, title });
        setShared(true);
        if (hint) setNote(hint);
      } catch (e) {
        if (e?.name !== "AbortError") setNote("Could not open the share list. Tap \"See as pictures\" below, or use Screenshot.");
      }
    } else if (isIOS()) {
      openFileForIOS(list[0]);
    } else {
      list.forEach((f, i) => setTimeout(() => saveFile(f), i * 350));
      setNote(`Saved ${list.length > 1 ? `${list.length} files` : list[0].name} to your downloads.`);
    }
  };

  const save = () => {
    const list = current();
    if (!list.length) return;
    if (isIOS()) { openFileForIOS(list[0]); return; }
    list.forEach((f, i) => setTimeout(() => saveFile(f), i * 350));
    setNote(`Saved ${list.length > 1 ? `${list.length} files` : list[0].name} to your downloads. If you cannot find it, tap "See as pictures".`);
  };

  const whatsapp = () =>
    window.open(lastPhoneLink(title), "_blank", "noopener");

  const openAsPage = () => {
    try {
      const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      const w = window.open(url, "_blank");
      if (!w) setNote("Allow pop-ups for this site, then try again.");
      else setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch { setNote("This browser could not open the paper."); }
  };

  const print = () => {
    if (isIOS()) {
      if (files.current.pdf) { setFmt("pdf"); send("In the share list, choose Print."); return; }
      openAsPage();
      return;
    }
    try { frameRef.current?.contentWindow?.focus(); frameRef.current?.contentWindow?.print(); }
    catch { setNote("This browser could not open printing from here."); }
  };

  const nImg = Array.isArray(files.current.image) ? files.current.image.length : 0;
  const label = fmtFailed
    ? "Not available"
    : !fmtReady
    ? `Getting ready… ${secs}s`
    : shared
    ? "Shared — tap to send again"
    : `Share ${fmt === "pdf" ? "PDF" : fmt === "word" ? "Word file" : nImg > 1 ? `${nImg} images` : "image"}`;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col bg-[#DDE3EA]" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
      <div className="flex items-center gap-2 bg-[#1B2430] text-[#F3F5F8] px-3 py-2.5 shrink-0">
        <button onClick={back} className="flex items-center gap-1.5 text-sm font-bold rounded-md px-3 py-2 bg-white/10 active:bg-white/20">
          <ArrowLeft size={18} /> Back
        </button>
        <div className="flex-1 min-w-0 text-xs font-semibold truncate text-right opacity-80">{title}</div>
        <button onClick={openShot} className="flex items-center gap-1.5 text-xs font-bold rounded-md px-2.5 py-2 bg-[#F5B000] text-[#1B2430] active:opacity-80" title="Screenshot view" aria-label="Screenshot view">
          <Camera size={15} /> Screenshot
        </button>
        <button onClick={openPapers} className="flex items-center gap-1 text-xs font-bold rounded-md px-2.5 py-2 bg-white/10 active:bg-white/20" title="Saved papers" aria-label="Saved papers">
          <FolderOpen size={15} />
        </button>
        <button onClick={print} className="flex items-center gap-1 text-xs font-bold rounded-md px-2.5 py-2 bg-white/10 active:bg-white/20" title="Print" aria-label="Print">
          <Printer size={15} />
        </button>
      </div>

      {/* The whole paper, shrunk to fit the screen. Several sheets scroll. */}
      <div ref={boxRef} className="flex-1 min-h-0 overflow-auto" style={{ WebkitOverflowScrolling: "touch" }}>
        <div style={{ width: A4_W * scale + PAD * 2, minWidth: "100%", padding: PAD, boxSizing: "border-box", display: "flex", justifyContent: "center" }}>
          <div style={{ width: A4_W * scale, height: docH * scale, boxShadow: "0 2px 14px rgba(27,36,48,.25)", background: "#fff", overflow: "hidden", flex: "none" }}>
            <iframe
              ref={frameRef}
              title={title}
              srcDoc={html}
              onLoad={measure}
              sandbox="allow-same-origin allow-modals"
              scrolling="no"
              style={{ width: A4_W, height: docH, border: 0, background: "#fff", transform: `scale(${scale})`, transformOrigin: "0 0", display: "block" }}
            />
          </div>
        </div>
      </div>

      {shot && (() => {
        const long = docH > A4_H * 1.6;
        const s = long ? vp.w / A4_W : Math.min(vp.w / A4_W, vp.h / docH);
        return (
          <div
            className="fixed inset-0 z-[10000] bg-white"
            style={{ overflow: long ? "auto" : "hidden", display: long ? "block" : "flex", alignItems: "center", justifyContent: "center" }}
            onClick={() => setShot(false)}
          >
            <div style={{ width: A4_W * s, height: docH * s, overflow: "hidden", flex: "none" }}>
              <iframe
                title={`${title} (screenshot)`}
                srcDoc={html}
                sandbox="allow-same-origin"
                scrolling="no"
                style={{ width: A4_W, height: docH, border: 0, background: "#fff", transform: `scale(${s})`, transformOrigin: "0 0", display: "block", pointerEvents: "none" }}
              />
            </div>
            {hint && (
              <div className="fixed left-0 right-0 text-center pointer-events-none" style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 14px)" }}>
                <span className="inline-block bg-[#1B2430] text-white text-xs font-bold rounded-full px-4 py-2 shadow-lg">
                  Take your screenshot now · tap anywhere to close
                </span>
              </div>
            )}
          </div>
        );
      })()}

      {pics && (
        <div className="fixed inset-0 z-[10000] flex flex-col bg-[#DDE3EA]" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
          <div className="shrink-0 flex items-center gap-2 bg-[#1B2430] text-white px-3 py-2.5">
            <div className="flex-1 text-xs font-semibold leading-snug">
              Press and hold the picture, then choose <b>Save to Photos</b> or <b>Share</b>. Or take a screenshot.
            </div>
            <button onClick={closePics} className="shrink-0 flex items-center gap-1 text-sm font-bold rounded-md px-3 py-2 bg-white/10 active:bg-white/20">
              <X size={16} /> Close
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-auto p-2.5 space-y-2.5" style={{ WebkitOverflowScrolling: "touch" }}>
            {pics.map((p) => (
              <img key={p.url} src={p.url} alt={p.name} className="block w-full bg-white shadow" style={{ WebkitTouchCallout: "default", WebkitUserSelect: "auto", userSelect: "auto" }} />
            ))}
          </div>
        </div>
      )}

      <div className="shrink-0 bg-white border-t border-[#DEE3E9] px-3 pt-2.5" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)" }}>
        {note && (
          <div className="mb-2 text-xs text-[#5A6472] bg-[#EEF2F6] border border-[#DEE3E9] rounded p-2 flex items-start gap-2">
            <AlertTriangle size={13} className="mt-0.5 shrink-0" /> <span>{note}</span>
          </div>
        )}
        {made === "preparing" && fmt !== "word" && (
          <div className="mb-2 text-[11px] text-[#5A6472] leading-snug bg-[#F3F6F9] border border-[#DEE3E9] rounded p-2">
            <b>{stage}…</b> {secs}s. {SLOWPHONE ? "On an iPhone this can take up to a minute for a long paper. Please wait here; the green button turns on when it is ready." : "Almost there."}
          </div>
        )}
        {fmtFailed && (
          <div className="mb-2 text-[11px] text-[#B25E14] leading-snug">
            This phone could not make the {fmt === "image" ? "pictures" : "PDF"}{why ? ` (${why})` : ""}.{" "}
            <button onClick={() => setAttempt((n) => n + 1)} className="underline font-bold">Try again</button>
            {" · "}Word still works, or{" "}
            <button onClick={openAsPage} className="underline font-bold">open the page</button> and use Share → Print → Save as PDF.
          </div>
        )}
        <div className="grid grid-cols-3 gap-1.5 mb-2">
          {FORMATS.map(({ key, label: l, Icon }) => (
            <button
              key={key}
              onClick={() => { setFmt(key); setShared(false); setNote(""); }}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-bold border ${
                fmt === key ? "bg-[#1B2430] text-white border-[#1B2430]" : "bg-white text-[#5A6472] border-[#DEE3E9]"
              }`}
            >
              <Icon size={14} /> {l}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => send()}
            disabled={!fmtReady}
            className="flex-1 flex items-center justify-center gap-2 bg-[#15926A] text-white font-bold uppercase tracking-wide text-sm rounded-md py-3 disabled:opacity-50 active:scale-[0.99] transition-transform"
          >
            {!fmtReady && !fmtFailed ? <Loader2 size={18} className="animate-spin" /> : shared ? <Check size={18} /> : <Download size={18} />}
            {label}
          </button>
          <button
            onClick={save}
            disabled={!fmtReady}
            className="shrink-0 px-3.5 rounded-md border border-[#15926A] text-[#15926A] text-xs font-bold disabled:opacity-40"
          >
            Save
          </button>
          <button onClick={whatsapp} className="shrink-0 flex items-center justify-center bg-[#25D366] text-white rounded-md px-3.5" title="Open WhatsApp" aria-label="Open WhatsApp">
            <MessageCircle size={20} />
          </button>
        </div>
        <div className="mt-2 text-center text-[11px] text-[#5A6472]">
          Not downloading?{" "}
          <button onClick={openPics} className="font-bold text-[#2563EB] underline">See as pictures</button>
          {" · "}
          <button onClick={openShot} className="font-bold text-[#2563EB] underline">Screenshot</button>
        </div>
      </div>
    </div>
  );
}

/* Open a paper in the viewer. Returns true. */
export function openDocument(html, { title } = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const clean = decorateReceipt(stripAutoPrint(html));
  savePaper({ title: titleOf(clean, title), html: clean }); // so it can be found and sent again later
  const close = () => {
    try { root.unmount(); } catch { /* already gone */ }
    host.remove();
  };
  root.render(<DocViewer html={clean} title={titleOf(clean, title)} onClose={close} />);
  return true;
}

/* ======================= SAVED PAPERS =======================
   Every paper opened on this phone, newest first, so a receipt can be found again
   and sent to the customer later — as a PDF, a picture, or a screenshot — without
   being rebuilt. Kept on this phone only (see lib/paperStore.js). */
const when = (ts) =>
  new Date(ts).toLocaleString("en-KE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

function PaperRows({ onOpen }) {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState("");
  const load = () => listPapers().then(setRows);
  useEffect(() => { load(); }, []);
  const shown = (rows || []).filter((r) => !q.trim() || r.title.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="p-3">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search by name or number"
        className="w-full border border-[#DEE3E9] rounded-md px-3 py-2.5 text-sm bg-white mb-3"
      />
      {rows === null && <div className="text-sm text-[#5A6472] py-8 text-center"><Loader2 size={18} className="animate-spin inline" /></div>}
      {rows && !rows.length && (
        <div className="text-sm text-[#5A6472] py-10 text-center leading-relaxed">
          Nothing here yet. Every receipt, quotation or report you open will be kept here
          on this phone, so you can open it again and send it.
        </div>
      )}
      <div className="space-y-2">
        {shown.map((r) => (
          <div key={r.id} className="flex items-stretch bg-white border border-[#DEE3E9] rounded-md overflow-hidden">
            <button onClick={() => onOpen(r)} className="flex-1 min-w-0 text-left px-3 py-2.5 active:bg-[#F3F6F9]">
              <div className="text-sm font-bold text-[#1B2430] truncate">{r.title}</div>
              <div className="text-[11px] text-[#5A6472]">{when(r.ts)}</div>
            </button>
            <button
              onClick={async () => { await deletePaper(r.id); load(); }}
              className="px-3.5 text-[#B42318] border-l border-[#DEE3E9] active:bg-[#FEF3F2]"
              aria-label={`Remove ${r.title}`}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
      {rows && rows.length > 0 && (
        <button
          onClick={async () => {
            const ok = await askConfirm({ title: "Remove all saved papers?", message: "They are only removed from this phone.", confirmLabel: "Remove all", cancelLabel: "Keep them" });
            if (ok) { await clearPapers(); load(); }
          }}
          className="mt-4 mx-auto block text-xs font-bold text-[#B42318] underline"
        >
          Remove all saved papers
        </button>
      )}
      <div className="mt-4 text-[11px] text-center text-[#5A6472]">Kept on this phone only. The last 60 are remembered.</div>
    </div>
  );
}

/* As a screen inside the app (menu: Saved Papers). */
export function PapersTab() {
  return (
    <div>
      <div className="px-3 pt-3 text-xs text-[#5A6472] leading-snug">
        Tap a paper to open it, then use Share, Save, <b>See as pictures</b> or Screenshot to send it to the customer.
      </div>
      <PaperRows onOpen={(r) => openDocument(r.html, { title: r.title })} />
    </div>
  );
}

/* On top of the viewer (the folder button in its header). */
function PapersOverlay({ onClose }) {
  return (
    <div className="fixed inset-0 z-[10001] flex flex-col bg-[#EEF2F6]" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
      <div className="shrink-0 flex items-center gap-2 bg-[#1B2430] text-white px-3 py-2.5">
        <button onClick={onClose} className="flex items-center gap-1.5 text-sm font-bold rounded-md px-3 py-2 bg-white/10 active:bg-white/20">
          <ArrowLeft size={18} /> Back
        </button>
        <div className="flex-1 text-sm font-bold">Saved papers</div>
      </div>
      <div className="flex-1 min-h-0 overflow-auto" style={{ WebkitOverflowScrolling: "touch" }}>
        <PaperRows onOpen={(r) => { onClose(); openDocument(r.html, { title: r.title }); }} />
      </div>
    </div>
  );
}

export function openPapers() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const close = () => { try { root.unmount(); } catch { /* gone */ } host.remove(); };
  root.render(<PapersOverlay onClose={close} />);
}
