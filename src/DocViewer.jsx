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

async function buildPdf(html, filename) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);
  const frame = await renderOffscreen(html);
  try {
    const doc = frame.contentDocument;
    try { await doc.fonts?.ready; } catch { /* no font API */ }
    // Images inside the paper (the shop logo) must be loaded before it is drawn.
    await Promise.all(
      [...doc.images].map((im) => (im.complete ? null : new Promise((r) => { im.onload = im.onerror = r; })))
    );
    const height = Math.max(doc.documentElement.scrollHeight, A4_H);
    /* Phones refuse a canvas past roughly 16 million pixels, and a long report
       is a tall canvas. Sharper when short, softer when long, never blank. */
    const scale = Math.max(1, Math.min(2, Math.sqrt(12e6 / (A4_W * height))));
    const canvas = await html2canvas(doc.documentElement, {
      scale,
      backgroundColor: "#ffffff",
      useCORS: true,
      width: A4_W,
      height,
      windowWidth: A4_W,
      windowHeight: height,
    });

    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const sliceH = Math.floor(A4_H * scale);
    const pages = Math.max(1, Math.ceil(canvas.height / sliceH));
    for (let p = 0; p < pages; p++) {
      const h = Math.min(sliceH, canvas.height - p * sliceH);
      const part = document.createElement("canvas");
      part.width = canvas.width;
      part.height = h;
      const ctx = part.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, part.width, h);
      ctx.drawImage(canvas, 0, p * sliceH, canvas.width, h, 0, 0, canvas.width, h);
      if (p > 0) pdf.addPage();
      pdf.addImage(part.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, pageW, (h / sliceH) * pageH);
    }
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
  const frameRef = useRef(null);
  const filename = fileNameOf(title);

  /* Build the file in the background as soon as the paper is on screen. If the
     PDF tools cannot run (very old phone, no memory), fall back to the page
     itself as an .html file so the button still hands over something. */
  useEffect(() => {
    let dead = false;
    buildPdf(html, filename)
      .then((f) => { if (!dead) { fileRef.current = f; setState("ready"); } })
      .catch(() => {
        if (dead) return;
        fileRef.current = new File([html], `${filename}.html`, { type: "text/html" });
        setState("html");
      });
    return () => { dead = true; };
  }, [html, filename]);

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
  const downloadAndShare = async () => {
    const f = fileRef.current;
    if (!f) return;
    setNote("");
    if (canShareFile(f)) {
      if (!isIOS()) saveFile(f);
      await share(f);
    } else {
      saveFile(f);
      setNote(`Saved as ${f.name}. Open WhatsApp or any app and attach it from your downloads.`);
    }
  };

  const whatsapp = () =>
    window.open(`https://wa.me/?text=${encodeURIComponent(`${title} — ${filename}.pdf`)}`, "_blank", "noopener");

  const print = () => {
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
            onClick={downloadAndShare}
            disabled={!ready}
            className="flex-1 flex items-center justify-center gap-2 bg-[#15926A] text-white font-bold uppercase tracking-wide rounded-md py-3 disabled:opacity-50 active:scale-[0.99] transition-transform"
          >
            {!ready ? <Loader2 size={18} className="animate-spin" /> : shared ? <Check size={18} /> : <Download size={18} />}
            {!ready ? "Preparing PDF…" : shared ? "Shared — tap to send again" : "Download & Share"}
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
