import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeft, Download, Printer, Loader2, Share2, MessageCircle, Check, AlertTriangle } from "lucide-react";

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
    toolsPromise = Promise.all([import("html2canvas"), import("jspdf")]).catch((e) => {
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

async function buildPdf(html, filename, title = "") {
  const [{ default: html2canvas }, { jsPDF }] = await warmPdfTools();
  const frame = await renderOffscreen(html);
  try {
    const doc = frame.contentDocument;
    try { await doc.fonts?.ready; } catch { /* no font API */ }
    // Images inside the paper (the shop logo) must be loaded before it is drawn.
    await Promise.all(
      [...doc.images].map((im) => (im.complete ? null : new Promise((r) => { im.onload = im.onerror = r; })))
    );
    const height = Math.max(doc.documentElement.scrollHeight, A4_H);
    const breaks = pageBreaks(doc, height);

    /* The stock-list stamps sit in a fixed layer, which a printer repeats on
       every sheet but a screenshot draws once. Give every PDF page its own
       copy so the PDF matches the paper. */
    const wm = doc.querySelector(".wm");
    if (wm) {
      const proto = wm.cloneNode(true);
      wm.remove();
      for (let p = 0; p < breaks.length - 1; p++) {
        const layer = proto.cloneNode(true);
        layer.style.cssText = `position:absolute;left:0;width:${A4_W}px;top:${breaks[p]}px;height:${breaks[p + 1] - breaks[p]}px;z-index:0;pointer-events:none;`;
        doc.body.appendChild(layer);
      }
    }

    /* Fewer pixels = a much quicker PDF, mostly on an iPhone. 1.5x is still
       sharp for text on A4; long papers drop towards 1x instead of stalling. */
    const scale = Math.max(1, Math.min(1.5, Math.sqrt(7e6 / (A4_W * height))));
    const canvas = await html2canvas(doc.documentElement, {
      scale,
      backgroundColor: "#ffffff",
      useCORS: true,
      logging: false,
      imageTimeout: 4000,
      width: A4_W,
      height,
      windowWidth: A4_W,
      windowHeight: height,
    });

    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    const stamp = new Date().toLocaleString("en-KE", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    pdf.setProperties({ title: pdfSafe(title) || filename, creator: "Bypass Shop" });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    for (let p = 0; p < breaks.length - 1; p++) {
      const sy = Math.round(breaks[p] * scale);
      const sh = Math.max(1, Math.min(canvas.height - sy, Math.round((breaks[p + 1] - breaks[p]) * scale)));
      const part = document.createElement("canvas");
      part.width = canvas.width;
      part.height = sh;
      const ctx = part.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, part.width, sh);
      ctx.drawImage(canvas, 0, sy, canvas.width, sh, 0, 0, canvas.width, sh);
      if (p > 0) pdf.addPage();
      pdf.addImage(part.toDataURL("image/jpeg", 0.85), "JPEG", 0, 0, pageW, ((breaks[p + 1] - breaks[p]) / A4_H) * pageH, undefined, "FAST");
      part.width = part.height = 0; // hand the memory back to the phone straight away

      /* Foot of the sheet: what it is, when it was printed, and where it sits in
         the document — so a loose page 3 can be put back with its pages 1 and 2. */
      const pages = breaks.length - 1;
      pdf.setDrawColor(222, 227, 233);
      pdf.setLineWidth(0.2);
      pdf.line(10, pageH - 9, pageW - 10, pageH - 9);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.5);
      pdf.setTextColor(110, 120, 132);
      pdf.text(pdfSafe(`${title}  |  Printed ${stamp}`).slice(0, 110), 10, pageH - 5);
      pdf.text(`Page ${p + 1} of ${pages}`, pageW - 10, pageH - 5, { align: "right" });
    }
    canvas.width = canvas.height = 0;
    return new File([pdf.output("blob")], `${filename}.pdf`, { type: "application/pdf" });
  } finally {
    frame.remove();
  }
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

function DocViewer({ html, title, onClose }) {
  const [state, setState] = useState("preparing"); // preparing | ready | html
  const [note, setNote] = useState("");
  const [shared, setShared] = useState(false);
  const fileRef = useRef(null);
  const buildRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const frameRef = useRef(null);
  const filename = fileNameOf(title);

  /* Build the file in the background as soon as the paper is on screen. If the
     PDF tools cannot run (very old phone, no memory), fall back to the page
     itself as an .html file so the button still hands over something. */
  useEffect(() => {
    let dead = false;
    /* Start after the paper has painted, so it opens instantly and the PDF is
       built behind it. The promise is kept so a tap before it finishes waits for
       the same build rather than starting another. */
    const t = setTimeout(() => {
      buildRef.current = buildPdf(html, filename, title)
        .then((f) => { if (!dead) { fileRef.current = f; setState("ready"); } })
        .catch(() => {
          if (dead) return;
          fileRef.current = new File([html], `${filename}.html`, { type: "text/html" });
          setState("html");
        });
    }, 60);
    return () => { dead = true; clearTimeout(t); };
  }, [html, filename, title]);

  /* The phone's back button / gesture closes the paper, not the whole system. */
  useEffect(() => {
    try { window.history.pushState({ docViewer: true }, ""); } catch { /* ignore */ }
    const onPop = (e) => { e.stopImmediatePropagation(); onClose(); };
    window.addEventListener("popstate", onPop, true);
    return () => window.removeEventListener("popstate", onPop, true);
  }, [onClose]);

  const back = () => {
    if (window.history.state?.docViewer) window.history.back(); // popstate closes it
    else onClose();
  };

  const canShareFile = (f) => {
    try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [f] })); }
    catch { return false; }
  };

  const share = async (f) => {
    try {
      await navigator.share({ files: [f], title });
      setShared(true);
      setNote("");
    } catch (e) {
      if (e?.name !== "AbortError") setNote("Could not open the share list. The file is saved on your phone — send it from there.");
    }
  };

  /* Download first, then straight into sharing. On an iPhone the share sheet has
     "Save to Files" in it, and a separate download there would take the person
     out of the system with no way back, so it goes to the share sheet only. */
  const downloadAndShare = async (hint = "") => {
    let f = fileRef.current;
    const waited = !f;
    setNote("");
    if (!f) {
      /* Tapped before the PDF finished: wait for it instead of a dead button. */
      setBusy(true);
      try { await buildRef.current; } catch { /* falls back to html below */ }
      setBusy(false);
      f = fileRef.current;
      if (!f) return;
    }
    if (canShareFile(f)) {
      /* A phone only opens the share sheet straight off a tap. After waiting,
         that tap has gone stale on an iPhone, so ask for one more. */
      if (waited && isIOS()) { setNote(`PDF is ready — tap the green button once more. ${hint}`.trim()); return; }
      if (!isIOS()) saveFile(f);
      await share(f);
      if (hint) setNote(hint);
    } else {
      saveFile(f);
      setNote(`Saved as ${f.name}. Open WhatsApp or any app and attach it from your downloads.`);
    }
  };

  const whatsapp = () =>
    window.open(`https://wa.me/?text=${encodeURIComponent(`${title} — ${filename}.pdf`)}`, "_blank", "noopener");

  /* iPhone Safari prints the whole app, not the frame, when a frame is printed.
     There the PDF goes to the share sheet, which has Print in it. Everywhere
     else the paper prints straight away — no waiting for the PDF at all. */
  const print = () => {
    if (isIOS()) { downloadAndShare("In the share list, choose Print."); return; }
    try { frameRef.current?.contentWindow?.focus(); frameRef.current?.contentWindow?.print(); }
    catch { setNote("This browser could not open printing from here."); }
  };

  const ready = state !== "preparing";

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col bg-[#EEF2F6]"
      style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
    >
      <div className="flex items-center gap-2 bg-[#1B2430] text-[#F3F5F8] px-3 py-2.5 shrink-0">
        <button
          onClick={back}
          className="flex items-center gap-1.5 text-sm font-bold rounded-md px-3 py-2 bg-white/10 active:bg-white/20"
        >
          <ArrowLeft size={18} /> Back to the system
        </button>
        <div className="flex-1 min-w-0 text-xs font-semibold truncate text-right opacity-80">{title}</div>
        <button
          onClick={print}
          className="flex items-center gap-1 text-xs font-bold rounded-md px-2.5 py-2 bg-white/10 active:bg-white/20"
          title="Print"
        >
          <Printer size={15} />
        </button>
      </div>

      <iframe
        ref={frameRef}
        title={title}
        srcDoc={html}
        sandbox="allow-same-origin allow-modals"
        className="flex-1 w-full bg-white border-0"
      />

      <div
        className="shrink-0 bg-white border-t border-[#DEE3E9] px-3 pt-3"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)" }}
      >
        {note && (
          <div className="mb-2 text-xs text-[#5A6472] bg-[#EEF2F6] border border-[#DEE3E9] rounded p-2 flex items-start gap-2">
            <AlertTriangle size={13} className="mt-0.5 shrink-0" /> <span>{note}</span>
          </div>
        )}
        {state === "html" && (
          <div className="mb-2 text-[11px] text-[#5A6472]">
            A PDF could not be made on this device, so the page will be saved as a web file. Print → “Save as PDF” gives a real PDF.
          </div>
        )}
        <div className="flex gap-2">
          <button
            onClick={() => downloadAndShare()}
            disabled={busy}
            className="flex-1 flex items-center justify-center gap-2 bg-[#15926A] text-white font-bold uppercase tracking-wide rounded-md py-3 disabled:opacity-50 active:scale-[0.99] transition-transform"
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : shared ? <Check size={18} /> : <Download size={18} />}
            {busy ? "Making PDF…" : shared ? "Shared — tap to send again" : "Download & Share"}
          </button>
          {ready && (
            <button
              onClick={whatsapp}
              className="shrink-0 flex items-center justify-center bg-[#25D366] text-white rounded-md px-4"
              title="Open WhatsApp"
              aria-label="Open WhatsApp"
            >
              <MessageCircle size={20} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* Open a paper in the viewer. Same job as the old window.open + document.write,
   which is why the callers only changed one line each. Returns true. */
export function openDocument(html, { title } = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const clean = stripAutoPrint(html);
  const close = () => {
    try { root.unmount(); } catch { /* already gone */ }
    host.remove();
  };
  root.render(<DocViewer html={clean} title={titleOf(clean, title)} onClose={close} />);
  return true;
}
