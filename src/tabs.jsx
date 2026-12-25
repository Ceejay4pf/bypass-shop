/* ---------------------------------------------------------
   BYPASS SHOP — feature screens
--------------------------------------------------------- */
import { decorateReceipt } from "./lib/receiptArt.js";
import React, { useMemo, useState, useEffect } from "react";
import * as api from "./lib/api.js";
import DashboardInsights from "./DashboardInsights.jsx";
import BuyerPin from "./BuyerPin.jsx";
import { parseMpesaText } from "./lib/mpesaText.js";
import { docQrs, newDocToken, saveSharedDoc } from "./lib/receiptQr.js";
import { askConfirm, askNumber, askText, showError } from "./lib/dialogs.jsx";
import { OUTCOMES as REQUEST_OUTCOMES, rankRequests, matchStock, stockLine } from "./lib/requests.js";
import {
  Search, Plus, PackagePlus, ShoppingCart, Bell, Boxes, X, Check,
  AlertTriangle, TrendingUp, DollarSign, Package, Layers, ImagePlus,
  Trash2, Download, Upload, Settings as SettingsIcon, MapPin, Phone, FileText,
  ChevronRight, ArrowLeft, AlertCircle, MessageCircle, CheckSquare, Square, Fingerprint, Users,
  UserCheck, UserX, Clock, ShieldCheck, Lock, Send, LogOut, Pencil, Printer, Receipt,
  Wallet, CreditCard, ArrowRightLeft, Building2, User, RotateCcw, Loader2,
  Wand2, Sun, Moon, Smartphone, CheckCircle2, Mail, ChevronDown, Palette,
  Mic, MicOff,
} from "lucide-react";
import { THEME_CHOICES, useTheme, useThemeMode, readableOnDark, applyTheme, getTheme } from "./lib/theme.js";
import { parsePartsList, rowToNewItem, sideMissing, planRows, splitPairRow } from "./lib/parseParts.js";
/* Turns an Excel sheet, a Word table, a CSV or a PDF into the same lines
   somebody would have typed. It writes nothing — see the note at the top of
   src/lib/readDoc.js — so an uploaded document still goes through the reader and
   the check-before-saving screen exactly like a pasted one. */
import { readDocument } from "./lib/readDoc.js";
/* Saying the list out loud instead of typing it. Turns speech into the same lines
   somebody would have typed and puts them in the same box — see the note at the top
   of src/lib/dictate.js for why it deliberately understands nothing about parts. */
import { createDictation, speechSupported, appendLines } from "./lib/dictate.js";
/* readInstruction reads a question first and an order second — see the note over
   CommandBox for why that order is a safety rule rather than a preference. */
import { readInstruction, ASK_EXAMPLES } from "./lib/ask.js";
import { loadChat, saveChat, clearChat, groupByDay, daySummary, newId } from "./lib/chatLog.js";
import {
  quoteToDraft, salesToDraft, groupSalesForReceipt, receiptedSaleIds,
  autoFillBatch, sortBatchesForPicker, priceGaps, suggestPrice, findQuotes, receiptsByQuote,
} from "./lib/receiptDraft.js";
import * as rpt from "./lib/reports.js";
import SalesCandles from "./SalesCandles.jsx";
import { estimatedProfit, PROFIT_VAT_MULTIPLE } from "./lib/finance.js";
import { CAPABILITIES } from "./lib/roles.js";
import { rolesFor, defaultRolePassword, rolePasswordHint } from "./lib/roleAccounts.js";
import {
  changeRolePassword, deviceOtpStatus, setDeviceOtp, myDevices, forgetDevice,
  sendLoginCode, verifyLoginCode,
  otpLoginAvailable, startOtpLogin, setOtpLogin, checkEmailCode,
  isInventedEmail, changeMyEmail, staffReachability,
} from "./lib/auth.js";
import { getDeviceId, thisDeviceLabel, agoText } from "./lib/device.js";
import { SHOP_INFO } from "./lib/shopInfo.js";
import { UpdatesPane } from "./StaffUpdates.jsx";
import { currentShopSlug, currentShopId } from "./lib/shopScope.js";
import { pendingQty, useOfflineQueue } from "./lib/offlineQueue.js";
import WorkChat from "./WorkChat.jsx";
/* The M-Pesa prompt at the counter. Which shops have a till of their own, what
   counts as a Kenyan mobile number, and what each answer from Safaricom means —
   pure and node-testable, and holding no key of any kind. See the note at the top
   of src/lib/mpesa.js for why none of it can live in a VITE_ variable. */
import {
  mpesaEnabled, normalisePhone, prettyPhone, checkAmount, promptStatus, isPaid,
  PROMPT_LIFETIME_MS,
} from "./lib/mpesa.js";
import { publicLink } from "./lib/publicRoute.js";
/* The printed sales report, on the same letterhead as the statements — one
   builder, so a report taken to a bank cannot be missing the warning block that
   every other page carries. See the note at the top of src/lib/ledgerPrint.js. */
import { salesReportHtml } from "./lib/ledgerPrint.js";
import { printDoc, printHtml } from "./financeUI.jsx";
import { openDocument } from "./DocViewer.jsx";
import { findDuplicateGroups, dupKey } from "./lib/duplicates.js";
import { sellWords, partFits } from "./lib/quickSale.js";
import { pickFor as requestPickFor, toggleChoice, buildRequestLines } from "./lib/requestPicks.js";
import { readReplacement, copyText as bulkCopyText } from "./lib/bulkDescriptions.js";
import { compactBlock } from "./lib/compactStock.js";
import { summarizeByCar, positionsToShow, fitsFor, shareText, DOOR_POSITIONS, gridPositionsFor } from "./lib/carStock.js";
import { gridStockHtml, fitGrid } from "./lib/gridStock.js";
import { parseSellingList } from "./lib/sellingList.js";
import { dayKey, receiptsOfDay, zReportHtml, refundSlipHtml, reminderMessage, reminderLink, oldestBucket, duplicateReceiptHtml } from "./lib/closing.js";
import { kes as docKes, amountInWords, docCss, paperCss, shopBlock, mainLine, agingOf, ageingHtml, periodOf, addDays, longDate, longDateTime, shortDate } from "./lib/docKit.js";
/* Which parts share a shelf, and what typing one price into that shelf would
   actually overwrite. Pure and node-testable on purpose — see the note at the top
   of src/lib/pricing.js. */
import {
  priceGroups, findGroups, planPrices, priceProgress, readPrice, badPrice,
} from "./lib/pricing.js";
import {
  shopAccent, SKINS, skinFor, skinByKey, chooseSkin, onSkinChange, canChooseSkin,
} from "./lib/shopSkin.js";
import { setupFor } from "./lib/setupNeeded.js";
import { InstallCard } from "./InstallApp.jsx";
import CollectionPanel from "./CollectionPanel.jsx";
import {
  emptyCollection, customerDeliveryCharge, validateCollection, toReceiptFields,
  collectionHtml, COLLECTION_CSS, deliveryRowsHtml, feeAmount, STATUS_LABEL as COLLECTION_STATUS_LABEL,
} from "./lib/receiptCollection.js";
import { proofOfDeliveryHtml } from "./lib/proofOfDelivery.js";
import SetupNotice from "./SetupNotice.jsx";
/* How tightly a printed stock list packs its rows, and the stamp that goes on
   every page. Pure, so the page count promised on screen is worked out by the
   same code that sets the row height — see src/lib/printLayout.js. */
import {
  DENSITIES, densityByKey, densityChoices, autoDensity, fitDensity, estimatePages,
  densityCss, watermarkCss, watermarkHtml, stampSvg, isStacked, WATERMARKS_PER_PAGE,
} from "./lib/printLayout.js";
import {
  isBiometricSupported, isLockEnabled, enableLock, disableLock,
} from "./lib/appLock.js";
import {
  CONDITIONS, SIDES, sidesFor, splitSide, POSITIONED_CATS, POSITION_ORDER, canSplitPair,
  BRANDS, PAYMENT, generateCode, formatLocation,
  LOW_STOCK_THRESHOLD, isLowStock, isOutOfStock, reorderLevel,
  categoryGroups, CATEGORY_COLORS,
  suggestCategoryKey, suggestShelf,
  categoryTree, categoryOutline, categoryPath, categoryScope, childrenOf, topLevel,
} from "./data.js";
import {
  Field, inputCls, SectionTitle, ItemCard, StatCard, StockBadge,
  timeAgo, fmtDateTime, CompactItemCard, BarChart, TrendChart, DonutChart, Pills, SearchBox,
  CategoryOptions,
} from "./ui.jsx";

// Read an image File and return a compressed JPEG data URL. Phone photos are
// several MB; we downscale to <=1000px and re-encode so items stay light in
// the database and load fast on other devices. Falls back to the raw file if
// anything goes wrong.
function readImageCompressed(file, maxSide = 1000, quality = 0.7) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxSide || height > maxSide) {
            const scale = maxSide / Math.max(width, height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          canvas.getContext("2d").drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch {
          resolve(reader.result); // fall back to original
        }
      };
      img.onerror = () => resolve(reader.result);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Escape user text before dropping it into the generated PDF HTML.
const escapeHtml = (s) =>
  String(s || "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const matchesQuery = (i, cat, q) => {
  // Include buyers/suppliers pulled from the item's own movement ledger,
  // so "Auto Garage" or "Ex Japan" finds the part too.
  const ledgerText = (i.ledger || [])
    .map((m) => [m.buyer, m.supplier].filter(Boolean).join(" "))
    .join(" ");
  // The year, and - for parts that have none - the words to search for them
  // by, so the ones still needing a year can be found and filled in later.
  const yearText = i.yearFrom
    ? [i.yearFrom, i.yearTo].filter(Boolean).join(" ")
    : "no year unknown year";
  /* The extra details somebody typed by hand, and they are searchable for the same
     reason they were typed: they are the facts that did not fit anywhere else. A part
     described as "slight crack on the lower lip" or "off a 2015 facelift" cannot be
     found by make, model or year, because none of those is what makes it that part.
     Asked for in these words: "extra details of parts that I write should be visible
     when you are searching the part, even though they aren't either brand, year or
     what they are". */
  const haystack = [
    i.code, i.name, i.brand, i.model, i.series, i.condition, i.color,
    i.side, i.variant, i.supplier, i.location, i.notes, cat?.label, ledgerText, yearText,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  /* Every word has to appear, but they don't have to appear together. The whole
     query used to be matched as one run of characters, so "front door" found
     nothing: the section is called Doors and the side is Front Left, and those
     two facts live in different fields. Same for "honda door" and "toyota
     silver". Words are what people type; a phrase spanning two fields is not
     something they can be expected to know not to type. */
  return q
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
};

/* ======================= DASHBOARD ======================= */
export function DashboardTab({ items, notifications, categories, user, onNav, onOpenLedger, admin = false }) {
  const shops = useDirectory();
  const totalItems = items.length;
  const totalQty = items.reduce((s, i) => s + Number(i.qty || 0), 0);
  const lowStock = items.filter(isLowStock);
  const outOfStock = items.filter(isOutOfStock).length;

  // Live list of shop staff (names) for the team panel. Admin-only, so we
  // don't even fetch it for regular staff.
  const [staff, setStaff] = useState([]);
  const [teamOpen, setTeamOpen] = useState(false);
  useEffect(() => {
    if (!admin) { setStaff([]); return; }
    let alive = true;
    api.fetchProfiles().then((p) => { if (alive) setStaff(p); }).catch(() => {});
    const unsub = api.subscribeProfiles
      ? api.subscribeProfiles(() => api.fetchProfiles().then((p) => alive && setStaff(p)).catch(() => {}))
      : null;
    return () => { alive = false; if (unsub) unsub(); };
  }, [admin]);

  // Live directory contacts (admin-typed names + phone numbers). Admin-only.
  const [contacts, setContacts] = useState([]);
  useEffect(() => {
    if (!admin) { setContacts([]); return; }
    let alive = true;
    if (!api.fetchStaffContacts) return;
    api.fetchStaffContacts().then((c) => { if (alive) setContacts(c); }).catch(() => {});
    const unsub = api.subscribeStaffContacts
      ? api.subscribeStaffContacts(() => api.fetchStaffContacts().then((c) => alive && setContacts(c)).catch(() => {}))
      : null;
    return () => { alive = false; if (unsub) unsub(); };
  }, [admin]);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todaySales = notifications.filter((n) => n.type === "sale" && n.ts >= startOfToday.getTime());
  const soldToday = todaySales.reduce((s, n) => s + Number(n.qty || 0), 0);
  const revenueToday = todaySales.reduce((s, n) => s + Number(n.total || 0), 0);

  const byCategory = categories
    .map((c) => ({
      label: c.label,
      color: c.color,
      value: items.filter((i) => i.cat === c.key).reduce((s, i) => s + Number(i.qty || 0), 0),
    }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  // Stock share of the top categories for the donut (rest folded into "Other").
  const donut = useMemo(() => {
    const all = categories
      .map((c) => ({
        label: c.label,
        color: c.color,
        value: items.filter((i) => i.cat === c.key).reduce((s, i) => s + Number(i.qty || 0), 0),
      }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);
    if (all.length <= 6) return all;
    const top = all.slice(0, 5);
    const rest = all.slice(5).reduce((s, d) => s + d.value, 0);
    return [...top, { label: "Other", color: "#9BB7F0", value: rest }];
  }, [items, categories]);

  // Sales trend for last 7 days.
  const trend = useMemo(() => {
    const days = [];
    for (let d = 6; d >= 0; d--) {
      const day = new Date();
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() - d);
      const start = day.getTime();
      const end = start + 86400000;
      const value = notifications
        .filter((n) => n.type === "sale" && n.ts >= start && n.ts < end)
        .reduce((s, n) => s + Number(n.qty || 0), 0);
      days.push({ label: day.toLocaleDateString("en-KE", { weekday: "short" }), value });
    }
    return days;
  }, [notifications]);

  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow={`Welcome, ${user}`} title="Dashboard" />
      <DashboardInsights items={items} notifications={notifications} lowCount={lowStock.length} outCount={outOfStock} onNav={onNav} />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
        {/* These two count different things and used to be labelled as though
            they counted the same one — "Inventory Items" against "Total Stock
            Qty" — so the two figures never matching read as a bug in the
            system. They are one row per part against every piece on the shelf:
            eight headlights are one part and eight pieces. Each card now says
            which it is, and the second says how the first turns into it. */}
        <StatCard
          icon={Boxes}
          label="Different Parts"
          value={totalItems}
          sub="rows in the stock list"
          tone="purple"
          onClick={() => onNav("inventory")}
        />
        {/* An average was the wrong thing to print here. "0.7 pieces each" is
            not a thing that exists — no part holds seven tenths of a bumper —
            and it hid the fact it was actually reporting: an average below 1
            can only mean parts are sitting at zero, because nothing keyed in
            goes below one piece unless it was sold or deducted. So say that
            instead. The gap between the two cards is exactly the finished
            parts plus the pieces stacked on the parts that have several. */}
        <StatCard
          icon={Layers}
          label="Pieces On The Shelf"
          value={totalQty}
          sub={
            !totalItems
              ? "nothing in stock yet"
              : outOfStock
              ? `across ${totalItems} part${totalItems === 1 ? "" : "s"} — ${outOfStock} finished, holding no pieces`
              : totalQty === totalItems
              ? `${totalItems} part${totalItems === 1 ? "" : "s"}, one piece each`
              : `across ${totalItems} part${totalItems === 1 ? "" : "s"} — ${totalQty - totalItems} spare${totalQty - totalItems === 1 ? "" : "s"} beyond one each`
          }
          tone="blue"
          onClick={() => onNav("inventory")}
        />
        <StatCard icon={ShoppingCart} label="Items Sold Today" value={soldToday} tone="green" onClick={() => onNav("sell")} />
        <StatCard icon={DollarSign} label="Today's Sales" value={`KES ${revenueToday.toLocaleString()}`} tone="yellow" onClick={() => onNav("reports")} />
        {/* Straight to Low Stock. It used to open Reports, which meant hunting
            for the panel that this number came from. */}
        <StatCard
          icon={AlertTriangle}
          label={outOfStock ? "Finished / Running Low" : "Running Low"}
          value={lowStock.length}
          sub={
            lowStock.length === 0
              ? "everything in stock"
              : outOfStock
              ? `${outOfStock} finished${lowStock.length > outOfStock ? `, ${lowStock.length - outOfStock} near its level` : ""}`
              : "at their own reorder level"
          }
          tone="red"
          onClick={() => onNav("lowstock")}
        />
        {/* Counts parts, not feed entries - a bulk summary stands for many. */}
        {admin && (
          <StatCard
            icon={Bell}
            label="Total Activity"
            value={notifications.reduce((s, n) => s + api.notifWeight(n), 0)}
            tone="purple"
            onClick={() => onNav("notify")}
          />
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3 text-sm font-bold uppercase tracking-wide">
            <Package size={15} className="text-[#7C5CD6]" /> Stock Share
          </div>
          <DonutChart data={donut} />
        </div>
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3 text-sm font-bold uppercase tracking-wide">
            <Layers size={15} className="text-[#2563EB]" /> Stock by Category
          </div>
          <BarChart data={byCategory} />
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
        <div className="flex items-center gap-2 mb-3 text-sm font-bold uppercase tracking-wide">
          <TrendingUp size={15} className="text-[#15926A]" /> Sales Trend (7 days)
        </div>
        <TrendChart points={trend} />
      </div>

      {/* Team + shops. The team list is admin-only; shop contacts are for everyone. */}
      <div className={`grid gap-4 mb-4 ${admin ? "lg:grid-cols-2" : ""}`}>
        {admin && (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4">
          {/* Collapsed by default — the list can get long, and it's rarely
              what an admin opened the dashboard to see. */}
          <button
            onClick={() => setTeamOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left"
          >
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
              <UserCheck size={15} className="text-[#2563EB]" /> Shop Team ({staff.length})
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wide text-[#7C5CD6] bg-[#7C5CD622] rounded px-1.5 py-0.5">
                Admin only
              </span>
              <ChevronRight
                size={16}
                className={`text-[#5A6472] transition-transform ${teamOpen ? "rotate-90" : ""}`}
              />
            </div>
          </button>

          {!teamOpen && (
            <div className="text-[11px] text-[#5A6472] mt-2">
              Tap to see the {staff.length === 1 ? "person" : `${staff.length} people`} on the team.
            </div>
          )}

          {teamOpen && (
            staff.length === 0 ? (
              <div className="text-[#5A6472] text-sm italic mt-3">No staff loaded yet.</div>
            ) : (
              <div className="space-y-2 mt-3">
                {staff.map((s) => {
                  let hue = 0;
                  for (const ch of s.name) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
                  return (
                    <div key={s.id} className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0" style={{ backgroundColor: `hsl(${hue} 55% 45%)` }}>
                        {(s.name || "?").charAt(0).toUpperCase()}
                      </span>
                      <span className="flex-1 min-w-0 text-sm text-[#1B2430] truncate">{s.name}</span>
                      {!s.approved && (
                        <span className="text-[10px] font-bold uppercase text-[#DC3B2E] bg-[#DC3B2E22] rounded px-1.5 py-0.5">Pending</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>
        )}

        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3 text-sm font-bold uppercase tracking-wide">
            <MapPin size={15} className="text-[#DC3B2E]" /> Shops &amp; Contacts
          </div>
          <div className="space-y-2">
            {shops.map((s) => (
              <div key={s.id || s.name} className="flex items-center gap-2 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-2.5">
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{s.name}</div>
                  <div className="text-[11px] text-[#5A6472] font-mono truncate">{s.display}</div>
                </div>
                <a href={`tel:+${s.wa}`} className="p-1.5 rounded-md bg-[#2563EB22] text-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-colors shrink-0" title={`Call ${s.name}`}>
                  <Phone size={14} />
                </a>
                <a href={`https://wa.me/${s.wa}`} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-md bg-[#15926A22] text-[#15926A] hover:bg-[#15926A] hover:text-white transition-colors shrink-0" title={`WhatsApp ${s.name}`}>
                  <MessageCircle size={14} />
                </a>
              </div>
            ))}
          </div>
          {admin && (
            <button onClick={() => onNav("settings")} className="text-xs text-[#2563EB] font-semibold mt-3">
              Full staff directory →
            </button>
          )}
        </div>
      </div>

      {/* Team directory — the contacts an admin typed in. Admin-only. */}
      {admin && (
      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
            <Phone size={15} className="text-[#15926A]" /> Team Directory ({contacts.length})
          </div>
          <button onClick={() => onNav("settings")} className="text-xs text-[#2563EB] font-semibold">
            Manage →
          </button>
        </div>
        {contacts.length === 0 ? (
          <div className="text-[#5A6472] text-sm italic">
            No contacts yet — add staff numbers in Settings → Staff Directory.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-2">
            {contacts.map((p) => (
              <div key={p.id} className="flex items-center gap-2 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-2.5">
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{p.name}</div>
                  <div className="text-[11px] text-[#5A6472] truncate">
                    {p.role ? `${p.role} · ` : ""}<span className="font-mono text-[#1B2430]">{p.phone}</span>
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-[#2563EB]">{p.dept}</div>
                </div>
                <a href={`tel:+${p.wa}`} className="p-1.5 rounded-md bg-[#2563EB22] text-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-colors shrink-0" title={`Call ${p.name}`}>
                  <Phone size={14} />
                </a>
                <a href={`https://wa.me/${p.wa}`} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-md bg-[#15926A22] text-[#15926A] hover:bg-[#15926A] hover:text-white transition-colors shrink-0" title={`WhatsApp ${p.name}`}>
                  <MessageCircle size={14} />
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Recent Activity used to sit here. It is in Reports now — the Dashboard
          is the shop's figures at a glance, and a record of who did what is a
          report. This is the way to it, so an admin who came here looking for it
          is not left hunting. */}
      {admin && (
        <button
          onClick={() => onNav("reports")}
          className="w-full bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 flex items-center gap-3 text-left hover:border-[#2563EB] transition-colors"
        >
          <Bell size={17} className="text-[#2563EB] shrink-0" />
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-bold uppercase tracking-wide">Recent Activity</span>
            <span className="block text-xs text-[#5A6472] leading-snug mt-0.5">
              Who sold, added or adjusted what — now at the foot of Reports.
            </span>
          </span>
          <ChevronRight size={18} className="text-[#5A6472] shrink-0" />
        </button>
      )}

      {/* The instruction box used to sit here. It lives in Staff Feed now, next
          to the team's own chat, because that is where somebody goes to ask
          something — the home screen is for reading figures, not typing. */}
    </div>
  );
}

/* ======================= SEARCH ======================= */

/* Long-press (press-and-hold) detection that works on phone and desktop.
   Returns props to spread on an element; after ~500ms of holding it fires
   onLongPress and suppresses the click that would otherwise follow. */
function useLongPress(onLongPress, ms = 500) {
  const timer = React.useRef(null);
  const fired = React.useRef(false);

  const start = () => {
    fired.current = false;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { fired.current = true; onLongPress(); }, ms);
  };
  const cancel = () => clearTimeout(timer.current);

  React.useEffect(() => () => clearTimeout(timer.current), []);

  return {
    onTouchStart: start,
    onTouchEnd: cancel,
    onTouchMove: cancel,
    onTouchCancel: cancel,
    onMouseDown: (e) => { if (e.button === 0) start(); },
    onMouseUp: cancel,
    onMouseLeave: cancel,
    // Stop the browser's own text-selection / context menu on a long hold.
    onContextMenu: (e) => { e.preventDefault(); if (!fired.current) { cancel(); fired.current = true; onLongPress(); } },
    onClickCapture: (e) => { if (fired.current) { e.preventDefault(); e.stopPropagation(); fired.current = false; } },
  };
}

/* ======================= WHERE DID IT GO? =======================
   Deleting a part used to ask "are you sure?" and record nothing but a
   name. The head office's real question is where the stock went, so this
   sheet asks it: sold, given to a credit customer, moved to another
   shop, damaged - and then who has it now and who carried it there.

   Nothing is deleted until Confirm is pressed. */
export function DeleteItemSheet({ item, onClose, onConfirm, preset = null }) {
  const shops = useDirectory();
  // `preset` arrives from Find duplicates: the reason is already known.
  const [disposal, setDisposal] = useState(preset?.disposal || "");
  const [takenBy, setTakenBy] = useState(preset?.takenBy || "");
  const [logistics, setLogistics] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const chosen = api.DISPOSALS.find((d) => d.key === disposal);

  /* No reason asked: the part is deleted and the record simply has no "where it went". It is
     still filed in Deleted parts, so nothing is lost and it can be put back. */
  const goWithoutReason = async () => {
    setBusy(true);
    setErr("");
    try {
      await onConfirm({});
      onClose();
    } catch (e) {
      setErr(e.message || "Couldn't remove that part.");
      setBusy(false);
    }
  };

  const go = async () => {
    if (!disposal) { setErr("Please say where the stock went."); return; }
    if (!takenBy.trim()) { setErr(chosen.asks); return; }
    setBusy(true);
    setErr("");
    try {
      await onConfirm({
        disposal,
        takenBy: takenBy.trim(),
        logistics: logistics.trim(),
        reason: reason.trim(),
      });
      onClose();
    } catch (e) {
      setErr(e.message || "Couldn't remove that part.");
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={busy ? undefined : onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl bp-pop max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-[#DEE3E9]">
          <div className="text-[#DC3B2E] text-[11px] font-bold tracking-[0.2em] uppercase mb-1">
            Removing stock
          </div>
          <div className="font-bold text-[#1B2430] leading-snug">{item.name || item.code}</div>
          <div className="text-[11px] text-[#5A6472] font-mono mt-0.5">{item.code}</div>
          <div className="text-[11px] text-[#5A6472] mt-0.5">{item.qty} in stock right now</div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#5A6472] mb-3 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3">
            This takes the part off the shelf list. It is kept in <b>Deleted parts</b> (Inventory), so it can
            be put back at any time. Say where the stock went below — or delete it without giving a reason.
          </div>

          <Field label="Where did the stock go?">
            <div className="grid grid-cols-1 gap-1.5">
              {api.DISPOSALS.map((d) => {
                const on = disposal === d.key;
                return (
                  <button
                    key={d.key}
                    onClick={() => { setDisposal(d.key); setErr(""); }}
                    className={`text-left text-sm rounded-md border px-3 py-2.5 font-medium transition-colors ${
                      on
                        ? "border-[#2563EB] bg-[#2563EB0F] text-[#2563EB]"
                        : "border-[#DEE3E9] text-[#5A6472] hover:border-[#C2CAD3]"
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </Field>

          {chosen && (
            <>
              <Field label={chosen.asks}>
                <input
                  autoFocus
                  value={takenBy}
                  onChange={(e) => setTakenBy(e.target.value)}
                  placeholder={
                    disposal === "branch"
                      ? "Jeyden Auto Spares"
                      : disposal === "credit"
                      ? "Mwangi Motors"
                      : "Name"
                  }
                  className={inputCls}
                  list={disposal === "branch" ? "shop-list" : undefined}
                />
                {disposal === "branch" && (
                  <datalist id="shop-list">
                    {shops.map((s) => <option key={s.id || s.name} value={s.name} />)}
                  </datalist>
                )}
              </Field>

              <Field
                label="Who carried it? (logistics) — optional"
                hint="The rider, driver or courier — or leave blank if it was collected in person."
              >
                <input
                  value={logistics}
                  onChange={(e) => setLogistics(e.target.value)}
                  placeholder="e.g. Kevin (boda) · Wells Fargo · collected in person"
                  className={inputCls}
                />
              </Field>

              <Field label="Anything else worth recording? — optional">
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                  placeholder="Delivery note number, condition on leaving…"
                  className={inputCls}
                />
              </Field>
            </>
          )}

          {err && (
            <div className="text-[#DC3B2E] text-sm mb-3 flex items-center gap-1.5">
              <AlertTriangle size={14} /> {err}
            </div>
          )}

          <button
            onClick={goWithoutReason}
            disabled={busy}
            className="w-full mb-3 border border-[#DC3B2E] text-[#DC3B2E] rounded-md py-3 font-bold uppercase text-sm tracking-wide flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Trash2 size={16} /> Delete without a reason
          </button>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={busy}
              className="flex-1 border border-[#DEE3E9] rounded-md py-3 font-semibold uppercase text-sm tracking-wide text-[#5A6472] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={go}
              disabled={busy}
              className="flex-1 bg-[#DC3B2E] text-white font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
              {busy ? "Removing…" : "Confirm"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ======================= DELETED PARTS (and Undo) =======================
   Every part ever deleted, newest first - however long ago. Each one was filed with a
   complete copy before it was removed (see api.deleteItem), so Undo puts it back exactly
   as it was: code, details, photos, price and the quantity it had. A part that has been
   put back stays on this list, marked as restored, so the history is complete.

   `onRestore(id)` must throw when it fails; the failure is shown on that row. */
export function DeletedPartsSheet({ onClose, onRestore }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");          // all | deleted | restored
  const [picked, setPicked] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  const [rowErr, setRowErr] = useState({});             // id -> message
  const [note, setNote] = useState("");
  const [shown, setShown] = useState(100);

  const load = async (quiet = false) => {
    if (!quiet) setLoading(true);
    setErr("");
    try {
      setRows(await api.fetchDeletedParts());
    } catch (e) {
      setErr(e.message || "Couldn't load the deleted parts.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const waiting = rows.filter((r) => !r.restoredAt);
  const back = rows.filter((r) => r.restoredAt);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "deleted" && r.restoredAt) return false;
      if (filter === "restored" && !r.restoredAt) return false;
      if (!q) return true;
      return [r.code, r.name, r.deletedBy, r.takenBy, r.reason, api.disposalLabel(r.disposal)]
        .some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [rows, query, filter]);
  const visible = list.slice(0, shown);
  const selectable = list.filter((r) => !r.restoredAt);

  const toggle = (id) =>
    setPicked((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  const restore = async (ids) => {
    if (!ids.length || busy || !onRestore) return;
    setBusy(true);
    setNote("");
    setRowErr({});
    let ok = 0;
    const errs = {};
    for (const id of ids) {
      try { await onRestore(id); ok++; }
      catch (e) { errs[id] = e.message || "Couldn't put that one back."; }
    }
    setRowErr(errs);
    setPicked(new Set());
    if (ok) setNote(`${ok} part${ok !== 1 ? "s" : ""} put back on the stock list.`);
    await load(true);
    setBusy(false);
  };

  const chip = (id, label) => (
    <button
      key={id}
      onClick={() => { setFilter(id); setShown(100); }}
      className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap border ${
        filter === id ? "bg-[#2563EB] text-[#F3F5F8] border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl bp-pop max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-[#DEE3E9] flex items-start justify-between gap-3">
          <div>
            <div className="text-[#2563EB] text-[11px] font-bold tracking-[0.2em] uppercase mb-1">Inventory</div>
            <div className="font-bold text-[#1B2430] text-lg uppercase tracking-wide">Deleted parts</div>
            <div className="text-[11px] text-[#5A6472] mt-0.5">
              {rows.length} ever deleted · {waiting.length} can be put back · {back.length} put back already
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-[#5A6472]" aria-label="Close"><X size={18} /></button>
        </div>

        <div className="p-4 pb-2 space-y-3">
          <SearchBox value={query} onChange={(v) => { setQuery(v); setShown(100); }} placeholder="Code, name, or who deleted it…" />
          <div className="flex gap-2 overflow-x-auto">
            {chip("all", `All (${rows.length})`)}
            {chip("deleted", `Deleted (${waiting.length})`)}
            {chip("restored", `Put back (${back.length})`)}
            {onRestore && selectable.length > 0 && (
              <button
                onClick={() => setPicked(picked.size === selectable.length ? new Set() : new Set(selectable.map((r) => r.id)))}
                className="ml-auto shrink-0 px-3 py-1.5 rounded-md text-xs font-bold border border-[#DEE3E9] text-[#2563EB]"
              >
                {picked.size === selectable.length ? "Clear" : "Select all"}
              </button>
            )}
          </div>
        </div>

        <div className="px-4 pb-4 overflow-y-auto flex-1 space-y-2">
          {note && (
            <div className="bg-[#E7F6F0] border border-[#15926A] text-[#0F6B4D] rounded-md p-2.5 text-xs flex items-start gap-2">
              <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> {note}
            </div>
          )}
          {loading && <div className="text-[#5A6472] text-sm py-8 text-center">Loading…</div>}
          {err && (
            <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 text-sm flex items-start gap-2">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {err}
            </div>
          )}
          {!loading && !err && list.length === 0 && (
            <div className="text-[#5A6472] text-sm py-8 text-center italic">
              {rows.length === 0
                ? "Nothing has been deleted yet. Parts deleted from now on will be listed here."
                : "No deleted part matches that."}
            </div>
          )}

          {visible.map((r) => (
            <div
              key={r.id}
              className={`border rounded-md p-3 ${r.restoredAt ? "border-[#15926A55] bg-[#E7F6F055]" : "border-[#DEE3E9] bg-white"}`}
            >
              <div className="flex items-start gap-3">
                {onRestore && !r.restoredAt && (
                  <button onClick={() => toggle(r.id)} className="mt-0.5 shrink-0" aria-label={picked.has(r.id) ? "Unselect" : "Select"}>
                    {picked.has(r.id)
                      ? <CheckSquare size={18} className="text-[#2563EB]" />
                      : <Square size={18} className="text-[#5A6472]" />}
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[11px] text-[#2563EB]">{r.code}</div>
                  <div className="font-semibold text-[#1B2430] text-sm leading-snug">{r.name || r.code}</div>
                  <div className="text-[11px] text-[#5A6472] mt-0.5">
                    {r.qty} in stock when deleted · deleted {fmtDateTime(r.deletedAt)}
                    {r.deletedBy ? ` by ${r.deletedBy}` : ""}
                  </div>
                  {(r.disposal || r.takenBy || r.reason) && (
                    <div className="text-[11px] text-[#5A6472] mt-0.5">
                      {r.disposal ? api.disposalLabel(r.disposal) : ""}
                      {r.takenBy ? `${r.disposal ? ": " : ""}${r.takenBy}` : ""}
                      {r.reason ? ` · ${r.reason}` : ""}
                    </div>
                  )}
                  {r.restoredAt && (
                    <div className="text-[11px] font-semibold text-[#0F6B4D] mt-1">
                      Put back {fmtDateTime(r.restoredAt)}{r.restoredBy ? ` by ${r.restoredBy}` : ""}
                    </div>
                  )}
                  {rowErr[r.id] && (
                    <div className="mt-1.5 text-[11px] text-[#DC3B2E] flex items-start gap-1.5">
                      <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {rowErr[r.id]}
                    </div>
                  )}
                </div>
                {onRestore && !r.restoredAt && (
                  <button
                    onClick={() => restore([r.id])}
                    disabled={busy}
                    className="shrink-0 flex items-center gap-1.5 border border-[#15926A] text-[#0F6B4D] rounded-md px-3 py-2 text-[11px] font-bold uppercase tracking-wide disabled:opacity-50"
                  >
                    <RotateCcw size={13} /> Undo
                  </button>
                )}
              </div>
            </div>
          ))}

          {list.length > shown && (
            <button
              onClick={() => setShown((n) => n + 100)}
              className="w-full border border-[#DEE3E9] rounded-md py-2.5 text-sm font-semibold text-[#2563EB]"
            >
              Show more ({list.length - shown} more)
            </button>
          )}
        </div>

        {onRestore && picked.size > 0 && (
          <div className="p-3 border-t border-[#DEE3E9]">
            <button
              onClick={() => restore([...picked])}
              disabled={busy}
              className="w-full bg-[#15926A] text-white font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={16} />}
              {busy ? "Putting back…" : `Put back ${picked.size} selected`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* The action sheet shown after a long-press on a search result. */
function ItemActionSheet({ item, categories, onClose, actions }) {
  const cat = categories.find((c) => c.key === item.cat);
  // Each action keeps its own colour; on dark it is brightened just enough
  // for the icon to read against its tinted circle.
  const mode = useThemeMode();
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-sm bg-white rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl bp-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-[#DEE3E9] flex items-start gap-3">
          <span className="w-3 h-3 rounded-full mt-1 shrink-0" style={{ backgroundColor: cat?.color || "#5A6472" }} />
          <div className="min-w-0 flex-1">
            <div className="font-bold text-sm text-[#1B2430] leading-snug">{item.name || item.code}</div>
            <div className="text-[11px] text-[#5A6472] font-mono mt-0.5">{item.code}</div>
            <div className="text-[11px] text-[#5A6472] mt-0.5">
              KSh {Number(item.price).toLocaleString()} · {item.qty} in stock
            </div>
          </div>
          <button onClick={onClose} className="text-[#5A6472] p-1 shrink-0">
            <X size={18} />
          </button>
        </div>

        <div className="p-2">
          {actions.map((a) => (
            <button
              key={a.label}
              onClick={() => { onClose(); a.run(); }}
              disabled={a.disabled}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-md text-left hover:bg-[#EEF2F6] transition-colors disabled:opacity-40"
            >
              <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: readableOnDark(a.color, mode) + "22", color: readableOnDark(a.color, mode) }}>
                <a.icon size={17} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[#1B2430]">{a.label}</span>
                <span className="block text-[11px] text-[#5A6472] leading-tight">
                  {a.disabled ? a.disabledNote || "Not available" : a.desc}
                </span>
              </span>
            </button>
          ))}
        </div>

        <button onClick={onClose} className="w-full py-3 text-sm font-semibold text-[#5A6472] border-t border-[#DEE3E9] hover:bg-[#EEF2F6]">
          Cancel
        </button>
      </div>
    </div>
  );
}

/* A category tile on the picker. Drawn for a heading and for what is inside one,
   so it is one piece — the count under a heading means something different from
   the count under a section, and that difference belongs in one place. */
function CategoryTile({ cat, count, inside = 0, onPick }) {
  return (
    <button
      onClick={onPick}
      className="flex items-center gap-2 bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-3 text-left hover:border-[#2563EB] transition"
    >
      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold text-[#1B2430] truncate">{cat.label}</span>
        <span className="block text-[11px] text-[#5A6472]">
          {count} item(s){inside ? ` · ${inside} inside` : ""}
        </span>
      </span>
      {inside > 0 && <ChevronRight size={15} className="text-[#5A6472] shrink-0" />}
    </button>
  );
}

/* `screen` is what THIS shop calls this screen — { name, eyebrow } — or null at a
   shop that has not renamed it, which is all of them but Quick Jet. See
   src/lib/shopModules.js. The heading has to agree with the menu entry that got you
   here; a page calling itself something the menu does not is how somebody decides
   they have tapped the wrong thing. */
export function SearchTab({ items, categories, onDelete, onPick, user = "", canEdit = false, initialQuery = "", screen = null }) {
  // Step 1: pick a category (or "All"). Step 2: search within it.
  // null = nothing chosen yet (show the category picker first).
  /* Arriving with words already typed — the assistant sending somebody here
     because it wasn't sure what they meant — skips step one and searches
     everything. Making them choose a category first would be asking them to
     narrow a search they haven't seen the results of yet. */
  const [cat, setCat] = useState(initialQuery ? "__all__" : null); // "__all__" | category key | null
  /* A heading that has been opened, before anything inside it is chosen. This is
     the one screen the two-level arrangement exists for: twenty-six tiles is two
     screens of scrolling, and the parts somebody wants are three taps in either
     way — so the first screen shows headings and the second shows what is under
     the one they tapped. */
  const [drill, setDrill] = useState("");
  const [query, setQuery] = useState(initialQuery);
  // The result being long-pressed, if any — drives the action sheet.
  const [held, setHeld] = useState(null);
  // The part being removed — the sheet asks where the stock went first.
  const [removing, setRemoving] = useState(null);
  // Said after a "customer asked for it, we had none" is logged from here.
  const [loggedNote, setLoggedNote] = useState("");

  /* A customer asked for something the shop does not hold: write it into Customer
     Requests in one tap, so the "most asked, never in stock" list builds itself
     instead of depending on somebody remembering to type it up later. Asks first -
     it is one tap from a search screen and a mis-tap should not make a record. */
  const logMissed = async (what, car = "") => {
    const ok = await askConfirm({
      title: "Log a customer request?",
      message: `Record that a customer asked for "${what}"${car ? ` (${car})` : ""} and the shop did not have it.`,
      confirmLabel: "Log it",
      cancelLabel: "Not now",
    });
    if (!ok) return;
    try {
      await api.addCustomerRequest({ text: what, outcome: "none", car }, user);
      setLoggedNote(`Logged: ${what}. It is in Customer Requests.`);
    } catch (e) {
      showError({ title: "Couldn't log the request", message: e?.message || String(e) });
    }
  };

  // How many items sit in each category, for the picker counts.
  const counts = useMemo(() => {
    const m = {};
    for (const it of items) m[it.cat] = (m[it.cat] || 0) + 1;
    return m;
  }, [items]);

  /* A heading's own count plus everything inside it. A heading created purely to
     group two others holds no parts of its own, and a tile reading "0 item(s)"
     with thirty-eight parts one tap below it looks like an empty shelf. */
  const totalFor = (key) =>
    categoryScope(categories, key).reduce((n, k) => n + (counts[k] || 0), 0);

  const results = useMemo(() => {
    let base = items;
    if (cat && cat !== "__all__") {
      // Itself and anything inside it: no part is ever coded with a heading's
      // prefix, so filtering on the heading alone would show nothing.
      const scope = categoryScope(categories, cat);
      base = items.filter((i) => scope.includes(i.cat));
    }
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((i) => matchesQuery(i, categories.find((c) => c.key === i.cat), q));
  }, [items, categories, cat, query]);

  /* ---------- Step 1: choose a category ---------- */
  if (cat === null) {
    return (
      <div className="bp-fade-up">
        <SectionTitle eyebrow={screen?.eyebrow || "Find a part"} title={screen?.name || "Search Inventory"} />
        <div className="text-[#5A6472] text-sm mb-4">
          Choose a category to search in — or search across everything.
        </div>

        {drill ? (
          <>
            <button
              onClick={() => setDrill("")}
              className="flex items-center gap-1 text-[#2563EB] font-semibold text-sm hover:underline mb-3"
            >
              <ArrowLeft size={16} /> All categories
            </button>

            <button
              onClick={() => { setCat(drill); setQuery(""); }}
              className="w-full flex items-center gap-3 bg-[#2563EB] text-white rounded-lg p-4 mb-3 font-semibold hover:brightness-110 transition"
            >
              <Search size={18} />
              <span className="flex-1 text-left">
                Everything in {categories.find((c) => c.key === drill)?.label || drill}
              </span>
              <span className="text-xs opacity-80">{totalFor(drill)} item(s)</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              {childrenOf(categories, drill).map((c) => (
                <CategoryTile
                  key={c.key}
                  cat={c}
                  count={counts[c.key] || 0}
                  onPick={() => { setCat(c.key); setQuery(""); }}
                />
              ))}
            </div>
          </>
        ) : (
          <>
            <button
              onClick={() => { setCat("__all__"); setQuery(""); }}
              className="w-full flex items-center gap-3 bg-[#2563EB] text-white rounded-lg p-4 mb-3 font-semibold hover:brightness-110 transition"
            >
              <Search size={18} />
              <span className="flex-1 text-left">Search all categories</span>
              <span className="text-xs opacity-80">{items.length} item(s)</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              {categoryTree(categories).map((c) => (
                <CategoryTile
                  key={c.key}
                  cat={c}
                  count={c.children.length ? totalFor(c.key) : counts[c.key] || 0}
                  inside={c.children.length}
                  onPick={() =>
                    c.children.length
                      ? setDrill(c.key)
                      : (setCat(c.key), setQuery(""))
                  }
                />
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  /* ---------- Step 2: search within the chosen category ---------- */
  const chosen = cat === "__all__" ? null : categories.find((c) => c.key === cat);
  return (
    <div className="bp-fade-up">
      <SectionTitle
        eyebrow="Find a part"
        title={chosen ? categoryPath(categories, chosen.key) : "Search — all categories"}
      />

      <button
        onClick={() => { setCat(null); setDrill(chosen?.parent || ""); setQuery(""); }}
        className="flex items-center gap-1 text-[#2563EB] font-semibold text-sm hover:underline mb-4"
      >
        <ArrowLeft size={16} /> Change category
      </button>

      <div className="relative mb-4">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5A6472]" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={chosen ? `Search ${chosen.label}…` : "e.g. Toyota Axela 2018 Front Bumper, or FBM-MZD..."}
          className="w-full bg-[#FFFFFF] border border-[#DEE3E9] rounded-md pl-10 pr-9 py-3 text-[#1B2430] placeholder-[#5A6472] outline-none focus:border-[#2563EB]"
        />
        {query && (
          <button onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A6472]">
            <X size={16} />
          </button>
        )}
      </div>
      <div className="flex items-center justify-between mb-2 gap-2">
        <div className="text-[#5A6472] text-xs">
          {results.length} result{results.length !== 1 ? "s" : ""}
        </div>
        {results.length > 0 && (
          <div className="text-[#5A6472] text-[11px] italic">Press and hold a part for options</div>
        )}
      </div>
      {loggedNote && (
        <div className="mb-3 text-xs text-[#0F6B4D] bg-[#EEF7F3] border border-[#BFE3D3] rounded-md px-3 py-2 flex items-center justify-between gap-2">
          <span>{loggedNote}</span>
          <button type="button" onClick={() => setLoggedNote("")} className="text-[#0F6B4D]"><X size={13} /></button>
        </div>
      )}
      {query.trim() && results.length > 0 && (
        <CarStockSummary rows={results} allItems={items} categories={categories} onPick={setHeld} onMissing={logMissed} />
      )}
      <div className="space-y-2">
        {results.map((it) => (
          <SearchResultRow
            key={it.code}
            item={it}
            categories={categories}
            onDelete={onDelete ? setRemoving : undefined}
            onHold={() => setHeld(it)}
          />
        ))}
        {results.length === 0 && (
          <div className="text-[#5A6472] text-sm py-8 text-center">
            No part matches that search.
            {query.trim() && (
              <button
                type="button"
                onClick={() => logMissed(query.trim())}
                className="block mx-auto mt-3 text-[#2563EB] font-semibold text-xs border border-[#DEE3E9] rounded px-3 py-1.5"
              >
                A customer asked for this — log it as a request
              </button>
            )}
          </div>
        )}
      </div>

      {held && (
        <ItemActionSheet
          item={held}
          categories={categories}
          onClose={() => setHeld(null)}
          actions={[
            {
              label: "Sell this part",
              desc: "Record a sale — opens Sales with this part ready.",
              icon: ShoppingCart,
              color: "#15926A",
              disabled: held.qty === 0,
              disabledNote: "Out of stock — add stock first.",
              run: () => onPick?.("sell", held),
            },
            {
              label: "Add to a quotation",
              desc: "Open Quotation with this part as the first line.",
              icon: FileText,
              /* Inline, so index.css cannot re-point it — asked for directly. */
              color: shopAccent(),
              run: () => onPick?.("quote", held),
            },
            {
              label: "Edit this part",
              desc: "Change the name, price, vehicle and other details.",
              icon: Pencil,
              color: "#7C5CD6",
              disabled: !canEdit,
              disabledNote: "Admin only — ask the admin to grant Edit parts.",
              run: () => onPick?.("edit", held),
            },
            {
              label: "Add information",
              desc: "Add notes, photos, location or supplier to this part.",
              icon: ImagePlus,
              color: "#B45309",
              disabled: !canEdit,
              disabledNote: "Admin only — ask the admin to grant Edit parts.",
              run: () => onPick?.("info", held),
            },
            {
              label: "Add new stock",
              desc: "Increase the quantity held for this part.",
              icon: PackagePlus,
              color: "#0E7490",
              run: () => onPick?.("stock", held),
            },
            {
              label: "View its history",
              desc: "Every add, sale and adjustment for this part.",
              icon: Layers,
              color: "#5A6472",
              run: () => onPick?.("ledger", held),
            },
          ]}
        />
      )}

      {removing && (
        <DeleteItemSheet
          item={removing}
          onClose={() => setRemoving(null)}
          onConfirm={(info) => onDelete(removing.code, info)}
        />
      )}
    </div>
  );
}

/* ======================= WHAT THE SHOP HOLDS FOR A CAR =======================
   Above the search results: one card per exact car (same make, model and years),
   with every section under it and every position counted - "Doors: Front Left 1,
   Front Right 2, Rear Left 0, Rear Right 1". It reads the same rows the result
   cards below it are made from, so the two can never disagree. Only drawn when
   somebody has typed something, so the plain category screen stays as it was. */
function CarStockSummary({ rows, allItems = [], categories, onPick, onMissing }) {
  const [openKey, setOpenKey] = useState("");
  // Which position's parts are listed under its section (when it is several parts).
  const [listed, setListed] = useState("");
  const cars = useMemo(() => summarizeByCar(rows, categories), [rows, categories]);
  if (!cars.length) return null;
  const MAX = 4;
  const shown = cars.slice(0, MAX);

  /* Send what is in stock to a customer. The phone's own share sheet when it has
     one (WhatsApp, SMS, anything), otherwise straight into WhatsApp. */
  const send = async (car, fits) => {
    const text = shareText(car, fits, SHOP_INFO?.branch?.name || "");
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
    } catch (e) {
      if (e?.name === "AbortError") return;   // they closed the sheet - not an error
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };

  /* One chip. One part behind it opens that part's options straight away; several
     (a silver door and a black one) list them first so the right one is chosen. */
  const Chip = ({ p, id, sec, car }) => {
    const live = p.qty > 0;
    /* A position the shop has none of is still tappable: that is the moment a
       customer has just asked for it, and it logs the request. */
    const missable = !live && onMissing && POSITIONED_CATS.includes(sec.cat);
    return (
      <button
        type="button"
        disabled={live ? !onPick : !missable}
        title={missable ? "None in stock - tap to log that a customer asked for it" : undefined}
        onClick={() => {
          if (!live) {
            onMissing(
              `${p.side} ${sec.label}`,
              [car.brand, car.model, car.years].filter(Boolean).join(" ")
            );
            return;
          }
          p.items.length === 1 ? onPick(p.items[0]) : setListed(listed === id ? "" : id);
        }}
        className={`text-[11px] rounded px-2 py-1 border ${
          live
            ? "bg-[#EEF7F3] border-[#BFE3D3] text-[#0F6B4D] active:brightness-95"
            : "bg-[#F6F7F9] border-dashed border-[#CBD1D8] text-[#8A93A0]"
        }`}
      >
        {p.side ? `${p.side}: ` : ""}<span className="font-bold">{p.qty}</span>
        {p.items.length > 1 && <span className="opacity-70"> · {p.items.length} parts</span>}
      </button>
    );
  };

  const Section = ({ sec, car }) => (
    <div>
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-xs font-bold text-[#1B2430]">{sec.label}</span>
        <span className="text-[11px] text-[#5A6472]">{sec.total} in all</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {positionsToShow(sec).map((p) => (
          <Chip key={p.side || "none"} p={p} sec={sec} car={car} id={`${car.key}|${sec.cat}|${p.side}`} />
        ))}
      </div>
      {(() => {
        const spots = gridPositionsFor(sec.cat);
        if (!spots) return null;
        const four = positionsToShow(sec).filter((p) => spots.includes(p.side));
        const missing = four.filter((p) => p.qty === 0).map((p) => p.side);
        if (!missing.length || missing.length === four.length) return null;
        return (
          <div className="text-[11px] text-[#B45309] mt-1.5">
            Missing: {missing.join(", ")}
          </div>
        );
      })()}
      {positionsToShow(sec).map((p) => {
        const id = `${car.key}|${sec.cat}|${p.side}`;
        return listed === id && p.items.length > 1 ? (
          <div key={id} className="mt-1.5 rounded border border-[#DEE3E9] divide-y divide-[#EEF2F6]">
            {p.items.map((it) => (
              <button
                key={it.code}
                type="button"
                onClick={() => onPick?.(it)}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[11px] text-[#1B2430]"
              >
                <span className="font-mono text-[#2563EB]">{it.code}</span>
                <span className="flex-1 text-[#5A6472] truncate">
                  {[it.color, it.condition].filter(Boolean).join(" · ")}
                </span>
                <span className="font-bold">{it.qty}</span>
              </button>
            ))}
          </div>
        ) : null;
      })}
    </div>
  );

  return (
    <div className="mb-4 space-y-2">
      {shown.map((car) => {
        const open = openKey === car.key || cars.length === 1;
        const fits = open ? fitsFor(car, allItems.length ? allItems : rows, categories) : { covers: [], overlaps: [] };
        return (
          <div key={car.key} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg overflow-hidden">
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => setOpenKey(open && cars.length > 1 ? "" : car.key)}
                className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2.5 text-left"
              >
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-[#1B2430] text-sm truncate">
                    {[car.brand, car.model].filter(Boolean).join(" ") || "Car not named"}
                    {car.years ? ` · ${car.years}` : " · year not recorded"}
                  </span>
                  <span className="block text-[11px] text-[#5A6472]">
                    {car.total} piece{car.total !== 1 ? "s" : ""} in {car.sections.length} section{car.sections.length !== 1 ? "s" : ""}
                  </span>
                </span>
                {cars.length > 1 && <ChevronRight size={15} className={`text-[#5A6472] transition ${open ? "rotate-90" : ""}`} />}
              </button>
              {open && (
                <button
                  type="button"
                  onClick={() => send(car, fits)}
                  title="Send what is in stock for this car"
                  className="shrink-0 mr-2 flex items-center gap-1 text-[11px] font-semibold text-[#15926A] border border-[#BFE3D3] rounded px-2 py-1"
                >
                  <Send size={12} /> Share
                </button>
              )}
            </div>
            {open && (
              <div className="px-3 pb-3 space-y-2.5 border-t border-[#EEF2F6] pt-2.5">
                {car.sections.map((sec) => <Section key={sec.cat} sec={sec} car={car} />)}

                {fits.covers.map((c) => (
                  <div key={c.key} className="rounded-md bg-[#F3F7FE] border border-[#D5E2FA] p-2.5 space-y-2">
                    <div className="text-[11px] font-semibold text-[#1D4ED8]">
                      Also fits — listed as {c.years}
                    </div>
                    {c.sections.map((sec) => <Section key={sec.cat} sec={sec} car={c} />)}
                  </div>
                ))}
                {fits.overlaps.map((c) => (
                  <div key={c.key} className="rounded-md bg-[#FFF8EC] border border-[#F3DDB0] p-2.5 space-y-2">
                    <div className="text-[11px] font-semibold text-[#B45309]">
                      May fit — listed as {c.years}, only part of it covers {car.years}. Check before selling.
                    </div>
                    {c.sections.map((sec) => <Section key={sec.cat} sec={sec} car={c} />)}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {cars.length > MAX && (
        <div className="text-[11px] text-[#5A6472] italic">
          {cars.length - MAX} more car{cars.length - MAX !== 1 ? "s" : ""} match — add the model or year to narrow it down.
        </div>
      )}
    </div>
  );
}

/* One search result — a normal card that opens the action sheet when held. */
function SearchResultRow({ item, categories, onDelete, onHold }) {
  const press = useLongPress(onHold);
  return (
    <div {...press} className="select-none" style={{ WebkitTouchCallout: "none" }}>
      <ItemCard item={item} categories={categories} onDelete={onDelete} />
    </div>
  );
}

/* ======================= INVENTORY ======================= */
export function InventoryTab({ items, categories, onDelete, onOpenLedger, canEdit = false, onBulkDelete, onBulkAddStock, onRestoreDeleted, screen = null }) {
  // The list of everything ever deleted, with Undo (see DeletedPartsSheet).
  const [showDeleted, setShowDeleted] = useState(false);
  // Two-level view: pick a category first, then see that section's list.
  const [openCat, setOpenCat] = useState(null);
  // Multi-select mode: a Set of selected item codes within the open section.
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  /* "Find duplicates": the section narrowed to parts that look like copies of
     another part, with the later copies already ticked. See lib/duplicates.js. */
  const [dupMode, setDupMode] = useState(false);
  // The part being removed, or a list of them — the sheet asks where the
  // stock went before anything is deleted.
  const [removing, setRemoving] = useState(null);
  /* How the section's parts are laid out, and how many are drawn. Compact puts two parts
     across on a phone and up to four on a wide screen; the choice is remembered. Only a
     page of parts is drawn at a time — a section of 800 parts drawn all at once is what
     makes the screen crawl — but search looks through ALL of them, not just the page. */
  const [compact, setCompact] = useState(() => {
    try { return localStorage.getItem("motormate-stock-layout") !== "full"; } catch { return true; }
  });
  const [find, setFind] = useState("");
  const [shown, setShown] = useState(60);
  const setLayout = (c) => {
    setCompact(c);
    try { localStorage.setItem("motormate-stock-layout", c ? "compact" : "full"); } catch { /* private mode */ }
  };

  const grouped = useMemo(() => {
    const map = {};
    for (const c of categories) map[c.key] = [];
    for (const it of items) (map[it.cat] = map[it.cat] || []).push(it);
    return map;
  }, [items, categories]);

  /* Sections the app can't name, but which hold parts anyway.

     This screen only ever drew a tile per known category, so a part filed under
     anything else was invisible here while the dashboard still counted it — which
     is exactly how the parts total stopped matching what Inventory showed, and
     there was nothing on screen to explain the gap. It happens whenever a custom
     section was added in Settings but supabase/part_categories.sql hasn't been
     run on this database, so the section list comes back without it.

     The parts are real and on a shelf, so they get a tile. The three-letter code
     prefix is the only name available, and it beats hiding them. */
  const unnamed = useMemo(() => {
    const known = new Set(categories.map((c) => c.key));
    return Object.keys(grouped)
      .filter((k) => !known.has(k) && (grouped[k] || []).length > 0)
      .sort()
      .map((k) => ({
        key: k,
        label: k ? `Section ${k}` : "No section",
        shelf: "—",
        color: "#6B7480",
        unnamed: true,
      }));
  }, [grouped, categories]);

  // Every tile this screen can show, named or not. Used for the tiles, and for
  // resolving the open section's heading.
  const sections = useMemo(() => [...categories, ...unnamed], [categories, unnamed]);

  const lowCount = (list) =>
    list.filter(isLowStock).length;

  // Leaving a section (or toggling select off) always clears the selection.
  const exitSelect = () => { setSelectMode(false); setSelected(new Set()); setDupMode(false); };
  const openSection = (key) => { setOpenCat(key); exitSelect(); setFind(""); setShown(60); };
  const toggle = (code) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(code) ? next.delete(code) : next.add(code);
      return next;
    });

  /* ---------- Level 2: a single category's item list ---------- */
  if (openCat) {
    const cat = sections.find((c) => c.key === openCat) || {};
    const fullList = grouped[openCat] || [];
    const needle = find.trim().toLowerCase();
    const words = needle ? needle.split(/\s+/) : [];
    const dupGroups = findDuplicateGroups(fullList);
    const dupExtras = dupGroups.reduce((n, g) => n + g.extras.length, 0);
    const keepCodes = new Set(dupGroups.map((g) => g.keep.code));
    const baseList = dupMode ? dupGroups.flatMap((g) => g.all) : fullList;
    const list = words.length
      ? baseList.filter((it) => {
          const hay = [it.code, it.name, it.brand, it.model, it.series, it.side, it.variant,
            it.color, it.condition, it.location, it.supplier, it.yearFrom, it.yearTo]
            .filter((v) => v != null && v !== "").join(" ").toLowerCase();
          return words.every((w) => hay.includes(w));
        })
      : baseList;
    const visible = list.slice(0, shown);
    const dupTag = (it) =>
      !dupMode ? null : keepCodes.has(it.code) ? (
        <span className="absolute top-1 right-1 z-10 text-[9px] font-bold tracking-wide rounded px-1.5 py-0.5 bg-[#15926A] text-white">KEEP</span>
      ) : (
        <span className="absolute top-1 right-1 z-10 text-[9px] font-bold tracking-wide rounded px-1.5 py-0.5 bg-[#DC3B2E] text-white">COPY</span>
      );
    const startDupMode = () => {
      setDupMode(true);
      setSelectMode(true);
      setShown(60);
      setFind("");
      setSelected(new Set(dupGroups.flatMap((g) => g.extras.map((x) => x.code))));
    };
    const allSelected = list.length > 0 && list.every((it) => selected.has(it.code));
    const selCount = selected.size;
    const canBulk = onBulkDelete || onBulkAddStock;

    /* Several parts leaving together - a whole box to another shop, say.
       They share one answer, so ask once and apply it to all of them. */
    const bulkDelete = () => {
      const chosen = list.filter((it) => selected.has(it.code));
      if (!chosen.length) return;
      setRemoving({
        item: {
          code: `${chosen.length} parts`,
          name: `${chosen.length} selected part${chosen.length !== 1 ? "s" : ""}`,
          qty: chosen.reduce((s, it) => s + Number(it.qty || 0), 0),
        },
        codes: chosen.map((it) => it.code),
        // Removing copies from Find duplicates: the reason is already known.
        preset: dupMode
          ? { disposal: "duplicate", takenBy: [...keepCodes].slice(0, 3).join(", ") + (keepCodes.size > 3 ? "…" : "") }
          : null,
      });
    };
    const bulkAdd = async () => {
      const codes = list.filter((it) => selected.has(it.code)).map((it) => it.code);
      if (!codes.length) return;
      const count = codes.length;
      const amount = await askNumber({
        title: `Add stock to ${count} part${count !== 1 ? "s" : ""}`,
        message: "Every selected part gets the same number of units.",
        label: "Units to add to each part",
        initial: 1,
        min: 1,
        max: 9999,
        confirmLabel: "Add stock",
        preview: (n) => `${n} × ${count} part${count !== 1 ? "s" : ""} = ${n * count} units added in total`,
      });
      if (!amount) return; // cancelled
      try {
        await onBulkAddStock?.(codes, amount);
        exitSelect();
      } catch (e) {
        // Selection is kept so nothing has to be re-ticked.
        showError({ title: "Couldn't add the stock", message: e?.message || String(e) });
      }
    };

    return (
      <div className="bp-fade-up">
        <SectionTitle
          eyebrow={`${screen?.name || "Inventory"} · section`}
          title={cat.label || "Section"}
        />
        <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
          <button
            onClick={() => openSection(null)}
            className="flex items-center gap-1 text-[#2563EB] font-semibold text-sm hover:underline"
          >
            <ArrowLeft size={16} /> All categories
          </button>
          {onBulkDelete && !selectMode && dupGroups.length > 0 && (
            <button onClick={startDupMode} className="flex items-center gap-1 text-[#B45309] font-semibold text-sm hover:underline">
              <AlertTriangle size={15} /> Find duplicates ({dupExtras})
            </button>
          )}
          {canBulk && list.length > 0 && (
            selectMode ? (
              <button onClick={exitSelect} className="text-[#5A6472] font-semibold text-sm hover:underline">
                Cancel
              </button>
            ) : (
              <button onClick={() => setSelectMode(true)} className="flex items-center gap-1 text-[#2563EB] font-semibold text-sm hover:underline">
                <CheckSquare size={15} /> Select
              </button>
            )
          )}
        </div>

        <div className="flex items-center gap-2 mb-3 text-[#5A6472] text-xs">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
          <span>Shelf {cat.shelf}</span>
          <span>· {fullList.length} item(s)</span>
          {lowCount(fullList) > 0 && (
            <span className="text-[#DC3B2E] font-semibold">· {lowCount(fullList)} low</span>
          )}
        </div>

        {/* Search inside this section, and the layout switch. */}
        <div className="flex items-center gap-2 mb-3">
          <div className="flex-1 min-w-0">
            <SearchBox
              value={find}
              onChange={(v) => { setFind(v); setShown(60); }}
              placeholder={`Search ${cat.label || "this section"} — code, car, side…`}
            />
          </div>
          <button
            onClick={() => setLayout(!compact)}
            className="shrink-0 text-xs font-semibold text-[#2563EB] border border-[#DEE3E9] rounded-md px-3 py-2.5 hover:border-[#2563EB]"
            title="Switch between the compact grid and the full cards"
          >
            {compact ? "Full cards" : "Compact"}
          </button>
        </div>
        {needle && (
          <div className="mb-2 text-xs text-[#5A6472]">
            {list.length} of {fullList.length} match
          </div>
        )}

        {dupMode && (
          <div className="mb-3 border border-[#E0A400] bg-[#E0A40012] rounded-md p-3 text-xs text-[#5A6472] leading-relaxed">
            <span className="font-semibold text-[#1B2430]">
              {dupExtras} cop{dupExtras === 1 ? "y" : "ies"} found in {dupGroups.length} group{dupGroups.length !== 1 ? "s" : ""}.
            </span>{" "}
            Only parts identical in every detail — car, years, side, condition, colour, quantity,
            price and shelf — are shown together. The same part in a different quantity is real
            stock and is not listed here. The oldest of each is marked <span className="font-bold text-[#15926A]">KEEP</span>;
            the later ones are marked <span className="font-bold text-[#DC3B2E]">COPY</span> and are
            already ticked. Untick any you want to keep, then press Remove. Quantities on a copy are
            not added to the one you keep — add them there first if they are real stock. Removed parts
            can be put back from Deleted parts.
          </div>
        )}

        {/* A section with no name behind it. The parts are fine — it's the
            section list that's missing an entry, and saying so beats leaving
            somebody to wonder what "Section BTL" is. */}
        {cat.unnamed && (
          <div className="mb-3 border border-[#E0A400] bg-[#E0A40012] rounded-md p-3 text-xs text-[#5A6472]">
            <span className="font-semibold text-[#1B2430]">This section has no name yet.</span>{" "}
            The parts below are counted in your totals, but the app doesn't know what
            <span className="font-mono"> {cat.key}</span> stands for. Add it under
            Settings → Categories to give it a name, a shelf and a colour.
          </div>
        )}

        {/* Select-all row while in multi-select mode */}
        {selectMode && list.length > 0 && (
          <button
            onClick={() => setSelected(allSelected ? new Set() : new Set(list.map((it) => it.code)))}
            className="flex items-center gap-2 text-sm font-semibold text-[#2563EB] mb-2"
          >
            {allSelected ? <CheckSquare size={16} /> : <Square size={16} />}
            {allSelected ? "Unselect all" : "Select all"}
          </button>
        )}

        <div className={`${compact ? "grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2" : "space-y-2"} ${selCount ? "pb-20" : ""}`}>
          {list.length === 0 && (
            <div className={`text-[#5A6472] text-sm italic pl-1 ${compact ? "col-span-full" : ""}`}>
              {needle ? "No part in this section matches that." : "No items yet in this section."}
            </div>
          )}
          {visible.map((it, idx) => {
            if (compact) {
              const card = <CompactItemCard item={it} categories={categories} number={idx + 1} />;
              if (selectMode) {
                const on = selected.has(it.code);
                return (
                  <button
                    key={it.code}
                    onClick={() => toggle(it.code)}
                    className={`relative text-left rounded-md transition-colors pointer-events-auto ${on ? "ring-2 ring-[#2563EB] bg-[#2563EB0A]" : ""}`}
                  >
                    <span className="pointer-events-none block h-full">{card}</span>
                    {dupTag(it)}
                  </button>
                );
              }
              return (
                <div key={it.code} className="relative group">
                  <button onClick={() => onOpenLedger?.(it.code)} className="w-full h-full text-left" title="View movement history">
                    {card}
                  </button>
                  {canEdit && onDelete && (
                    <button
                      onClick={() => setRemoving({ item: it, codes: [it.code] })}
                      className="absolute bottom-1 left-2 p-1 rounded bg-[#EEF2F6] text-[#5A6472] hover:text-[#DC3B2E] opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Remove item — record where it went"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              );
            }
            const on = selected.has(it.code);
            // 1…N counting number within this category, for stock-taking.
            const num = (
              <span className="w-7 shrink-0 text-center text-xs font-bold text-[#5A6472] tabular-nums pt-3">
                {idx + 1}
              </span>
            );
            if (selectMode) {
              return (
                <button
                  key={it.code}
                  onClick={() => toggle(it.code)}
                  className={`relative w-full text-left flex items-center gap-2 rounded-md transition-colors ${on ? "ring-2 ring-[#2563EB] bg-[#2563EB0A]" : ""}`}
                >
                  <span className="pl-1 text-[#2563EB] shrink-0">
                    {on ? <CheckSquare size={20} /> : <Square size={20} className="text-[#5A6472]" />}
                  </span>
                  <span className="flex-1 min-w-0 pointer-events-none">
                    <ItemCard item={it} categories={categories} />
                  </span>
                  {dupTag(it)}
                </button>
              );
            }
            return (
              <div key={it.code} className="relative group flex items-start gap-1">
                {num}
                <button onClick={() => onOpenLedger?.(it.code)} className="flex-1 min-w-0 text-left" title="View movement history">
                  <ItemCard item={it} categories={categories} />
                </button>
                {canEdit && onDelete && (
                  <button
                    onClick={() => setRemoving({ item: it, codes: [it.code] })}
                    className="absolute top-2 right-2 p-1.5 rounded bg-[#EEF2F6] text-[#5A6472] hover:text-[#DC3B2E] opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Remove item — record where it went"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {list.length > visible.length && (
          <button
            onClick={() => setShown((n) => n + 60)}
            className="mt-3 w-full text-sm font-semibold text-[#2563EB] border border-[#DEE3E9] rounded-md py-2.5 hover:border-[#2563EB]"
          >
            Show more ({list.length - visible.length} more)
          </button>
        )}

        {/* Floating bulk-action bar (appears when items are selected) */}
        {selectMode && selCount > 0 && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 bg-[#FFFFFF] border border-[#DEE3E9] shadow-lg rounded-full pl-4 pr-2 py-2 bp-pop">
            <span className="text-sm font-semibold text-[#1B2430]">{selCount} selected</span>
            {onBulkAddStock && (
              <button onClick={bulkAdd} className="flex items-center gap-1.5 bg-[#15926A] text-white text-sm font-semibold rounded-full px-3 py-1.5">
                <PackagePlus size={15} /> Add stock
              </button>
            )}
            {onBulkDelete && (
              <button onClick={bulkDelete} className="flex items-center gap-1.5 bg-[#DC3B2E] text-white text-sm font-semibold rounded-full px-3 py-1.5">
                <Trash2 size={15} /> Remove
              </button>
            )}
          </div>
        )}

        {removing && (
          <DeleteItemSheet
            item={removing.item}
            preset={removing.preset}
            onClose={() => setRemoving(null)}
            onConfirm={async (info) => {
              if (removing.codes.length > 1) {
                await onBulkDelete?.(removing.codes, info);
                exitSelect();
              } else {
                await onDelete?.(removing.codes[0], info);
              }
            }}
          />
        )}
      </div>
    );
  }

  /* ---------- Level 1: the category tiles ---------- */
  return (
    <div className="bp-fade-up">
      <SectionTitle
        eyebrow={screen?.eyebrow || "Tap a section to view its parts"}
        title={screen?.name || "Inventory"}
        right={onRestoreDeleted && (
          <button
            onClick={() => setShowDeleted(true)}
            className="flex items-center gap-1.5 border border-[#DEE3E9] text-[#2563EB] rounded-md px-3 py-2 text-xs font-bold uppercase tracking-wide hover:border-[#2563EB]"
          >
            <RotateCcw size={13} /> Deleted parts
          </button>
        )}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {sections.map((cat) => {
          const list = grouped[cat.key] || [];
          const low = lowCount(list);
          const pieces = list.reduce((s, i) => s + Number(i.qty || 0), 0);
          return (
            <button
              key={cat.key}
              onClick={() => openSection(cat.key)}
              className={`text-left bg-[#FFFFFF] border rounded-lg p-4 hover:border-[#2563EB] active:scale-[0.99] transition-all flex items-center gap-3 ${
                cat.unnamed ? "border-[#E0A400]" : "border-[#DEE3E9]"
              }`}
            >
              <span className="w-3 h-10 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
              <div className="flex-1 min-w-0">
                <div className="font-bold uppercase tracking-wide text-sm truncate">{cat.label}</div>
                <div className="text-[#5A6472] text-xs mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>Shelf {cat.shelf}</span>
                  {/* Parts and pieces both, because the dashboard shows both and
                      one number here would look like it disagreed with one there. */}
                  <span>· {list.length} part(s)</span>
                  <span>· {pieces} piece(s)</span>
                  {cat.unnamed && <span className="text-[#E0A400] font-semibold">· unnamed section</span>}
                  {low > 0 && (
                    <span className="text-[#DC3B2E] font-semibold flex items-center gap-0.5">
                      <AlertCircle size={11} /> {low} low
                    </span>
                  )}
                </div>
              </div>
              <ChevronRight size={18} className="text-[#5A6472] shrink-0" />
            </button>
          );
        })}
      </div>

      {/* The totals, spelled out. The dashboard shows two numbers that never
          match each other — parts against pieces — and with no statement of
          which is which that read as the system contradicting itself. Adding up
          the tiles here should give exactly these two figures; if it doesn't,
          something really is wrong and it's worth saying so. */}
      <div className="mt-4 text-xs text-[#5A6472] border-t border-[#DEE3E9] pt-3">
        <span className="font-semibold text-[#1B2430]">{items.length}</span> different part
        {items.length === 1 ? "" : "s"} across{" "}
        <span className="font-semibold text-[#1B2430]">
          {sections.filter((c) => (grouped[c.key] || []).length > 0).length}
        </span>{" "}
        section{sections.filter((c) => (grouped[c.key] || []).length > 0).length === 1 ? "" : "s"},{" "}
        <span className="font-semibold text-[#1B2430]">
          {items.reduce((s, i) => s + Number(i.qty || 0), 0)}
        </span>{" "}
        piece{items.reduce((s, i) => s + Number(i.qty || 0), 0) === 1 ? "" : "s"} on the shelves in
        total. One part can be several pieces — eight headlights of the same kind are one
        part and eight pieces — so these two figures are meant to differ.
      </div>

      {showDeleted && (
        <DeletedPartsSheet onClose={() => setShowDeleted(false)} onRestore={onRestoreDeleted} />
      )}
    </div>
  );
}

/* ======================= LOW STOCK (own module) ======================= */
// A dedicated screen for parts at or below their reorder level, moved off the
// dashboard so it reads like Inventory — its own module in the sidebar.
export function LowStockTab({ items, categories, onOpenLedger }) {
  const [query, setQuery] = useState("");
  /* Which sections to show, and how urgent. A reorder list of everything is a
     list nobody acts on: the person going to buy bumpers wants the bumpers, and
     the owner deciding what to pay for first wants the parts that are actually
     finished. Empty = everything, so the screen still opens on something. */
  const [pickedCats, setPickedCats] = useState([]);
  const [urgency, setUrgency] = useState("all");

  const catLabel = (key) => categories.find((c) => c.key === key)?.label || key;

  // Everything at or below its own reorder level, worst first.
  const allLow = useMemo(
    () =>
      items
        .filter(isLowStock)
        .sort((a, b) => Number(a.qty) - Number(b.qty)),
    [items]
  );

  const lowStock = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allLow.filter((i) => {
      if (pickedCats.length && !pickedCats.includes(i.cat)) return false;
      if (urgency === "out" && Number(i.qty) !== 0) return false;
      if (urgency === "left" && Number(i.qty) === 0) return false;
      if (!q) return true;
      return matchesQuery(i, categories.find((c) => c.key === i.cat), q);
    });
  }, [allLow, categories, pickedCats, urgency, query]);

  // Only sections that actually have something low: pills for empty ones would
  // be a row of dead buttons hiding the two that matter.
  const catPills = useMemo(
    () =>
      categories
        .map((c) => ({ key: c.key, label: c.label, count: allLow.filter((i) => i.cat === c.key).length }))
        .filter((p) => p.count > 0),
    [categories, allLow]
  );
  const outCount = allLow.filter((i) => Number(i.qty) === 0).length;
  const filtering = Boolean(query.trim() || pickedCats.length || urgency !== "all");

  /* The reorder list on paper. This is the one report that leaves the building —
     it goes to the market with whoever is buying — so unlike the customer stock
     list it DOES print the quantity: the whole question being answered is how
     many are left and how many to bring back. */
  const printList = () => {
    const today = new Date().toLocaleDateString("en-KE", { day: "2-digit", month: "long", year: "numeric" });
    const scope = pickedCats.length
      ? pickedCats.map(catLabel).join(" + ")
      : "All sections";
    const urgencyLabel =
      urgency === "out"
        ? "Finished only"
        : urgency === "left"
        ? "Running low (still some left)"
        : "Finished, or at a reorder level set on the part";
    const rows = lowStock
      .map(
        (i, idx) => `<tr>
          <td class="c">${idx + 1}</td>
          <td class="mono">${escapeHtml(i.code)}</td>
          <td>${escapeHtml(i.name || `${i.brand || ""} ${i.model || ""}`)}</td>
          <td>${escapeHtml(catLabel(i.cat))}</td>
          <td>${escapeHtml(i.location || "")}</td>
          <td class="c ${Number(i.qty) === 0 ? "out" : ""}">${Number(i.qty)}</td>
          <td class="c">${reorderLevel(i) || "finished"}</td>
          <td class="c">${shortBy(i) || ""}</td>
          <td class="c"></td>
        </tr>`
      )
      .join("");
    const finishedCount = lowStock.filter((i) => Number(i.qty) === 0).length;
    const runningLow = lowStock.length - finishedCount;
    const shortBy = (i) => {
      const lvl = Number(reorderLevel(i)) || 0;
      return lvl > Number(i.qty) ? lvl - Number(i.qty) : 0;
    };
    const html = `<!doctype html><html><head><meta charset="utf-8">
<title>Reorder List</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color:#1B2430; margin:0; padding:28px; }
  .wrap { max-width: 900px; margin:0 auto; }
  .head { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:3px solid #DC3B2E; padding-bottom:12px; margin-bottom:10px; }
  .brand { font-size:22px; font-weight:800; text-transform:uppercase; letter-spacing:1px; }
  .sub { color:#5A6472; font-size:11px; letter-spacing:2px; text-transform:uppercase; font-weight:700; }
  .doc { text-align:right; }
  .doc .t { font-size:16px; font-weight:800; color:#DC3B2E; text-transform:uppercase; letter-spacing:1px; }
  .doc .m { color:#5A6472; font-size:12px; margin-top:3px; }
  table { width:100%; border-collapse:collapse; margin-top:10px; font-size:12px; }
  th { background:#EEF2F6; text-align:left; padding:7px 8px; font-size:10px; text-transform:uppercase; letter-spacing:.5px; color:#5A6472; border-bottom:1px solid #DEE3E9; }
  td { padding:6px 8px; border-bottom:1px solid #EEF2F6; }
  th.c, td.c { text-align:center; }
  td.mono { font-family: ui-monospace, monospace; color:${shopAccent()}; white-space:nowrap; }
  td.out { color:#DC3B2E; font-weight:800; }
  .empty { color:#5A6472; padding:40px; text-align:center; }
  .foot { margin-top:28px; color:#5A6472; font-size:11px; border-top:1px solid #DEE3E9; padding-top:10px; }
  tr { break-inside: avoid; }
  @media print { body { padding:0; } .wrap { max-width:none; } th { -webkit-print-color-adjust:exact; print-color-adjust:exact; } td.out { -webkit-print-color-adjust:exact; print-color-adjust:exact; } }
  ${docCss("#DC3B2E")}
</style></head>
<body><div class="wrap">
  <div class="head">
    <div><div class="sub">${escapeHtml(SHOP_INFO.eyebrow)}</div><div class="brand">${escapeHtml(SHOP_INFO.branch.name)}</div></div>
    <div class="doc"><div class="t">Reorder List</div><div class="m">${today}</div><div class="m">${lowStock.length} part(s) to buy</div></div>
  </div>
  <div style="color:#5A6472;font-size:11px;margin-bottom:4px">${[SHOP_INFO.branch.location, SHOP_INFO.branch.phone ? "Tel: " + SHOP_INFO.branch.phone : ""].filter(Boolean).map(escapeHtml).join(" · ")}</div>
  ${lowStock.length ? `<div class="chips">
    <div class="chip bad"><div class="k">Finished</div><div class="v" style="color:#DC3B2E">${finishedCount}</div></div>
    <div class="chip"><div class="k">Running low</div><div class="v">${runningLow}</div></div>
    <div class="chip"><div class="k">Parts to buy</div><div class="v">${lowStock.length}</div></div>
  </div>` : ""}
  <div style="font-size:12px;color:#5A6472">${escapeHtml(scope)} · ${escapeHtml(urgencyLabel)}${query.trim() ? ` · matching “${escapeHtml(query.trim())}”` : ""}</div>
  ${lowStock.length
      ? `<table><thead><tr>
      <th class="c">#</th><th>Part No.</th><th>Item</th><th>Section</th><th>Location</th>
      <th class="c">Left</th><th class="c">Reorder at</th><th class="c">Short by</th><th class="c">Bought</th>
    </tr></thead><tbody>${rows}</tbody></table>`
      : `<div class="empty">Nothing is finished, and nothing has reached a reorder level set on it.</div>`}
  ${lowStock.length ? `<table class="sig3"><tr>
    <td><div class="line"></div>Prepared by</td>
    <td><div class="line"></div>Bought by</td>
    <td><div class="line"></div>Checked in by &amp; date</td>
  </tr></table>` : ""}
  <div class="foot">“Left” is what the system held on ${today} — check the shelf before buying. The last column is for writing in how many were actually brought back.</div>
</div>
<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body></html>`;
    openDocument(html);
  };

  return (
    <div className="bp-fade-up">
      <SectionTitle
        eyebrow="Parts to reorder"
        title="Low Stock"
        right={
          <button
            onClick={printList}
            disabled={lowStock.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#DC3B2E] text-[#F3F5F8] text-xs font-bold uppercase tracking-wide disabled:opacity-50"
            title="Print this list to take to the market"
          >
            <Printer size={14} /> Print list
          </button>
        }
      />
      <div className="text-[#5A6472] text-xs mb-3">
        {filtering ? (
          <>
            <span className="font-semibold text-[#1B2430]">{lowStock.length}</span> of {allLow.length}{" "}
            item{allLow.length !== 1 ? "s" : ""} shown.
          </>
        ) : (
          <>
            <span className="text-[#DC3B2E] font-semibold">{outCount} finished</span>
            {allLow.length > outCount ? (
              <>
                , {allLow.length - outCount} at the reorder level set on{" "}
                {allLow.length - outCount === 1 ? "it" : "them"}
              </>
            ) : ""}
            .
          </>
        )}{" "}
        Tap any row to view its history.
      </div>

      {/* What this screen will and won't tell you. Worth stating: it used to
          list nearly every part in the shop, because each one carried a reorder
          level of 3 that nobody had chosen, and a list that long got ignored. */}
      <div className="text-[11px] text-[#5A6472] mb-3">
        A part appears here when it is <span className="font-semibold text-[#1B2430]">finished</span>,
        or when it reaches a <span className="font-semibold text-[#1B2430]">Low-stock at</span> number
        typed on the part itself. One piece on the shelf is full stock for a body part, so it is not
        listed — set that number on a fast mover if you want warning earlier.
      </div>

      {allLow.length > 0 && (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-3 mb-4 space-y-3">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Search code, part, vehicle or shelf…"
          />
          <Pills
            options={[
              { key: "all", label: "Everything", count: allLow.length },
              { key: "out", label: "Finished", count: outCount },
              { key: "left", label: "Running low", count: allLow.length - outCount },
            ]}
            value={urgency}
            onChange={setUrgency}
            size="xs"
          />
          {catPills.length > 1 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#5A6472] mb-1.5">
                Sections — tap as many as you like
              </div>
              <Pills options={catPills} value={pickedCats} onChange={setPickedCats} multi size="xs" />
            </div>
          )}
          {filtering && (
            <button
              onClick={() => { setQuery(""); setPickedCats([]); setUrgency("all"); }}
              className="text-[11px] font-semibold text-[#2563EB]"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {allLow.length > 0 && lowStock.length === 0 && (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-6 text-center">
          <Search size={20} className="text-[#5A6472] mx-auto mb-2" />
          <div className="text-sm text-[#5A6472]">
            Nothing low matches that. {allLow.length} item{allLow.length !== 1 ? "s" : ""} are low in total.
          </div>
        </div>
      )}

      {allLow.length === 0 ? (
        <div className="bg-[#E6F6EF] border border-[#15926A55] rounded-lg p-6 text-center">
          <Check size={22} className="text-[#15926A] mx-auto mb-2" />
          <div className="text-sm font-semibold text-[#15926A]">All good</div>
          <div className="text-xs text-[#5A6472] mt-1">
            Nothing is finished, and nothing has reached a reorder level you set.
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {lowStock.map((i) => (
            <button
              key={i.code}
              onClick={() => onOpenLedger?.(i.code)}
              className="w-full flex items-center gap-3 text-left bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-3 hover:border-[#DC3B2E] transition-colors"
              title="View this item's history"
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: categories.find((c) => c.key === i.cat)?.color || "#DC3B2E" }} />
              <div className="flex-1 min-w-0">
                <div className="font-mono text-xs text-[#2563EB]">{i.code}</div>
                <div className="text-sm text-[#1B2430] truncate">{i.name}</div>
                <div className="text-[10px] text-[#5A6472] uppercase tracking-wide">{catLabel(i.cat)}</div>
              </div>
              <StockBadge item={i} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ======================= PRINT STOCK (PDF by category) ======================= */
// Pick a category (Wings, Side Mirrors, Bumpers…) and print/save a PDF listing
// of every existing item in it. Uses the browser's built-in "Save as PDF".
export function PrintStockTab({ items, categories }) {
  /* Which categories to print, as a set of category keys. A set rather than a
     single choice because the usual ask is a combination - "bumpers and side
     mirrors" - and picking one at a time meant printing twice and stapling.

     Empty set = the whole shop, so the screen opens on something useful
     instead of an empty list and a disabled button. */
  const [picked, setPicked] = useState(() => new Set());
  const groups = useMemo(() => categoryGroups(categories), [categories]);

  const everything = picked.size === 0;
  // The categories to print, always in the shop's own category order so the
  // pages come out the same way however they were tapped.
  const chosenCats = useMemo(
    () => (everything ? categories : categories.filter((c) => picked.has(c.key))),
    [categories, picked, everything]
  );
  const chosenKeys = useMemo(() => chosenCats.map((c) => c.key), [chosenCats]);

  const toggleCat = (key) =>
    setPicked((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  /* A family button adds every kind at once. If the whole family is already on
     it takes them all off again, so the same button undoes what it did. */
  const familyOn = (g) => g.keys.every((k) => picked.has(k));
  const toggleFamily = (g) =>
    setPicked((prev) => {
      const next = new Set(prev);
      const on = g.keys.every((k) => next.has(k));
      for (const k of g.keys) (on ? next.delete(k) : next.add(k));
      return next;
    });
  // Date filter on when the item was ADDED: all | today | week | month | day.
  const [dateMode, setDateMode] = useState("all");
  const [onDay, setOnDay] = useState(""); // yyyy-mm-dd for the "specific day" option

  // Start-of-window timestamp (ms) for the chosen date mode; null = no limit.
  const windowStart = () => {
    if (dateMode === "today") { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
    if (dateMode === "week") return Date.now() - 7 * 86400000;
    if (dateMode === "month") return Date.now() - 30 * 86400000;
    return null;
  };

  // Does an item fall inside the current date filter (by created-at)?
  const inDate = (i) => {
    if (dateMode === "all") return true;
    const t = i.createdAt ? new Date(i.createdAt).getTime() : null;
    if (dateMode === "day") {
      if (!onDay || !t) return false;
      const start = new Date(onDay + "T00:00:00").getTime();
      return t >= start && t < start + 86400000;
    }
    const start = windowStart();
    return t !== null && start !== null && t >= start;
  };

  // Apply BOTH filters (category is handled where used).
  const filtered = useMemo(
    () => items.filter((i) => chosenKeys.includes(i.cat) && inDate(i)),
    [items, chosenKeys, dateMode, onDay]
  );
  const countFor = (key) => items.filter((i) => i.cat === key && inDate(i)).length;
  const countForKeys = (keys) => items.filter((i) => keys.includes(i.cat) && inDate(i)).length;

  /* The paper, block by block, worked out ONCE and used twice: to say how many
     sheets the job comes to and to build the pages themselves. Two copies of
     this is how a screen ends up promising nine pages and printing fifteen.

     Doors and bumpers get a block per end of the car. A car has four doors and
     the first thing anybody needs off the page is which end — "Front" sitting
     inside a Side column a hundred rows down is not something a person finds
     while a customer waits. So the end becomes the heading and the hand stays in
     the column. Anything with no end recorded gets its own block at the bottom,
     named for what it is rather than quietly filed under front. */
  const printBlocks = useMemo(() => {
    const out = [];
    // Numbers sort as numbers and case is ignored: "Fit 2" before "Fit 10", "bmw" with "BMW".
    const abc = (x, y) => String(x ?? "").localeCompare(String(y ?? ""), undefined, { numeric: true, sensitivity: "base" });
    for (const c of chosenCats) {
      const list = filtered
        .filter((i) => i.cat === c.key)
        .sort(
          (a, b) =>
            abc(a.name || `${a.brand || ""} ${a.model || ""}`, b.name || `${b.brand || ""} ${b.model || ""}`) ||
            abc(a.yearFrom || 0, b.yearFrom || 0) ||
            abc(a.side, b.side) ||
            abc(a.code, b.code)
        );
      if (!list.length) continue;
      if (POSITIONED_CATS.includes(c.key)) {
        const parts = POSITION_ORDER
          .map((pos) => ({ pos, rows: list.filter((i) => splitSide(c.key, i.side).position === pos) }))
          .filter((p) => p.rows.length);
        if (parts.length) {
          for (const p of parts)
            out.push({
              cat: c,
              head: p.pos ? `${c.label} — ${p.pos}` : `${c.label} — end of car not recorded`,
              rows: p.rows,
            });
          continue;
        }
      }
      out.push({ cat: c, head: c.label, rows: list });
    }
    /* Sections A–Z by label, however the categories are ordered on screen. The
       ends of a car keep their own order inside their label (Front, then Rear). */
    const at = new Map(out.map((b, n) => [b, n]));
    return out.sort((a, b) => abc(a.cat.label, b.cat.label) || at.get(a) - at.get(b));
  }, [chosenCats, filtered]);

  /* How tightly to pack the pages.

       "auto" - decided by how many parts there are. A short list prints big; the
                whole shop prints packed. Nobody has to think about it.
       "fit"  - somebody says how many sheets they are willing to carry and the
                size is chosen backwards from that.
       else   - a look picked by hand.

     The rules and the page arithmetic are in src/lib/printLayout.js. */
  const [packMode, setPackMode] = useState("auto");
  const [targetPages, setTargetPages] = useState(9);
  /* Five faint stamps on every sheet plus one solid at the foot. On by default:
     this list leaves the building, and a page with the shop's mark on it is
     harder to pass off as somebody else's. */
  const [stampOn, setStampOn] = useState(true);
  /* One row per car, the sides across the page, instead of one row per part.
     On by default: it is the biggest single saving of paper, because a pair is
     one row instead of two and the make, model and years are printed once. */
  const [compact, setCompact] = useState(true);
  /* THE GRID: the default way to print. Many columns on one sheet, numbered, one
     entry per car. Part numbers are OFF unless asked for. */
  const [layoutMode, setLayoutMode] = useState("grid"); // grid | table
  const [gridCols, setGridCols] = useState("auto");     // auto | 1 | 2 | 3 | 4
  const [gridPages, setGridPages] = useState(1);        // 1 | 2 | 3 | "auto"
  const [showCodes, setShowCodes] = useState(false);
  const gridPlan = useMemo(
    () => (layoutMode === "grid" && printBlocks.length
      ? fitGrid(printBlocks, { showCodes, colsChoice: gridCols, target: gridPages })
      : null),
    [layoutMode, printBlocks, showCodes, gridCols, gridPages]
  );

  /* The folded rows, worked out once and used for the page estimate, so the screen
     cannot promise fewer sheets than get printed. */
  const compactBlocks = useMemo(
    () => printBlocks.map((b) => ({ b, ...compactBlock(b.rows, { fullCode: true }) })),
    [printBlocks]
  );
  const rowCount = compact
    ? compactBlocks.reduce((n, x) => n + x.rows.length, 0)
    : filtered.length;
  const blockCount = printBlocks.length;
  const wanted = Math.max(1, Math.min(200, Math.floor(Number(targetPages) || 1)));
  // null when even the tightest look cannot do it — said out loud, not hidden.
  const fitted = packMode === "fit" ? fitDensity(rowCount, blockCount, wanted) : null;
  const density =
    packMode === "auto"
      ? autoDensity(rowCount, blockCount)
      : packMode === "fit"
      ? fitted || DENSITIES[DENSITIES.length - 1]
      : densityByKey(packMode);
  const pages = estimatePages(rowCount, blockCount, density);
  const choices = useMemo(() => densityChoices(rowCount, blockCount), [rowCount, blockCount]);

  /* What the printed list calls itself. With a few picked it names them, so the
     page in someone's hand says what it is. Past that, naming eight categories
     would be a paragraph rather than a heading, so it counts them instead.

     A whole family that is fully picked is named as the family - "Side Mirrors"
     reads better on a page than "Side Mirrors - With Indicator + Side Mirrors -
     Plain", and it is what was asked for. */
  const headline = () => {
    if (everything) return "Full Stock List";
    const covered = new Set();
    const parts = [];
    for (const g of groups) {
      if (g.keys.every((k) => picked.has(k))) {
        parts.push(g.label);
        g.keys.forEach((k) => covered.add(k));
      }
    }
    for (const c of chosenCats) if (!covered.has(c.key)) parts.push(c.label);
    if (parts.length === 0) return "Stock List";
    if (parts.length > 3) return `${parts.length} categories — Stock List`;
    return `${parts.join(" + ")} — Stock List`;
  };

  const dateLabel = () => {
    if (dateMode === "today") return "Added today";
    if (dateMode === "week") return "Added in last 7 days";
    if (dateMode === "month") return "Added in last 30 days";
    if (dateMode === "day") return onDay ? `Added on ${onDay}` : "Added on (pick a day)";
    return "All dates";
  };

  const fmtAdded = (i) =>
    i.createdAt
      ? new Date(i.createdAt).toLocaleDateString("en-KE", { day: "2-digit", month: "short", year: "numeric" })
      : "—";

  const openPdf = () => {
    const today = new Date().toLocaleDateString("en-KE", { day: "2-digit", month: "long", year: "numeric" });

    if (layoutMode === "grid") {
      const stampG = () =>
        stampSvg({ shop: SHOP_INFO.branch.name.toUpperCase(), line: "BRANCH STOCK", date: today.toUpperCase() });
      const { html } = gridStockHtml({
        blocks: printBlocks,
        title: dateMode === "all" ? headline() : `${headline()} · ${dateLabel()}`,
        today,
        shopName: SHOP_INFO.branch.name,
        eyebrow: SHOP_INFO.eyebrow,
        accent: shopAccent(),
        totalItems: filtered.length,
        showCodes,
        colsChoice: gridCols,
        target: gridPages,
        watermark: stampOn ? watermarkHtml(stampG, WATERMARKS_PER_PAGE) : "",
        watermarkCss: stampOn ? watermarkCss() : "",
      });
      openDocument(html);
      return;
    }

    /* Quantity and price are deliberately NOT printed. This is the list of what
       the shop has, and it gets handed to customers and taken to other branches
       - what each part sells for is the shop's business, and a quantity printed
       on paper is out of date the moment something sells. Both are still on
       screen, where they are live. */
    /* One table of rows, with the number restarting per block so a block torn
       off on its own still counts from 1. */
    const tableFor = (list, cat) =>
      `<table>
          <thead><tr>
            <th class="c">#</th>${showCodes ? "<th>Code</th>" : ""}<th>Item</th><th>Side</th><th>Color</th>
            <th>Location</th><th>Date added</th>
          </tr></thead>
          <tbody>${list
            .map((i, idx) => {
              const { hand } = splitSide(cat, i.side);
              return `<tr>
              <td class="c">${idx + 1}</td>
              ${showCodes ? `<td class="mono">${escapeHtml(i.code)}</td>` : ""}
              <td>${escapeHtml(i.name || `${i.brand || ""} ${i.model || ""}`)}</td>
              <td>${escapeHtml(hand || i.side || "")}</td>
              <td>${escapeHtml(i.color || "")}</td>
              <td>${escapeHtml(i.location || "")}</td>
              <td>${escapeHtml(fmtAdded(i))}</td>
            </tr>`;
            })
            .join("")}</tbody>
        </table>`;

    /* The two-column look. A table cannot flow across a column break, so each
       part becomes one small block instead: the code and the name on one line,
       everything else known about it underneath. Every field the table prints is
       still printed — it is stacked, not dropped. */
    const stackFor = (list, cat) =>
      `<div class="stack">${list
        .map((i, idx) => {
          const { hand } = splitSide(cat, i.side);
          const rest = [hand || i.side || "", i.color || "", i.location || "", fmtAdded(i)]
            .filter(Boolean)
            .join(" · ");
          return `<div class="r">
            <div>${showCodes ? `<span class="c1">${escapeHtml(i.code)}</span> ` : ""}<span class="c2">${escapeHtml(
              i.name || `${i.brand || ""} ${i.model || ""}`
            )}</span></div>
            ${rest ? `<div class="c3">${idx + 1}. ${escapeHtml(rest)}</div>` : ""}
          </div>`;
        })
        .join("")}</div>`;

    /* The folded table: one row per car, a column for each side, the codes'
       serials in the cells. Used instead of the one-row-per-part table unless the
       two-column look has been chosen, which is its own way of saving paper. */
    const compactFor = ({ cols, rows }) => {
      const cell = (serials) =>
        serials && serials.length
          ? `<td class="c ok">&#10003; ${showCodes ? `<span class="sn">${escapeHtml(serials.join(", "))}</span>` : serials.length > 1 ? `<span class="sn">&times;${serials.length}</span>` : ""}</td>`
          : `<td class="c no">&mdash;</td>`;
      const hasNone = rows.some((r) => r.none.length);
      const hasDetail = rows.some((r) => r.detail);
      const hasShelf = rows.some((r) => r.shelf);
      const showHeld = hasNone || !cols.length;
      return `<table>
          <thead><tr>
            <th>Item</th><th>Years</th>${hasDetail ? "<th>Details</th>" : ""}
            ${cols.map((c) => `<th class="c">${escapeHtml(c)}</th>`).join("")}
            ${showHeld ? '<th class="c">Held</th>' : ""}
            ${hasShelf ? "<th>Shelf</th>" : ""}
          </tr></thead>
          <tbody>${rows
            .map(
              (r) => `<tr>
              <td>${escapeHtml(r.name)}</td>
              <td class="nw">${escapeHtml(r.years)}</td>
              ${hasDetail ? `<td>${escapeHtml(r.detail)}</td>` : ""}
              ${cols.map((c) => cell(r.cells[c])).join("")}
              ${showHeld ? cell(r.none) : ""}
              ${hasShelf ? `<td class="nw">${escapeHtml(r.shelf)}</td>` : ""}
            </tr>`
            )
            .join("")}</tbody>
        </table>`;
    };

    const stacked = isStacked(density);
    const useCompact = compact && !stacked;
    const sections = printBlocks
      .map(
        (b) => `<div class="sec">
            <div class="sech">${escapeHtml(b.head)} <span class="sechn">${b.rows.length} item(s) · Shelf ${escapeHtml(
          b.cat.shelf || "—"
        )}</span></div>
            ${stacked
              ? stackFor(b.rows, b.cat.key)
              : useCompact
              ? compactFor(compactBlock(b.rows, { fullCode: true }))
              : tableFor(b.rows, b.cat.key)}
          </div>`
      )
      .join("");

    const totalItems = filtered.length;
    const title = dateMode === "all" ? headline() : `${headline()} · ${dateLabel()}`;

    const body = sections
      ? `<div class="body">${sections}</div>`
      : `<div class="empty">No items match this category / date.</div>`;

    /* The shop's mark. One stamp drawn once and used six times — five faint on
       every sheet, one solid at the foot of the document — so they cannot end up
       saying different things. */
    const stamp = (opts = {}) =>
      stampSvg({
        shop: SHOP_INFO.branch.name.toUpperCase(),
        line: "BRANCH STOCK",
        date: today.toUpperCase(),
        ...opts,
      });

    const html = `<!doctype html><html><head><meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color:#1B2430; margin:0; padding:28px; }
  .wrap { max-width: 900px; margin:0 auto; }
  .head { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:3px solid ${shopAccent()}; padding-bottom:12px; margin-bottom:6px; }
  .brand { font-size:22px; font-weight:800; text-transform:uppercase; letter-spacing:1px; }
  .sub { color:#5A6472; font-size:11px; letter-spacing:2px; text-transform:uppercase; font-weight:700; }
  .doc { text-align:right; }
  .doc .t { font-size:16px; font-weight:800; color:${shopAccent()}; text-transform:uppercase; letter-spacing:1px; }
  .doc .m { color:#5A6472; font-size:12px; margin-top:3px; }
  .sec { margin-top:14px; break-inside:auto; }
  .sech { font-weight:800; text-transform:uppercase; letter-spacing:1px; background:${shopAccent()}; color:#fff; border-radius:4px; }
  .sechn { font-weight:600; text-transform:none; letter-spacing:0; opacity:.85; margin-left:8px; }
  td.nw { white-space:nowrap; }
  td.ok { color:#15926A; font-weight:700; }
  td.no { color:#9AA4B1; }
  .sn { font-family: ui-monospace, monospace; font-weight:600; color:${shopAccent()}; font-size:.85em; word-break:break-all; }
  th.c, td.c { text-align:center; } th.r, td.r { text-align:right; }
  td.mono { font-family: ui-monospace, monospace; color:${shopAccent()}; white-space:nowrap; }
  .empty { color:#5A6472; padding:40px; text-align:center; }
  .foot { margin-top:22px; color:#5A6472; font-size:11px; border-top:1px solid #DEE3E9; padding-top:10px;
          display:flex; align-items:center; gap:14px; justify-content:space-between; }
  .foot .words { flex:1; }
  /* The solid stamp at the foot, the one somebody looks for to see the page is
     the shop's. Big enough to read, small enough not to be the document. */
  .foot .seal { width:96px; height:96px; flex:0 0 auto; opacity:.9; }
  tr { break-inside: avoid; }
  /* A heading must not be the last thing on a sheet with its rows overleaf. */
  .sech { break-after: avoid; }
  ${densityCss(density)}
  ${stampOn ? watermarkCss() : ""}
  @media print {
    body { padding:0; }
    .wrap { max-width:none; }
    .sech, th, .foot .seal { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    @page { margin: 12mm 10mm; }
  }
</style></head>
<body>
${stampOn ? watermarkHtml(stamp, WATERMARKS_PER_PAGE) : ""}
<div class="wrap">
  <div class="head">
    <div><div class="sub">${escapeHtml(SHOP_INFO.eyebrow)}</div><div class="brand">${escapeHtml(SHOP_INFO.branch.name)}</div></div>
    <div class="doc"><div class="t">${escapeHtml(title)}</div><div class="m">${today}</div><div class="m">${totalItems} item(s)</div></div>
  </div>
  ${body}
  <div class="foot">
    <div class="words">Generated from ${escapeHtml(SHOP_INFO.branch.name)} cloud inventory on ${today}. A list of parts held — ask the shop for prices and availability.</div>
    ${stampOn ? `<div class="seal">${stamp({ id: "seal" })}</div>` : ""}
  </div>
</div>
<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body></html>`;

    openDocument(html);
  };

  const dateTabs = [
    ["all", "All dates"],
    ["today", "Added today"],
    ["week", "Last 7 days"],
    ["month", "Last 30 days"],
    ["day", "Specific day"],
  ];

  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow="Export a stock listing" title="Print Stock" />
      <div className="text-[#5A6472] text-xs mb-4">
        Print (or save as PDF) a list of the parts held. Tap as many as you want —
        <span className="font-semibold"> bumpers and side mirrors together</span>, a whole family at
        once, or the lot — and optionally only those{" "}
        <span className="font-semibold">added on a chosen date</span>.
      </div>

      <Field
        label="What to print — tap as many as you like"
        hint="A family button turns on every kind at once. Tap it again to turn them all off."
      >
        {/* Families first: it's the usual ask, and having to find the two kinds
            of mirror separately is what made people print twice. */}
        {groups.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {groups.map((g) => {
              const on = familyOn(g);
              return (
                <button
                  key={g.key}
                  onClick={() => toggleFamily(g)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold border flex items-center gap-1.5 ${
                    on
                      ? "bg-[#2563EB] text-[#F3F5F8] border-[#2563EB]"
                      : "border-[#DEE3E9] text-[#5A6472]"
                  }`}
                >
                  {on ? <CheckSquare size={13} /> : <Square size={13} />}
                  All {g.label.toLowerCase()} ({countForKeys(g.keys)})
                </button>
              );
            })}
          </div>
        )}

        <div className="border border-[#DEE3E9] rounded-md divide-y divide-[#EEF2F6] overflow-hidden">
          {/* In tree order, with what sits inside a heading indented under it. Each
              one is still ticked on its own — a heading holds its own parts and the
              sections under it hold theirs, so ticking the heading must not silently
              tick three more than the person can see. */}
          {categoryOutline(categories).map((c) => {
            const on = picked.has(c.key);
            const n = countFor(c.key);
            return (
              <button
                key={c.key}
                onClick={() => toggleCat(c.key)}
                className={`w-full text-left px-3 py-2.5 flex items-center gap-2.5 text-sm transition-colors ${
                  c.depth ? "pl-8" : ""
                } ${on ? "bg-[#2563EB0A]" : "bg-[#FFFFFF]"}`}
              >
                <span className={on ? "text-[#2563EB]" : "text-[#5A6472]"}>
                  {on ? <CheckSquare size={17} /> : <Square size={17} />}
                </span>
                <span className="w-2 h-4 rounded-sm shrink-0" style={{ backgroundColor: c.color || "#6B7480" }} />
                <span className={`flex-1 min-w-0 truncate ${on ? "font-semibold text-[#1B2430]" : "text-[#5A6472]"}`}>
                  {c.label}
                </span>
                <span className="text-xs text-[#5A6472] tabular-nums shrink-0">{n}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between mt-2 text-xs">
          <span className="text-[#5A6472]">
            {everything ? (
              <>Nothing ticked — the <span className="font-semibold">whole shop</span> will print.</>
            ) : (
              <>
                <span className="font-semibold text-[#1B2430]">{picked.size}</span> categor
                {picked.size === 1 ? "y" : "ies"} ticked
              </>
            )}
          </span>
          {!everything && (
            <button onClick={() => setPicked(new Set())} className="text-[#2563EB] font-semibold">
              Clear
            </button>
          )}
        </div>
      </Field>

      <Field label="Date added">
        <div className="flex flex-wrap gap-2">
          {dateTabs.map(([k, label]) => (
            <button
              key={k}
              onClick={() => setDateMode(k)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold border ${
                dateMode === k ? "bg-[#2563EB] text-[#F3F5F8] border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Field>

      {dateMode === "day" && (
        <Field label="Pick the day">
          <input type="date" value={onDay} onChange={(e) => setOnDay(e.target.value)} className={inputCls} />
        </Field>
      )}

      {/* ---------- LAYOUT ---------- */}
      <Field label="Part numbers">
        <button
          onClick={() => setShowCodes((v) => !v)}
          className={`w-full text-left px-3 py-2.5 rounded-md border flex items-center gap-2.5 text-sm ${
            showCodes ? "bg-[#2563EB0A] border-[#2563EB]" : "bg-[#FFFFFF] border-[#DEE3E9]"
          }`}
        >
          <span className={showCodes ? "text-[#2563EB]" : "text-[#5A6472]"}>
            {showCodes ? <CheckSquare size={17} /> : <Square size={17} />}
          </span>
          <span className="flex-1 min-w-0">
            <span className={`block ${showCodes ? "font-semibold text-[#1B2430]" : "text-[#5A6472]"}`}>
              {showCodes ? "Printing part numbers" : "Part numbers hidden"}
            </span>
            <span className="block text-[11px] text-[#5A6472] leading-snug">
              Tap to {showCodes ? "hide" : "show"} them. Hidden is shorter and cleaner for customers.
            </span>
          </span>
        </button>
      </Field>

      <Field label="Layout">
        <div className="grid grid-cols-2 gap-2">
          {[["grid", "Grid — many columns"], ["table", "Classic table"]].map(([k, l]) => (
            <button
              key={k}
              onClick={() => setLayoutMode(k)}
              className={`px-3 py-2 rounded-md text-xs font-semibold border ${
                layoutMode === k ? "bg-[#2563EB] text-[#F3F5F8] border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {layoutMode === "grid" && (
          <div className="mt-3 space-y-3">
            <div>
              <div className="text-[11px] font-semibold text-[#5A6472] mb-1.5">Columns across the page</div>
              <div className="grid grid-cols-5 gap-1.5">
                {["auto", 1, 2, 3, 4].map((c) => (
                  <button
                    key={c}
                    onClick={() => setGridCols(c)}
                    className={`py-2 rounded-md text-xs font-bold border ${
                      gridCols === c ? "bg-[#1B2430] text-white border-[#1B2430]" : "border-[#DEE3E9] text-[#5A6472]"
                    }`}
                  >
                    {c === "auto" ? "Auto" : c}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[#5A6472] mb-1.5">Fit it on</div>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, "auto"].map((p) => (
                  <button
                    key={p}
                    onClick={() => setGridPages(p)}
                    className={`py-2 rounded-md text-xs font-bold border ${
                      gridPages === p ? "bg-[#1B2430] text-white border-[#1B2430]" : "border-[#DEE3E9] text-[#5A6472]"
                    }`}
                  >
                    {p === "auto" ? "Auto" : `${p} pg`}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-[#5A6472] leading-relaxed">
              One entry per car, numbered, with Left / Right on the same line. The biggest readable
              type that fits is chosen for you.
              {gridPlan && (
                <span className={`block mt-1 font-semibold ${gridPlan.overflow ? "text-[#B25E14]" : "text-[#1B2430]"}`}>
                  {gridPlan.count} entries · {gridPlan.cols} column{gridPlan.cols === 1 ? "" : "s"} · {gridPlan.f}px type · {gridPlan.pages.length} page{gridPlan.pages.length === 1 ? "" : "s"}
                  {gridPlan.overflow ? ` (will not fit ${gridPlan.wanted} — smallest type used)` : ""}
                </span>
              )}
            </p>
          </div>
        )}
      </Field>

      {layoutMode === "table" && (
        <>
      {/* ---------- HOW MANY SHEETS (classic table) ----------
          The whole shop used to print at one size, which for 600 parts is a
          stack nobody carries round a yard. The row height is now a choice, and
          the number of sheets is worked out before anything is printed so the
          choice can be made against a number instead of a guess. */}
      <Field
        label="How tightly to pack the pages"
        hint="Left alone, a short list prints big and a long one prints small. The page counts are close estimates — the printer's own margins decide the last row."
      >
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setPackMode("auto")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold border ${
              packMode === "auto" ? "bg-[#2563EB] text-[#F3F5F8] border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"
            }`}
          >
            Decide for me
            {packMode === "auto" && <span className="opacity-80"> · ~{pages}p</span>}
          </button>
          {choices.map((c) => (
            <button
              key={c.key}
              onClick={() => setPackMode(c.key)}
              title={c.note}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold border ${
                packMode === c.key ? "bg-[#2563EB] text-[#F3F5F8] border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"
              }`}
            >
              {c.label} <span className="opacity-70">~{c.pages}p</span>
            </button>
          ))}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setPackMode("fit")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold border ${
              packMode === "fit" ? "bg-[#2563EB] text-[#F3F5F8] border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"
            }`}
          >
            Fit it into
          </button>
          <input
            type="number"
            min="1"
            max="200"
            value={targetPages}
            onChange={(e) => { setTargetPages(e.target.value); setPackMode("fit"); }}
            className="w-16 border border-[#DEE3E9] rounded-md px-2 py-1.5 text-sm text-center bg-[#FFFFFF]"
          />
          <span className="text-xs text-[#5A6472]">page{wanted === 1 ? "" : "s"}</span>
        </div>

        {/* Asking for three pages of six hundred parts is not possible, and a
            screen that quietly printed nineteen instead would be worse than one
            that says so. */}
        {packMode === "fit" && !fitted && rowCount > 0 && (
          <p className="text-xs text-[#B25E14] mt-2 leading-relaxed">
            {rowCount} parts will not go on {wanted} page{wanted === 1 ? "" : "s"} at any readable size.
            Printing at the smallest — about {pages} page{pages === 1 ? "" : "s"}.
          </p>
        )}
        <p className="text-xs text-[#5A6472] mt-2 leading-relaxed">
          {density.note}
        </p>
      </Field>

      <Field label="Table layout">
        <button
          onClick={() => setCompact((v) => !v)}
          className={`w-full text-left px-3 py-2.5 rounded-md border flex items-center gap-2.5 text-sm ${
            compact ? "bg-[#2563EB0A] border-[#2563EB]" : "bg-[#FFFFFF] border-[#DEE3E9]"
          }`}
        >
          <span className={compact ? "text-[#2563EB]" : "text-[#5A6472]"}>
            {compact ? <CheckSquare size={17} /> : <Square size={17} />}
          </span>
          <span className="flex-1 min-w-0">
            <span className={`block ${compact ? "font-semibold text-[#1B2430]" : "text-[#5A6472]"}`}>
              Compact table — one row per car
            </span>
            <span className="block text-[11px] text-[#5A6472] leading-snug">
              Left and Right (or the four door positions) sit side by side on one row, and the
              make, model and years are printed once. Every part and its code is still listed, and a
              side the shop has none of shows a dash. Uses far fewer sheets.
            </span>
          </span>
        </button>
      </Field>

        </>
      )}

      <Field label="Stamp">
        <button
          onClick={() => setStampOn((v) => !v)}
          className={`w-full text-left px-3 py-2.5 rounded-md border flex items-center gap-2.5 text-sm ${
            stampOn ? "bg-[#2563EB0A] border-[#2563EB]" : "bg-[#FFFFFF] border-[#DEE3E9]"
          }`}
        >
          <span className={stampOn ? "text-[#2563EB]" : "text-[#5A6472]"}>
            {stampOn ? <CheckSquare size={17} /> : <Square size={17} />}
          </span>
          <span className="flex-1 min-w-0">
            <span className={`block ${stampOn ? "font-semibold text-[#1B2430]" : "text-[#5A6472]"}`}>
              Stamp every page
            </span>
            <span className="block text-[11px] text-[#5A6472] leading-snug">
              {WATERMARKS_PER_PAGE} faint shop stamps behind the rows on every sheet, and one
              solid stamp at the foot of the list.
            </span>
          </span>
        </button>
      </Field>

      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#5A6472] shrink-0">Printing</span>
          <span className="text-xs font-semibold text-[#1B2430] text-right">{headline()}</span>
        </div>
        <div className="flex items-center justify-between mt-1">
          <span className="text-[#5A6472]">Items to be listed</span>
          <span className="font-bold text-[#2563EB]">{filtered.length}</span>
        </div>
        <div className="flex items-center justify-between mt-1">
          <span className="text-[#5A6472]">Sheets of paper</span>
          <span className="font-bold text-[#2563EB]">
            {layoutMode === "grid" && gridPlan
              ? <>{gridPlan.pages.length} <span className="font-normal text-[#5A6472] text-xs">in {gridPlan.cols} column{gridPlan.cols === 1 ? "" : "s"}</span></>
              : <>about {pages} <span className="font-normal text-[#5A6472] text-xs">at {density.label.toLowerCase()}</span></>}
          </span>
        </div>
        <div className="flex items-center justify-between mt-1">
          <span className="text-[#5A6472]">Filter</span>
          <span className="text-xs font-semibold text-[#1B2430]">{dateLabel()}</span>
        </div>
        <p className="text-xs text-[#5A6472] mt-2 leading-relaxed">
          The list shows the car, side and shelf{showCodes ? ", with part numbers" : ""} —
          <span className="font-semibold"> no quantity and no price</span>, so it can be handed to a
          customer or sent to another branch as it is. On a phone the print dialog has a
          “Save as PDF” option you can then share on WhatsApp.
        </p>
      </div>

      {/* Nothing to print is a dead end, so say why rather than opening a blank
          page and leaving the reason to be guessed at. */}
      <button
        onClick={openPdf}
        disabled={filtered.length === 0}
        className="w-full bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 active:scale-[0.99] transition-transform disabled:opacity-50 disabled:active:scale-100"
      >
        <FileText size={18} />
        {filtered.length === 0 ? "Nothing to print" : "Generate PDF / Print"}
      </button>
      {filtered.length === 0 && (
        <p className="text-xs text-[#5A6472] mt-2 text-center">
          {everything
            ? "There is no stock in the shop yet."
            : "None of the ticked categories has anything matching this date filter."}
        </p>
      )}
    </div>
  );
}

/* ======================= STAFF APPROVALS (admin) ======================= */
// Admin approves / revokes staff accounts. New sign-ups are pending until
// approved here; they can't use the app in the meantime.
export function ApprovalsTab({ currentUserId }) {
  const [rows, setRows] = useState(null); // null = loading
  const [busy, setBusy] = useState("");   // id being changed
  const [err, setErr] = useState("");
  // Add-staff form.
  const [showAdd, setShowAdd] = useState(false);
  const [addName, setAddName] = useState("");
  const [addContact, setAddContact] = useState("");
  const [addPass, setAddPass] = useState("");
  const [adding, setAdding] = useState(false);
  const [addMsg, setAddMsg] = useState("");

  const load = async () => {
    try {
      setErr("");
      setRows(await api.fetchProfiles());
    } catch (e) {
      setErr(e.message || "Couldn't load accounts. Did you run supabase/approvals.sql?");
      setRows([]);
    }
  };

  useEffect(() => {
    load();
    // Refresh live when any profile changes (new sign-up, another admin acts).
    const ch = api.subscribeProfiles ? api.subscribeProfiles(load) : null;
    return () => { if (ch) ch(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Optimistically patch one row in place after an action succeeds.
  const patch = (id, fn) => setRows((rs) => rs.map((r) => (r.id === id ? fn(r) : r)));

  const act = async (id, run, apply) => {
    setBusy(id); setErr("");
    try { await run(); if (apply) patch(id, apply); }
    catch (e) { setErr(e.message || "Action failed."); }
    finally { setBusy(""); }
  };

  const setApproved = (id, val) =>
    act(id, () => api.setUserApproved(id, val), (r) => ({ ...r, approved: val }));

  const grant = (id, perm) =>
    act(id, () => api.grantPermission(id, perm), (r) => ({
      ...r,
      permissions: [...new Set([...(r.permissions || []), perm])],
      pending: (r.pending || []).filter((p) => p !== perm),
    }));
  const revoke = (id, perm) =>
    act(id, () => api.revokePermission(id, perm), (r) => ({
      ...r,
      permissions: (r.permissions || []).filter((p) => p !== perm),
    }));
  const deny = (id, perm) =>
    act(id, () => api.denyPermissionRequest(id, perm), (r) => ({
      ...r,
      pending: (r.pending || []).filter((p) => p !== perm),
    }));
  const logout = async (id, name) => {
    const ok = await askConfirm({
      title: `Log ${name} out now?`,
      message: "They stay approved and can sign back in.",
      confirmLabel: "Log out",
    });
    if (!ok) return;
    act(id, () => api.forceLogout(id));
  };
  const rename = async (id, current) => {
    const name = await askText({
      title: "Rename this account",
      label: "New name",
      initial: current,
      confirmLabel: "Rename",
    });
    if (!name || name === current) return; // cancelled, or unchanged
    act(id, () => api.renameUser(id, name), (r) => ({ ...r, name }));
  };

  const addStaff = async () => {
    setAddMsg(""); setErr("");
    if (!addName.trim()) { setAddMsg("Enter the staff member's name."); return; }
    if (addPass.length < 6) { setAddMsg("Password must be at least 6 characters."); return; }
    setAdding(true);
    try {
      await api.adminCreateStaff({ name: addName.trim(), password: addPass, contact: addContact.trim() });
      setAddName(""); setAddContact(""); setAddPass(""); setShowAdd(false);
      await load();
    } catch (e) {
      const m = e.message || "Couldn't create the account.";
      setAddMsg(/already registered/i.test(m) ? "That name is already taken — add a phone to make it unique." : m);
    } finally {
      setAdding(false);
    }
  };

  const pending = (rows || []).filter((r) => !r.approved);
  const approved = (rows || []).filter((r) => r.approved);
  // Staff (non-self, approved) with outstanding permission requests.
  const requests = approved.filter((r) => r.id !== currentUserId && (r.pending || []).length > 0);
  const capLabel = (key) => CAPABILITIES.find((c) => c.key === key)?.label || key;

  const fmt = (t) =>
    t ? new Date(t).toLocaleDateString("en-KE", { day: "2-digit", month: "short", year: "numeric" }) : "";

  const Avatar = ({ name }) => (
    <div className="w-9 h-9 rounded-full bg-[#EEF2F6] flex items-center justify-center text-[#2563EB] font-bold shrink-0">
      {(name || "?").charAt(0).toUpperCase()}
    </div>
  );

  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow="Admin · access control" title="Staff Approvals" />
      <div className="text-[#5A6472] text-xs mb-4">
        New sign-ups stay locked until you approve them once — after that they log in
        freely, no repeat approval. You can also add staff yourself (auto-approved),
        rename any account, and grant delicate powers (delete, edit, add) per person.
      </div>

      {/* Add staff directly (auto-approved) */}
      {!showAdd ? (
        <button
          onClick={() => { setShowAdd(true); setAddMsg(""); }}
          className="flex items-center gap-2 bg-[#2563EB] text-white font-semibold rounded-md px-4 py-2.5 text-sm mb-4"
        >
          <Plus size={16} /> Add staff account
        </button>
      ) : (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
          <div className="text-sm font-bold uppercase tracking-wide mb-3">New staff account</div>
          <Field label="Name">
            <input value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="e.g. Josphat Kamau" className={inputCls} />
          </Field>
          <Field label="Phone or email (optional — makes the login unique)">
            <input value={addContact} onChange={(e) => setAddContact(e.target.value)} placeholder="0712 345 678" className={inputCls} />
          </Field>
          <Field label="Temporary password (min 6 chars)">
            <input type="text" value={addPass} onChange={(e) => setAddPass(e.target.value)} placeholder="Share this with the staff member" className={inputCls} />
          </Field>
          {addMsg && (
            <div className="text-[#DC3B2E] text-sm mb-2 flex items-start gap-1.5">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {addMsg}
            </div>
          )}
          <div className="flex gap-2 mt-1">
            <button onClick={addStaff} disabled={adding} className="flex items-center gap-1.5 bg-[#15926A] text-white font-semibold rounded-md px-4 py-2.5 text-sm disabled:opacity-60">
              <UserCheck size={15} /> {adding ? "Creating…" : "Create & approve"}
            </button>
            <button onClick={() => { setShowAdd(false); setAddMsg(""); }} className="text-[#5A6472] font-semibold text-sm px-3">
              Cancel
            </button>
          </div>
          <p className="text-[11px] text-[#5A6472] mt-2">
            They can log in immediately with this name and password — no approval wait.
            Ask them to change the password later if you like.
          </p>
        </div>
      )}

      {err && (
        <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 text-sm mb-4 flex items-start gap-2">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {err}
        </div>
      )}

      {rows === null && <div className="text-[#5A6472] text-sm">Loading accounts…</div>}

      {rows !== null && (
        <>
          {/* Permission requests waiting on the admin */}
          {requests.length > 0 && (
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-2 text-sm font-bold uppercase tracking-wide text-[#2563EB]">
                <Send size={15} /> Permission requests
              </div>
              <div className="space-y-2">
                {requests.flatMap((r) =>
                  (r.pending || []).map((perm) => (
                    <div key={r.id + perm} className="bg-[#EAF1FF] border border-[#2563EB55] rounded-lg p-3 flex items-center gap-3">
                      <Avatar name={r.name} />
                      <div className="flex-1 min-w-0 text-sm">
                        <span className="font-semibold text-[#1B2430]">{r.name}</span>
                        <span className="text-[#5A6472]"> requests </span>
                        <span className="font-semibold text-[#1B2430]">“{capLabel(perm)}”</span>
                      </div>
                      <button
                        onClick={() => grant(r.id, perm)}
                        disabled={busy === r.id}
                        className="flex items-center gap-1 bg-[#15926A] text-white text-xs font-semibold rounded-md px-2.5 py-1.5 disabled:opacity-60"
                      >
                        <Check size={13} /> Grant
                      </button>
                      <button
                        onClick={() => deny(r.id, perm)}
                        disabled={busy === r.id}
                        className="flex items-center gap-1 border border-[#DC3B2E] text-[#DC3B2E] text-xs font-semibold rounded-md px-2.5 py-1.5 disabled:opacity-60"
                      >
                        <X size={13} /> Deny
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Pending account approvals */}
          <div className="flex items-center gap-2 mb-2 text-sm font-bold uppercase tracking-wide text-[#DC3B2E]">
            <Clock size={15} /> Pending sign-ups ({pending.length})
          </div>
          {pending.length === 0 ? (
            <div className="text-[#5A6472] text-sm italic mb-6">No accounts waiting for approval.</div>
          ) : (
            <div className="space-y-2 mb-6">
              {pending.map((r) => (
                <div key={r.id} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-3 flex items-center gap-3">
                  <Avatar name={r.name} />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-[#1B2430] truncate flex items-center gap-1.5">
                      {r.name}
                      {/* Whether the email was proved by a code. Worth seeing
                          before approving: a confirmed address means there is
                          a real person behind the sign-up who can be reached. */}
                      {r.emailVerified && (
                        <span title="Email confirmed by code" className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wide text-[#15926A] bg-[#E7F6EF] border border-[#15926A55] rounded px-1 py-0.5">
                          <CheckCircle2 size={10} /> Email confirmed
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#5A6472]">Joined {fmt(r.createdAt)}</div>
                  </div>
                  <button
                    onClick={() => setApproved(r.id, true)}
                    disabled={busy === r.id}
                    className="flex items-center gap-1.5 bg-[#15926A] text-white text-sm font-semibold rounded-md px-3 py-2 disabled:opacity-60"
                  >
                    <UserCheck size={15} /> {busy === r.id ? "…" : "Approve"}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Approved accounts + their per-action permissions */}
          <div className="flex items-center gap-2 mb-2 text-sm font-bold uppercase tracking-wide text-[#15926A]">
            <ShieldCheck size={15} /> Approved ({approved.length})
          </div>
          {approved.length === 0 ? (
            <div className="text-[#5A6472] text-sm italic">No approved accounts yet.</div>
          ) : (
            <div className="space-y-2">
              {approved.map((r) => {
                const self = r.id === currentUserId;
                return (
                  <div key={r.id} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={r.name} />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm text-[#1B2430] truncate">
                          {r.name} {self && <span className="text-[10px] text-[#5A6472]">(you)</span>}
                        </div>
                        <div className="text-xs text-[#5A6472]">Joined {fmt(r.createdAt)}</div>
                      </div>
                      {self ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => rename(r.id, r.name)}
                            disabled={busy === r.id}
                            className="p-2 rounded-md border border-[#DEE3E9] text-[#5A6472] hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-60"
                            title="Rename your account"
                          >
                            <Pencil size={15} />
                          </button>
                          <span className="text-xs font-bold text-[#2563EB] bg-[#2563EB22] px-2 py-1 rounded">Admin · all access</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => rename(r.id, r.name)}
                            disabled={busy === r.id}
                            className="p-2 rounded-md border border-[#DEE3E9] text-[#5A6472] hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-60"
                            title="Rename this account"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            onClick={() => logout(r.id, r.name)}
                            disabled={busy === r.id}
                            className="flex items-center gap-1.5 border border-[#DEE3E9] text-[#5A6472] text-sm font-semibold rounded-md px-3 py-2 hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-60"
                            title="End their current session (they can log back in)"
                          >
                            <LogOut size={15} /> Log out
                          </button>
                          <button
                            onClick={async () => {
                              const ok = await askConfirm({
                                title: `Revoke access for ${r.name}?`,
                                message: "They'll be locked out until you approve them again.",
                                confirmLabel: "Revoke",
                                danger: true,
                              });
                              if (ok) setApproved(r.id, false);
                            }}
                            disabled={busy === r.id}
                            className="flex items-center gap-1.5 border border-[#DC3B2E] text-[#DC3B2E] text-sm font-semibold rounded-md px-3 py-2 disabled:opacity-60"
                          >
                            <UserX size={15} /> Revoke
                          </button>
                        </div>
                      )}
                    </div>

                    {!self && (
                      <div className="mt-3 pt-3 border-t border-[#EEF2F6]">
                        <div className="text-[10px] font-bold uppercase tracking-wide text-[#5A6472] mb-2">Permissions</div>
                        <div className="flex flex-wrap gap-2">
                          {CAPABILITIES.map((c) => {
                            const has = (r.permissions || []).includes(c.key);
                            const req = (r.pending || []).includes(c.key);
                            return (
                              <button
                                key={c.key}
                                onClick={() => (has ? revoke(r.id, c.key) : grant(r.id, c.key))}
                                disabled={busy === r.id}
                                title={c.desc}
                                className={`flex items-center gap-1 text-xs font-semibold rounded-full px-2.5 py-1 border transition-colors disabled:opacity-60 ${
                                  has
                                    ? "bg-[#15926A] text-white border-[#15926A]"
                                    : req
                                    ? "bg-[#EAF1FF] text-[#2563EB] border-[#2563EB]"
                                    : "bg-[#F3F5F8] text-[#5A6472] border-[#DEE3E9]"
                                }`}
                              >
                                {has ? <Check size={12} /> : req ? <Send size={12} /> : <Lock size={12} />}
                                {c.label}{req && !has ? " · requested" : ""}
                              </button>
                            );
                          })}
                        </div>
                        <div className="text-[10px] text-[#5A6472] mt-2">Tap a permission to grant; tap a green one to revoke.</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ======================= MY PERMISSIONS (staff) ======================= */
// Staff see what they can do and can REQUEST a delicate capability. The
// request goes to the admin's Staff Approvals screen for a decision.
export function MyPermissionsTab({ userId }) {
  const [state, setState] = useState(null); // { permissions, pending }
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  const load = async () => {
    setState(await api.getMyPermissions(userId));
  };

  useEffect(() => {
    load();
    const ch = api.subscribeProfiles ? api.subscribeProfiles(load) : null;
    return () => { if (ch) ch(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const act = async (perm, run, optimistic) => {
    setBusy(perm); setErr("");
    try { await run(); setState((s) => optimistic(s)); }
    catch (e) { setErr(e.message || "Action failed."); }
    finally { setBusy(""); }
  };
  const request = (perm) =>
    act(perm, () => api.requestPermission(perm), (s) => ({
      ...s, pending: [...new Set([...(s?.pending || []), perm])],
    }));
  const cancel = (perm) =>
    act(perm, () => api.cancelPermissionRequest(perm), (s) => ({
      ...s, pending: (s?.pending || []).filter((p) => p !== perm),
    }));

  const has = (k) => (state?.permissions || []).includes(k);
  const req = (k) => (state?.pending || []).includes(k);

  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow="Your access" title="My Permissions" />
      <div className="text-[#5A6472] text-xs mb-4">
        You can view, sell and create quotations by default. Delicate actions need
        an admin's approval — request one below and an admin at this shop will decide.
      </div>

      {err && (
        <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 text-sm mb-4 flex items-start gap-2">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {err}
        </div>
      )}

      {state === null ? (
        <div className="text-[#5A6472] text-sm">Loading…</div>
      ) : (
        <div className="space-y-2">
          {CAPABILITIES.map((c) => {
            const granted = has(c.key);
            const requested = req(c.key);
            return (
              <div key={c.key} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-3 flex items-center gap-3">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${granted ? "bg-[#E6F6EF] text-[#15926A]" : "bg-[#EEF2F6] text-[#5A6472]"}`}>
                  {granted ? <ShieldCheck size={18} /> : <Lock size={18} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-[#1B2430]">{c.label}</div>
                  <div className="text-xs text-[#5A6472]">{c.desc}</div>
                </div>
                {granted ? (
                  <span className="text-xs font-bold text-[#15926A] bg-[#E6F6EF] px-2.5 py-1.5 rounded-md">Granted</span>
                ) : requested ? (
                  <button
                    onClick={() => cancel(c.key)}
                    disabled={busy === c.key}
                    className="flex items-center gap-1.5 border border-[#2563EB] text-[#2563EB] text-sm font-semibold rounded-md px-3 py-2 disabled:opacity-60"
                  >
                    <Clock size={14} /> Requested · cancel
                  </button>
                ) : (
                  <button
                    onClick={() => request(c.key)}
                    disabled={busy === c.key}
                    className="flex items-center gap-1.5 bg-[#2563EB] text-white text-sm font-semibold rounded-md px-3 py-2 disabled:opacity-60"
                  >
                    <Send size={14} /> Request
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ======================= THE ASSISTANT =======================
   A box where the shop talks to the app in its own words. Two halves, one
   field, because the person typing does not think of them as two things:

     TELLING it            adding a category, setting quantities or prices
                           across many parts at once

     ASKING it             what sales were made today, whether a premio front
                           bumper is on the shelf and everything known about it,
                           who owes money, what is low on stock

     SENDING you           "generate a report for last month" opens Reports
                           already set to last month; "write a receipt" opens the
                           receipt screen. The box does not try to build the
                           document itself — the screens that do it properly
                           already exist, and half-building one somewhere else is
                           how two versions of the same paper start to disagree.

     A WHOLE LIST         several lines of stock pasted in, however they were
                           written. It says how many lines it read, which sections
                           they already fall into, and which sections it would have
                           to CREATE for the kinds of part this shop has none for
                           yet — then makes those and opens the whole list for
                           checking, on the screen built for it. Nothing about the
                           stock is saved by this box; that is still a separate
                           press, one screen along, with every line on show.

   src/lib/ask.js reads questions and journeys, src/lib/command.js reads orders,
   and readInstruction() looks for a LIST first, then tries the question side
   before the order side. That order is a safety rule, not a preference:
   "what is the price of a premio bumper" reads to the order side as a price
   change, and the number it finds is the "a" in "a premio" — so it would offer to
   reprice every Premio bumper to one shilling. Nobody should be shown that button
   for having asked a question. A list goes ahead of both because a list of thirty
   lines is bound to contain something that reads like a sentence, and whichever
   of them saw it first would answer that one line and drop the other twenty-nine.

   Nothing an order describes happens until it is confirmed. The description
   lists every part and what each one changes from and to, because an
   instruction acting on its own first guess would one day read "set all bumpers
   to 2" as the wrong bumpers with nobody having seen the list.

   Everything said either way is kept, cut into days — see src/lib/chatLog.js.
   One long transcript is a wall of grey nobody scrolls, so only today is open
   and an older day is a single line until it is tapped.
*/
function AnswerBody({ m, onGo }) {
  return (
    <div className="text-xs text-[#1B2430] space-y-1">
      {m.title && <div className="font-bold">{m.title}</div>}
      {(m.lines || []).map((l, i) => (
        <p key={i} className="text-[#5A6472] leading-relaxed">{l}</p>
      ))}

      {/* A single part, every field it has. A field nobody filled in is still
          listed, as "not recorded" — a blank row is a job to do, and leaving the
          row out is what makes it invisible. */}
      {m.facts && (
        <div className="mt-1.5 border-t border-[#DEE3E9] pt-1.5 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
          {m.facts.map((f) => (
            <React.Fragment key={f.k}>
              <span className="text-[11px] text-[#5A6472]">{f.k}</span>
              <span className="text-[11px] font-semibold break-words">{f.v}</span>
            </React.Fragment>
          ))}
        </div>
      )}

      {m.rows?.length > 0 && (
        <div className="mt-1.5 border-t border-[#DEE3E9] pt-1.5 max-h-60 overflow-y-auto">
          {m.rows.map((r, i) => (
            <div key={i} className="flex items-start justify-between gap-2 py-0.5">
              <div className="min-w-0">
                <div className="flex gap-1.5">
                  {r.a && <span className="text-[11px] font-mono text-[#2563EB] shrink-0">{r.a}</span>}
                  <span className={`text-[11px] font-semibold break-words ${r.tone === "warn" ? "text-[#B45309]" : ""}`}>{r.b}</span>
                </div>
                {r.note && <div className="text-[10px] text-[#5A6472] break-words">{r.note}</div>}
              </div>
              {r.c && <span className="text-[11px] font-bold shrink-0">{r.c}</span>}
            </div>
          ))}
        </div>
      )}

      {m.more && <p className="text-[11px] text-[#5A6472] italic">{m.more}</p>}
      {m.footer && (
        <p className="text-[10px] text-[#5A6472] leading-relaxed border-t border-[#DEE3E9] pt-1.5 mt-1.5">
          {m.footer}
        </p>
      )}

      {onGo && (m.go || m.goAlt) && (
        <div className="flex flex-wrap gap-1.5 pt-1.5">
          {[m.go, m.goAlt].filter(Boolean).map((g, i) => (
            <button
              key={g.tab + i}
              onClick={() => onGo(g.tab, g.options || {})}
              className={`text-[11px] font-bold uppercase tracking-wide rounded-md px-2.5 py-1.5 flex items-center gap-1 active:scale-[0.98] ${
                i === 0
                  ? "bg-[#2563EB] text-[#F3F5F8]"
                  : "border border-[#DEE3E9] text-[#5A6472] bg-[#F3F5F8]"
              }`}
            >
              {g.label} <ChevronRight size={13} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* fill is for the Staff Feed, where this box is the whole screen rather than a
   panel at the bottom of one: it stretches to the height it is given, and the
   conversation takes whatever is left over after the composer, exactly as the
   team chat beside it does. Everywhere else it stays a panel. */
function CommandBox({ items, categories, sales = [], salesReady = true, user, admin = false, canEdit = false, canDelete = false, onChanged, onGo, fill = false }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [chat, setChat] = useState([]);
  /* Armed, for a removal only. Every other instruction in this box writes over a
     figure the ledger still holds; a removal takes the row out, so it costs a
     second press — and the second button says what it does rather than repeating
     the first one's wording. Cleared whenever the sentence changes, so an armed
     button can never belong to a different part than the one on screen. */
  const [sure, setSure] = useState(false);
  /* Day headings whose open/shut state has been flipped from the default. Held
     as the flip rather than as "open" so the default can be "today only" without
     the list needing rewriting when the date changes overnight. */
  const [toggled, setToggled] = useState([]);
  const scroller = React.useRef(null);

  useEffect(() => { setChat(loadChat()); }, []);

  /* Down to the newest message on arrival and on load. Not smooth — a slide is
     for something you are meant to watch, and this is a thing you want to have
     already happened by the time you look. */
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat, toggled]);

  /* One instant for the whole box, so a question about "today" and the day
     headings in the transcript agree with each other. Keyed on the date so a
     phone left open overnight stops calling yesterday "Today". */
  const dayStamp = new Date().toDateString();
  const now = useMemo(() => new Date(), [dayStamp]);

  /* Re-read on every keystroke. It is text work over lists already in memory —
     no database, no network — so there is nothing to debounce, and watching the
     reading form as you type is what teaches the wording. */
  const intent = useMemo(
    () => readInstruction(text, { items, categories, sales, salesReady, now }),
    [text, items, categories, sales, salesReady, now]
  );

  const isAnswer = intent.kind === "answer";
  const actionable = ["addSection", "renameSection", "setField", "removePart", "stockList"].includes(intent.kind);
  /* Adding or renaming a section is an admin job — it changes the shape of the
     whole shop's stock list, and its 3-letter code can never be changed after
     the first part is filed under it. Bulk quantity and price only need edit
     rights, which is the same permission the Edit Parts screen asks for.
     Removing a part asks for the same permission the Inventory screen's Remove
     asks for, and no more: the box must not be a way round it, in either
     direction. Questions need neither: reading what is on the shelf changes
     nothing. */
  const allowed =
    intent.kind === "setField"
      ? canEdit
      : intent.kind === "removePart"
      ? canDelete
      /* A pasted list only needs admin when it would CREATE a section. Handing a
         list over to the checking screen saves nothing and changes nothing — the
         rights that matter are the ones that screen already asks for on its own
         Save button, and asking for admin here would stop a storekeeper doing
         the one thing this box was added for. */
      : intent.kind === "stockList"
      ? intent.newSections.length === 0 || admin
      : admin;
  const blocked = actionable && !allowed;

  /* Disarmed the moment the wording moves. Typing another digit onto a code
     turns it into a different part, and an armed button left over from the last
     one would remove the wrong thing on a single press. */
  useEffect(() => { setSure(false); }, [text]);

  const groups = useMemo(() => groupByDay(chat, now.getTime()), [chat, now]);
  const isOpen = (g) => (toggled.includes(g.key) ? !g.isToday : g.isToday);
  const flipDay = (key) =>
    setToggled((t) => (t.includes(key) ? t.filter((k) => k !== key) : [...t, key]));

  /* Stamped out here rather than inside the updater: React runs an updater twice
     in development to check it is pure, and minting ids in there would hand out
     two sets. The save is left inside because appending needs the previous list,
     and writing the same list twice costs nothing. */
  const push = (msgs) => {
    const base = Date.now();
    const stamped = msgs.map((m, i) => ({ id: newId(base + i), ts: base + i, ...m }));
    setChat((prev) => saveChat([...prev, ...stamped]));
  };

  /* Ask it. The answer goes into the transcript rather than under the box,
     because that is where it stays readable while the next thing is typed. */
  const askIt = () => {
    const t = text.trim();
    /* Only a question it actually read is sent. Wording it didn't follow is
       explained under the box instead and the words are left in the field to be
       fixed — filing "I didn't follow that" into the day's transcript and
       emptying the box would lose the sentence and record nothing worth
       keeping. */
    if (!t || !isAnswer) return;
    push([
      { role: "you", text: t },
      {
        role: "shop",
        kind: "answer",
        title: intent.title,
        lines: intent.lines,
        facts: intent.facts,
        rows: intent.rows,
        more: intent.more,
        footer: intent.footer,
        go: intent.go,
        goAlt: intent.goAlt,
      },
    ]);
    setText("");
    setErr("");
  };

  const run = async () => {
    setBusy(true);
    setErr("");
    /* Tracked in a local, not read back off state. `err` inside this function is
       the value from the render that created it — setErr above hasn't landed yet
       — so testing it would have cleared the box on a half-failed change and
       thrown away the wording that needs retrying. */
    let problem = "";
    let told = "";
    const typed = intent.raw || text.trim();
    try {
      if (intent.kind === "addSection") {
        await api.addPartCategory(
          { key: intent.key, label: intent.label, shelf: intent.shelf, color: intent.color },
          user
        );
        told = `Section “${intent.label}” created, code ${intent.key}.`;
      } else if (intent.kind === "renameSection") {
        await api.updatePartCategory(intent.key, { label: intent.to });
        told = `Renamed to “${intent.to}”. Its code is still ${intent.key}.`;
      } else if (intent.kind === "removePart") {
        /* The reason text is the sentence somebody typed, word for word. A
           removal is read back years later out of stock_movements, and "damaged"
           on its own does not say who decided that or how it was put — the
           instruction does both. */
        const info = {
          disposal: intent.disposal || null,
          reason: `Instruction: ${typed}`,
        };
        if (intent.codes.length === 1) {
          /* No email for one part, on purpose: that is what Remove on the
             Inventory screen does too, and a channel that only shouts when the
             removal came from this box would read as this box being the
             dangerous one. Staff Activity has it either way. */
          const { code, name } = await api.deleteItem(intent.codes[0], user, info);
          told = `${code} removed${name ? ` — ${name}` : ""}. ${
            intent.disposalLabel ? `${intent.disposalLabel}.` : "Where it went was not recorded."
          } The ledger still has it.`;
        } else {
          /* One notification and one email for the batch, which is what
             deleteItemsBulk is for. Each part still gets its own ledger line. */
          const { gone, failed } = await api.deleteItemsBulk(intent.codes, user, info);
          api.emailBatch("delete", gone, user);
          if (failed.length) {
            problem = `${gone.length} of ${intent.codes.length} removed. These didn't: ${failed
              .map((f) => f.code)
              .join(", ")}. They are still on the shelf list — read it again and retry.`;
            setErr(problem);
          } else {
            told = `${gone.length} parts removed. ${
              intent.disposalLabel ? `${intent.disposalLabel}.` : "Where they went was not recorded."
            } The ledger still has all of them.`;
          }
        }
      } else if (intent.kind === "stockList") {
        /* Make the missing sections, then hand the list over. Nothing about the
           STOCK is saved here — that is the checking screen's Save button, one
           screen along, with every line on show.

           One at a time, and a failure stops nothing else. Whatever was created
           is real; the box keeps the words, the section list refreshes below, and
           pressing again offers only the ones still missing — because a section
           that now exists stops being something to create. */
        const made = [];
        const failed = [];
        for (const sec of intent.newSections) {
          try {
            await api.addPartCategory(
              { key: sec.key, label: sec.label, shelf: sec.shelf, color: sec.color },
              user
            );
            made.push(sec);
          } catch (e) {
            failed.push(`${sec.label} (${e?.message || "didn't save"})`);
          }
        }
        if (failed.length) {
          problem = `${made.length} of ${intent.newSections.length} sections created. These didn't: ${failed.join("; ")}. The list is still in the box — press again to try the rest.`;
          setErr(problem);
        } else {
          told = made.length
            ? `${made.length} section${made.length === 1 ? "" : "s"} created (${made
                .map((m) => `${m.label} — ${m.key}`)
                .join(", ")}). The list is open for checking — nothing is saved until you press Save there.`
            : `${intent.count} line${intent.count === 1 ? "" : "s"} open for checking. Nothing is saved until you press Save there.`;
        }
      } else if (intent.kind === "setField") {
        const reason = `Instruction: ${typed}`;
        /* One at a time, and the failures are counted rather than swallowed.
           A bulk change that half-worked and reported success is how a stock
           list stops matching the shelf. */
        const changed = [];
        const failed = [];
        for (const c of intent.changes) {
          try {
            /* batch: true so neither call announces itself. Each part still
               gets its own ledger line — the movement is the record of what
               happened to that part and is never summarised away. */
            if (intent.field === "qty") {
              await api.adjustQty(c.code, intent.value, reason, user, { batch: true });
            } else {
              await api.updateItem(c.code, { price: intent.value }, user, {
                batch: true,
                reason: `Price set to ${intent.value} — ${reason}`,
              });
            }
            changed.push({ code: c.code, name: c.name, qty: intent.field === "qty" ? intent.value : null });
          } catch (e) {
            failed.push(c.code);
          }
        }
        /* One notification for the whole change, not one per part. A batch of
           forty individually-announced adjustments buries everything else that
           happened today. */
        if (changed.length) {
          try {
            await api.addBatchNotification({
              type: "adjust",
              by_name: user,
              parts: changed,
              /* `name` is the column the feed prints as the summary line, and
                 the notifications table has no free-text column to put the
                 instruction in — so the instruction IS the summary. Overriding
                 it rather than adding a field keeps this working on a database
                 that hasn't had any migration run. */
              extra: {
                name: `${changed.length} part${changed.length === 1 ? "" : "s"} — ${
                  intent.field === "qty" ? "quantity" : "price"
                } set to ${intent.value} (“${typed}”)`,
                /* On a stock batch `qty` means "this many pieces came in". An
                   adjustment adds nothing, so a number here would be read as
                   stock arriving that never did. The figure is in the summary
                   line above, where it can't be mistaken for an intake. */
                qty: null,
              },
            });
          } catch {
            /* The change itself went through; a missing summary line is not
               worth telling the shop the change failed. */
          }
        }
        const ok = changed.length;
        if (failed.length) {
          problem = `${ok} of ${intent.changes.length} changed. These didn't: ${failed.join(", ")}. Nothing else was touched — read the list again and retry.`;
          setErr(problem);
        } else {
          told = `${ok} part${ok === 1 ? "" : "s"} changed. ${
            intent.field === "qty" ? "Each one is in the ledger as an adjustment." : ""
          }`;
        }
      }
      if (onChanged) await onChanged();
      /* Written into the transcript either way. What was changed on Tuesday, and
         what half-failed on Wednesday, is exactly what somebody comes back
         looking for — and a toast that faded an hour ago cannot tell them. */
      push([
        { role: "you", text: typed },
        problem
          ? { role: "shop", kind: "note", title: "Partly done", lines: [problem] }
          : { role: "shop", kind: "done", title: "Done", lines: [told] },
      ]);
      // Keep what was typed when something failed, so it can be retried as-is.
      if (!problem) setText("");
      /* Over to the checking screen, carrying the words exactly as they were
         typed. The list is read again there, against the section list that has
         just been refreshed by onChanged above — which is what puts the lines
         into the sections this press created. Last, so a failure to create a
         section leaves you here reading why instead of on another screen. */
      if (intent.kind === "stockList" && !problem) onGo?.("bulk", { text: typed });
    } catch (e) {
      /* The message from the database is shown as it comes. api.js already
         turns the ones that matter into readable English (a duplicate code, a
         table that hasn't been created yet), and inventing a friendlier
         sentence here would hide which of those it was. */
      setErr(e?.message || "That didn't save. Check your connection and try again.");
    } finally {
      setBusy(false);
      /* Disarmed either way. On a half-failed removal the sentence stays in the
         box to be retried, and an armed button surviving that would remove the
         rest on a single press. */
      setSure(false);
    }
  };

  const canSend = isAnswer;

  return (
    <div
      className={`bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3 ${
        fill ? "flex-1 min-h-0 flex flex-col" : "mt-6"
      }`}
    >
      <div className="flex items-center gap-2 mb-1">
        <Wand2 size={16} className="text-[#2563EB]" />
        <span className="font-bold uppercase tracking-wide text-xs text-[#1B2430]">
          Ask or tell the system
        </span>
        {chat.length > 0 && (
          <button
            onClick={() => { setChat(clearChat()); setToggled([]); }}
            className="ml-auto text-[10px] text-[#5A6472] flex items-center gap-1"
          >
            <Trash2 size={11} /> Clear chat
          </button>
        )}
      </div>
      {/* The description is what teaches the box, so it stays until there is a
          conversation to read instead. In the Staff Feed it would otherwise eat
          the height the transcript needs. */}
      {(!fill || chat.length === 0) && (
        <p className="text-xs text-[#5A6472] mb-2">
          Ask what sold, what is on the shelf or who owes money — or how any part of this app
          works. Tell it to add a section, set quantities and prices across many parts, take a
          part off the list by its code, or open the screen that makes a report, statement or
          receipt. Or paste a whole list of stock, one part to a line: it files each line under
          the right section and creates the sections it has none for. Anything that changes
          stock shows you the full list first, and removing asks twice.
        </p>
      )}

      {/* ---- the conversation, cut into days ----
           Capped and scrolling, because a day of a busy shop asking things would
           otherwise push the box itself off the bottom of the phone. It is scrolled
           to the newest message whenever one arrives — an answer that lands out of
           sight reads as nothing having happened. */}
      {(groups.length > 0 || fill) && (
        <div
          ref={scroller}
          className={`mb-3 space-y-2 overflow-y-auto ${
            fill ? "flex-1 min-h-0" : "max-h-[26rem]"
          }`}
        >
          {fill && groups.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center text-xs text-[#5A6472] gap-1.5 py-6">
              <Wand2 size={22} className="text-[#DEE3E9]" />
              <span>Nothing asked yet. Type a question, or tap one below.</span>
            </div>
          )}
          {groups.map((g) => (
            <div key={g.key}>
              <button
                onClick={() => flipDay(g.key)}
                className="w-full flex items-center gap-1.5 text-[10px] uppercase tracking-wide font-bold text-[#5A6472] border-b border-[#DEE3E9] pb-1"
              >
                {isOpen(g) ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                {g.label}
                <span className="font-normal normal-case tracking-normal ml-auto">
                  {daySummary(g)}
                </span>
              </button>
              {isOpen(g) && (
                <div className="space-y-2 pt-2">
                  {g.items.map((m) =>
                    m.role === "you" ? (
                      <div key={m.id} className="flex justify-end">
                        <div className="max-w-[88%] bg-[#2563EB] text-[#F3F5F8] rounded-md rounded-br-none px-2.5 py-1.5 text-xs break-words">
                          {m.text}
                        </div>
                      </div>
                    ) : (
                      <div
                        key={m.id}
                        className={`border rounded-md rounded-tl-none p-2.5 ${
                          m.kind === "done"
                            ? "border-[#1E9E6A]/40 bg-[#1E9E6A]/[0.06]"
                            : "border-[#DEE3E9] bg-[#F3F5F8]"
                        }`}
                      >
                        <AnswerBody m={m} onGo={onGo} />
                        <div className="text-[9px] text-[#5A6472] mt-1">
                          {new Date(m.ts).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Everything from here down is the composer, held together so it keeps its
          own height when this box is stretched to fill a screen — a preview of
          forty parts about to change must never squeeze the button off the
          bottom. */}
      <div className={fill ? "shrink-0" : ""}>
      <textarea
        value={text}
        onChange={(e) => { setText(e.target.value); setErr(""); }}
        onKeyDown={(e) => {
          /* Enter sends, Shift+Enter makes a new line. A question is one line
             nine times out of ten, and reaching for a button after every one is
             what stops people asking a second. */
          if (e.key === "Enter" && !e.shiftKey && canSend) {
            e.preventDefault();
            askIt();
          }
        }}
        rows={2}
        placeholder="e.g. what sales were made today"
        className={`${inputCls} resize-none`}
      />

      {/* Examples, tappable. A box with no examples gets typed into once,
          misunderstood once, and never used again — so they cover both halves,
          or it teaches the shop it only does one of them. */}
      {!text.trim() && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {ASK_EXAMPLES.map((ex) => (
            <button
              key={ex}
              onClick={() => setText(ex)}
              className="text-[11px] px-2 py-1 rounded-full border border-[#DEE3E9] text-[#5A6472] bg-[#F3F5F8] active:scale-[0.98]"
            >
              {ex}
            </button>
          ))}
        </div>
      )}

      {/* What an ORDER would do, shown before there is anything to press.
          Answers are not previewed here — they go into the conversation above
          when they are asked, so they stay readable while the next thing is
          typed. */}
      {actionable && (
        <div
          className={`mt-3 border rounded-md p-2.5 ${
            /* Red for a removal, blue for everything else. The colour is the one
               part of this panel somebody takes in before reading it. */
            intent.kind === "removePart"
              ? "border-[#DC3B2E]/40 bg-[#DC3B2E]/[0.05]"
              : "border-[#2563EB]/30 bg-[#2563EB]/[0.04]"
          }`}
        >
          <ul className="text-xs text-[#1B2430] space-y-1">
            {intent.lines.map((l, i) => (
              <li key={i} className="flex gap-1.5">
                {intent.kind === "removePart" ? (
                  <Trash2 size={13} className="text-[#DC3B2E] mt-0.5 shrink-0" />
                ) : (
                  <Check size={13} className="text-[#2563EB] mt-0.5 shrink-0" />
                )}
                <span>{l}</span>
              </li>
            ))}
          </ul>

          {/* Every part that would go, with the count and the price beside it.
              Two parts of the same model read identically apart from the last
              four digits, so the code is the thing set in the fixed-width type
              and the thing to check against the label in your hand. */}
          {intent.kind === "removePart" && (
            <div className="mt-2 max-h-52 overflow-y-auto border-t border-[#DEE3E9] pt-2 space-y-0.5">
              {intent.parts.map((p) => (
                <div key={p.code} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono text-[#DC3B2E] shrink-0">{p.code}</span>
                  <span className="text-[#5A6472] truncate flex-1">{p.name}</span>
                  <span className="text-[#1B2430] shrink-0">
                    {p.qty} pc{p.qty === 1 ? "" : "s"}
                    {p.price ? ` · KES ${p.price.toLocaleString()}` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* The sections a pasted list would create, with the code each one gets
              and how many lines land in it. The code is the part that cannot be
              taken back later — it is stamped into every part filed there — so it
              is shown here rather than announced afterwards. */}
          {intent.kind === "stockList" && intent.newSections.length > 0 && (
            <div className="mt-2 border-t border-[#DEE3E9] pt-2 space-y-0.5">
              {intent.newSections.map((sec) => (
                <div key={sec.key} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono text-[#2563EB] shrink-0">{sec.key}</span>
                  <span className="text-[#1B2430] truncate flex-1">{sec.label}</span>
                  <span className="text-[#5A6472] shrink-0">
                    Shelf {sec.shelf} · {sec.lines} line{sec.lines === 1 ? "" : "s"}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Every part it would change, named, with the old figure beside the
              new one. This is the list that makes a wrong reading obvious. */}
          {intent.kind === "setField" && (
            <div className="mt-2 max-h-52 overflow-y-auto border-t border-[#DEE3E9] pt-2">
              {intent.changes.map((c) => (
                <div key={c.code} className="flex items-center justify-between gap-2 text-[11px] py-0.5">
                  <span className="font-mono text-[#2563EB] shrink-0">{c.code}</span>
                  <span className="text-[#5A6472] truncate flex-1">{c.name}</span>
                  <span className="text-[#1B2430] shrink-0">
                    {intent.field === "price" ? `KES ${c.from.toLocaleString()}` : c.from}
                    {" → "}
                    <span className="font-bold">
                      {intent.field === "price" ? `KES ${c.to.toLocaleString()}` : c.to}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          )}

          {intent.heavy && (
            <div
              className={`mt-2 text-[11px] flex gap-1.5 ${
                intent.kind === "removePart" ? "text-[#DC3B2E]" : "text-[#B45309]"
              }`}
            >
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              <span>
                {intent.kind === "removePart"
                  ? "Nothing on this screen puts a removed part back. Check the code against the label in your hand before you press."
                  : `That is ${intent.changes.length} parts at once — nearly the whole list. Read it through before you press.`}
              </span>
            </div>
          )}

          {intent.needsMigration && (
            <div className="mt-2 text-[11px] text-[#5A6472]">
              Sections are stored in the database. If this comes back saying the table is
              missing, the one-off <span className="font-mono">part_categories.sql</span> hasn't
              been run yet.
            </div>
          )}
        </div>
      )}

      {/* Understood, but nothing would change — worth saying, because silence
          reads as "it didn't understand me". */}
      {intent.kind === "nothingToDo" && (
        <div className="mt-3 text-xs text-[#5A6472] flex gap-1.5">
          <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#1E9E6A]" />
          <span>{intent.why}</span>
        </div>
      )}

      {/* Understood, but the words fit more than one part. This is the "asking"
          half of removing something by name: the parts are listed and one is
          tapped, rather than the box choosing for you. Tapping writes the code
          into the field, so what is about to happen is still read and still
          pressed — the tap picks the part, it does not do the removing. */}
      {intent.kind === "pickOne" && (
        <div className="mt-3 border border-[#B45309]/40 bg-[#B45309]/[0.05] rounded-md p-2.5">
          <div className="text-xs text-[#1B2430] flex gap-1.5">
            <AlertCircle size={13} className="mt-0.5 shrink-0 text-[#B45309]" />
            <span>{intent.why}</span>
          </div>
          <div className="mt-2 max-h-52 overflow-y-auto border-t border-[#DEE3E9] pt-2 space-y-1">
            {intent.choices.map((p) => (
              <button
                key={p.code}
                onClick={() => setText(`remove ${p.code}`)}
                className="w-full flex items-center justify-between gap-2 text-[11px] text-left rounded px-1.5 py-1 bg-[#FFFFFF] border border-[#DEE3E9] active:scale-[0.99]"
              >
                <span className="font-mono text-[#DC3B2E] shrink-0">{p.code}</span>
                <span className="text-[#5A6472] truncate flex-1">{p.name}</span>
                <span className="text-[#1B2430] shrink-0">
                  {p.qty} pc{p.qty === 1 ? "" : "s"}
                  {p.location ? ` · ${p.location}` : ""}
                </span>
              </button>
            ))}
          </div>
          {intent.more > 0 && (
            <p className="text-[10px] text-[#5A6472] mt-1.5">
              {intent.more} more match as well. Narrow it down, or tick them on Inventory and use
              Remove there.
            </p>
          )}
        </div>
      )}

      {/* Didn't understand, and says why. Never a blank box. */}
      {intent.kind === "unknown" && (
        <div className="mt-3 text-xs text-[#5A6472] flex gap-1.5">
          <AlertCircle size={13} className="mt-0.5 shrink-0 text-[#B45309]" />
          <span>{intent.why}</span>
        </div>
      )}

      {blocked && (
        <div className="mt-2 text-xs text-[#B45309] flex gap-1.5">
          <Lock size={13} className="mt-0.5 shrink-0" />
          <span>
            {intent.kind === "setField"
              ? "Changing many parts at once needs edit rights. Ask an admin."
              : intent.kind === "removePart"
              ? "Taking a part off the stock list needs the same permission as Remove on the Inventory screen. Ask an admin — the database refuses it too, not just this button."
              : intent.kind === "stockList"
              ? `${intent.newSections.length} line${
                  intent.newSections.length === 1 ? "" : "s"
                } of this list need a section that doesn't exist yet, and only an admin can make one. Open Add a List of Parts and paste it there — the lines will save into the sections that do exist, and an admin can place the rest afterwards.`
              : "Only an admin can add or rename a section — its code is stamped into every part filed there."}
          </span>
        </div>
      )}

      {err && (
        <div className="mt-2 text-xs text-[#DC3B2E] flex gap-1.5">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" /> <span>{err}</span>
        </div>
      )}

      {/* One button, because the person typing does not think of asking and
          telling as two different tools. Its wording is the difference: "Ask"
          reads nothing back, and "Change 12 parts" says exactly how many. */}
      {(canSend || (actionable && !blocked)) && (
        <button
          onClick={
            /* A removal takes two presses. The first arms it and the wording
               changes to say so out loud; only the second one calls the
               database. Anything else here still goes on one press, because
               anything else here can be typed again. */
            !actionable ? askIt : intent.kind !== "removePart" || sure ? run : () => setSure(true)
          }
          disabled={busy}
          className={`mt-3 w-full font-bold uppercase tracking-wide rounded-md py-2.5 flex items-center justify-center gap-2 active:scale-[0.99] transition-transform disabled:opacity-60 ${
            intent.kind === "removePart"
              ? "bg-[#DC3B2E] text-[#F3F5F8]"
              : "bg-[#2563EB] text-[#F3F5F8]"
          }`}
        >
          {busy ? (
            <Loader2 size={16} className="animate-spin" />
          ) : intent.kind === "removePart" ? (
            <Trash2 size={16} />
          ) : actionable ? (
            <Check size={16} />
          ) : (
            <Send size={16} />
          )}
          {busy
            ? "Working…"
            : intent.kind === "removePart"
            ? sure
              ? intent.codes.length === 1
                ? `Yes — take ${intent.codes[0]} off for good`
                : `Yes — take all ${intent.codes.length} off for good`
              : intent.confirm
            : actionable
            ? intent.confirm
            : "Ask"}
        </button>
      )}
      {/* Said under the armed button, not inside it, so the button keeps one
          line of wording on a narrow phone. */}
      {intent.kind === "removePart" && sure && !busy && (
        <p className="mt-1.5 text-[11px] text-[#5A6472] text-center">
          Press again to remove, or{" "}
          <button onClick={() => setSure(false)} className="underline font-semibold">
            leave it on the shelf
          </button>
          .
        </p>
      )}
      </div>
    </div>
  );
}

/* ======================= ADD ITEM ======================= */
export function AddItemTab({ items, categories, sales = [], salesReady = true, onAdd, onAddStock, user, admin = false, canEdit = false, canDelete = false, onChanged, onGo }) {
  const [cat, setCat] = useState(categories[0]?.key || "");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [series, setSeries] = useState("");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");
  const [condition, setCondition] = useState(CONDITIONS[0]);
  const [side, setSide] = useState(SIDES[0]);
  const [color, setColor] = useState("");
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("");
  /* For doors and the other two-ended sections: how many of EACH position, typed
     in one go ("front right: 2"). Saved as one part per position that has a
     count, so each keeps its own code and its own number on the shelf. */
  const [posQty, setPosQty] = useState({});
  /* Other parts for the SAME car, ticked from the suggestion list and saved in
     the same go: { HDL: { counts: { Left: "2" }, qty: "", price: "" } }. A part is
     ticked when it has a key here. */
  const [extras, setExtras] = useState({});
  /* Blank, not "3". A pre-filled 3 was never a decision anybody made — it just
     sat in the box — and it put every one-off body part into the reorder list for
     ever. Blank means "warn me when it's finished", which is right for a part the
     shop holds one of. Type a number only for something that has to be reordered
     before it runs out. */
  const [min, setMin] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [rack, setRack] = useState("");
  const [shelf, setShelf] = useState("");
  const [bin, setBin] = useState("");
  const [notes, setNotes] = useState("");
  const [images, setImages] = useState([]); // data URLs
  const [err, setErr] = useState("");

  const brandModels = BRANDS.find((b) => b.name.toLowerCase() === brand.toLowerCase())?.models || [];
  /* Doors take four counts, headlights / tail lights / mirrors take Left and
     Right, anything else is one count (null). */
  const gridPositions = gridPositionsFor(cat);
  /* PARTS TO SUGGEST FOR THIS CAR. First whatever the shop already holds for the
     same make and model (any year), most-filed first, then the usual body parts.
     Nothing is ticked for you: the list only saves remembering what to ask. */
  const suggested = useMemo(() => {
    if (!brand.trim() && !model.trim()) return [];
    const n = (v) => String(v || "").trim().toLowerCase();
    const tally = new Map();
    for (const it of items) {
      if (n(it.brand) !== n(brand) || n(it.model) !== n(model)) continue;
      tally.set(it.cat, (tally.get(it.cat) || 0) + 1);
    }
    const known = new Set(categories.map((c) => c.key));
    const order = [...tally.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
    const usual = ["DOR", "HDL", "TLL", "BNT", "BOT", "FBM", "RBM", "SMI", "SMN", "GRL", "WNL", "WNR"];
    return [...new Set([...order, ...usual])]
      .filter((k) => k !== cat && known.has(k))
      .slice(0, 12)
      .map((k) => ({ key: k, label: categories.find((c) => c.key === k)?.label || k, filed: tally.get(k) || 0 }));
  }, [items, categories, brand, model, cat]);
  const toggleExtra = (k) =>
    setExtras((prev) => {
      const next = { ...prev };
      if (next[k]) delete next[k];
      else next[k] = { counts: {}, qty: "", price: "" };
      return next;
    });
  const patchExtra = (k, patch) => setExtras((prev) => ({ ...prev, [k]: { ...prev[k], ...patch } }));
  /* The side an extra part with no positions is filed under. */
  const plainSideFor = (k) => (k === "WNL" ? "Left" : k === "WNR" ? "Right" : "Not Applicable");
  /* The side belongs in the preview because it belongs in the saved code. Left
     out, the label staff were shown ("DOR-HON-CRV-XX-0293") was not the label
     that got printed ("DOR-HON-CRV-XX-FL-0293"). */
  const previewCode = generateCode({ cat, brand, model, yearFrom, side }, items);
  const previewLoc = formatLocation({ warehouse, rack, shelf, bin });

  const onFiles = (fileList) => {
    const files = Array.from(fileList).slice(0, 4);
    Promise.all(files.map(readImageCompressed)).then((urls) =>
      setImages((prev) => [...prev, ...urls].slice(0, 4))
    );
  };

  const submit = async () => {
    // Only need something to identify the part — brand or model. Everything
    // else (price, quantity, year, colour…) is optional and can be filled later.
    if (!brand.trim() && !model.trim()) {
      setErr("Enter at least a brand or a model so the part can be identified.");
      return;
    }
    /* The one detail that is not optional, and only for the sections that need
       it. A door saved as just "Left" does not say which of the two left doors
       it is - the shop has 90 filed that way already and no way to tell them
       apart on the shelf. Everything else here can be filled in later; this
       can't, because nobody will remember. */
    const byPosition = !!gridPositions;
    const chosenPositions = byPosition
      ? gridPositions.filter((p) => Number(posQty[p]) > 0)
      : [];
    const needs = byPosition ? [] : sideMissing(cat, side);
    if (byPosition && !chosenPositions.length) {
      setErr(`Type how many there are for at least one position - for example ${gridPositions[gridPositions.length > 2 ? 1 : 0]}: 2.`);
      return;
    }
    for (const k of Object.keys(extras)) {
      const ex = extras[k];
      const gp = gridPositionsFor(k);
      const total = gp ? gp.reduce((n, p) => n + (Number(ex.counts?.[p]) || 0), 0) : Number(ex.qty) || 1;
      if (total < 1) {
        setErr(`Type a count for ${categories.find((c) => c.key === k)?.label || k}, or untick it.`);
        return;
      }
    }
    if (needs.length) {
      setErr(`Say ${needs.join(" and ")} for this part - it is the only thing that tells it from the other one.`);
      return;
    }
    setErr("");
    const labelOf = (k) => categories.find((c) => c.key === k)?.label || "";
    const catLabel = labelOf(cat);
    const nameParts = [brand.trim(), model.trim()].filter(Boolean).join(" ");
    const build = (theSide, howMany, forCat = cat, forPrice = price) => ({
      cat: forCat,
      brand: brand.trim(),
      model: model.trim(),
      series: series.trim(),
      // Unknown stays unknown. This used to default to the current year,
      // which quietly recorded every yearless part as a brand-new model.
      yearFrom: Number(yearFrom) || null,
      yearTo: Number(yearTo) || Number(yearFrom) || null,
      condition,
      side: theSide,
      color: color.trim(),
      name:
        `${labelOf(forCat)}${nameParts ? " — " + nameParts : ""}${
          color.trim() ? ` (${color.trim()})` : ""
        }`.trim(),
      price: Number(forPrice) || 0,
      /* A part being written into the system is a part the shop is holding, so
         one is the smallest true quantity. Blank used to save as 0, and "0 in
         stock" on a shelf that has the part on it reads as sold out - staff
         turned customers away over it. Only a sale or a deduction reaches zero. */
      qty: Math.max(1, howMany != null ? Number(howMany) || 0 : Number(qty) || 0),
      /* Blank stays blank rather than becoming a number — see reorderLevel() in
         data.js. Left empty, the part is only flagged once it's finished, which
         is what "one bonnet on the shelf" needs. */
      min: min.trim() === "" ? null : Number(min) || LOW_STOCK_THRESHOLD,
      location: previewLoc,
      notes: notes.trim(),
      images: forCat === cat ? images : [],
      status: "Active",
    });
    /* What is to be saved, as (side, how many) lines. A pair is two parts, Left and
       Right, each with its own code and count, so one can be sold while the other
       stays on the shelf with its side on it. A door position is one part holding
       however many were typed: Front Right x2 is one part, not two and not a note. */
    const each = Math.max(1, Number(qty) || 0);
    const mainPlan = byPosition
      ? chosenPositions.map((p) => ({ side: p, n: Number(posQty[p]) }))
      : canSplitPair(cat, side)
        ? [{ side: "Left", n: each }, { side: "Right", n: each }]
        : [{ side, n: each }];
    const plan = mainPlan.map((l) => ({ ...l, cat, price }));
    /* The ticked extras, as the same kind of line: one per position that has a
       count, or one line for a part with no positions. */
    for (const k of Object.keys(extras)) {
      const ex = extras[k];
      const gp = gridPositionsFor(k);
      if (gp) {
        for (const p of gp) {
          const c = Number(ex.counts?.[p]) || 0;
          if (c > 0) plan.push({ cat: k, side: p, n: c, price: ex.price });
        }
      } else {
        plan.push({ cat: k, side: plainSideFor(k), n: Math.max(1, Number(ex.qty) || 0), price: ex.price });
      }
    }

    /* THE SAME PART, ALREADY ON THE SHELF. Same section, car, years, side,
       condition and colour is the same part - a second front-right door for the
       same car should raise the count of the first, not become a second line
       that has to be found and added up. Ask once per line: "keep it separate" is
       a real answer (a different supplier, a different bin). All the questions are
       asked BEFORE anything is saved, so cancelling halfway leaves nothing half-done. */
    const yf = Number(yearFrom) || null;
    const yt = Number(yearTo) || yf;
    const norm = (v) => String(v || "").trim().toLowerCase();
    const sameAs = (it, sd, ofCat) =>
      it.cat === ofCat && norm(it.brand) === norm(brand) && norm(it.model) === norm(model) &&
      (Number(it.yearFrom) || null) === yf && (Number(it.yearTo) || Number(it.yearFrom) || null) === yt &&
      norm(it.side) === norm(sd) && norm(it.condition) === norm(condition) && norm(it.color) === norm(color);
    if (onAddStock) {
      for (const line of plan) {
        const found = items.find((it) => sameAs(it, line.side, line.cat));
        if (!found) continue;
        const merge = await askConfirm({
          title: "Already on the shelf",
          message:
            `You already have ${found.qty} of ${[line.side === "Not Applicable" ? "" : line.side, labelOf(line.cat)].filter(Boolean).join(" ")} for ` +
            `${nameParts}${yf ? ` ${yf}${yt && yt !== yf ? "–" + yt : ""}` : ""} (${found.code}). ` +
            `Add ${line.n} to it, or save these as a separate part?`,
          confirmLabel: `Add ${line.n} to it`,
          cancelLabel: "Save separately",
        });
        if (merge) line.mergeInto = found.code;
      }
    }
    for (const line of plan) {
      if (line.mergeInto) await onAddStock(line.mergeInto, line.n);
      else await onAdd(build(line.side, line.n, line.cat, line.price));
    }
    // reset
    setPosQty({});
    setExtras({});
    setBrand(""); setModel(""); setSeries(""); setYearFrom(""); setYearTo("");
    setColor(""); setPrice(""); setQty(""); setNotes(""); setImages([]);
    setWarehouse(""); setRack(""); setShelf(""); setBin("");
  };

  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow="New part" title="Add New Item" />

      <div className="text-[#5A6472] text-xs mb-4 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3">
        Only a <span className="font-semibold text-[#1B2430]">brand or model</span> is required.
        Fill in whatever else you know now — price, year, colour and photos can all be
        added or edited later from Edit Parts and Add Stock. Quantity starts at{" "}
        <span className="font-semibold text-[#1B2430]">1</span> if you leave it blank: the part
        is here, so it is in stock.
      </div>

      <Field label="Category / section">
        <select value={cat} onChange={(e) => setCat(e.target.value)} className={inputCls}>
          <CategoryOptions categories={categories} shelf />
        </select>
      </Field>

      <div className="flex gap-3">
        <div className="flex-1">
          <Field label="Vehicle brand">
            <input
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Toyota"
              list="brand-list"
              className={inputCls}
            />
            <datalist id="brand-list">
              {BRANDS.map((b) => (
                <option key={b.name} value={b.name} />
              ))}
            </datalist>
          </Field>
        </div>
        <div className="flex-1">
          <Field label="Model">
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Axela"
              list="model-list"
              className={inputCls}
            />
            <datalist id="model-list">
              {brandModels.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </Field>
        </div>
      </div>

      <div className="flex gap-3">
        <div className="flex-1">
          <Field label="Series (optional)">
            <input value={series} onChange={(e) => setSeries(e.target.value)} placeholder="BM" className={inputCls} />
          </Field>
        </div>
        <div className="flex-1">
          <Field label="Year from">
            <input type="number" value={yearFrom} onChange={(e) => setYearFrom(e.target.value)} placeholder="leave blank if unknown" className={inputCls} />
          </Field>
        </div>
        <div className="flex-1">
          <Field label="Year to">
            <input type="number" value={yearTo} onChange={(e) => setYearTo(e.target.value)} placeholder="2018" className={inputCls} />
          </Field>
        </div>
      </div>

      <div className="flex gap-3">
        <div className="flex-1">
          <Field label="Condition">
            <select value={condition} onChange={(e) => setCondition(e.target.value)} className={inputCls}>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </Field>
        </div>
        {!gridPositions && (
          <div className="flex-1">
            <Field label="Side">
              <select value={side} onChange={(e) => setSide(e.target.value)} className={inputCls}>
                {sidesFor(cat, side).map((s) => (
                  <option key={s} value={s}>{s === "Pair" && canSplitPair(cat, "Pair") ? "Pair — saves Left + Right as 2 parts" : s}</option>
                ))}
              </select>
            </Field>
          </div>
        )}
        <div className="flex-1">
          <Field label="Color">
            <input value={color} onChange={(e) => setColor(e.target.value)} placeholder="Silver" className={inputCls} />
          </Field>
        </div>
      </div>

      {gridPositions && (
        <div className="mb-4 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3">
          <div className="text-[#1B2430] text-sm font-semibold mb-0.5">Which ones, and how many?</div>
          <div className="text-[#5A6472] text-xs mb-3">
            Type the number you have of each {gridPositions.length > 2 ? "position" : "side"}. Leave it empty if you have none.
            Each one is saved as its own part with its own code and count, so the system
            can tell you exactly how many {gridPositions.length > 2 ? "front-right doors" : "left and right ones"} are on the shelf.
          </div>
          <div className="grid grid-cols-2 gap-2">
            {gridPositions.map((p) => (
              <label key={p} className="block">
                <span className="block text-[11px] font-semibold text-[#5A6472] mb-1">{p}</span>
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  value={posQty[p] ?? ""}
                  onChange={(e) => setPosQty((prev) => ({ ...prev, [p]: e.target.value }))}
                  placeholder="0"
                  className={inputCls}
                />
              </label>
            ))}
          </div>
          <div className="text-[#5A6472] text-xs mt-2">
            Total:{" "}
            <span className="font-semibold text-[#1B2430]">
              {gridPositions.reduce((n, p) => n + (Number(posQty[p]) || 0), 0)}
            </span>
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <div className="flex-1">
          <Field label="Price (KES) — optional">
            <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Add later if unknown" className={inputCls} />
          </Field>
        </div>
        {!gridPositions && (
          <div className="flex-1">
            <Field label="Starting qty">
              <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="1" className={inputCls} />
            </Field>
          </div>
        )}
        <div className="flex-1">
          <Field label="Low-stock at" hint="Leave blank to be warned when it's finished. Set a number only for a fast mover you reorder early.">
            <input type="number" min="0" value={min} onChange={(e) => setMin(e.target.value)} placeholder="when finished" className={inputCls} />
          </Field>
        </div>
      </div>

      {suggested.length > 0 && (
        <div className="mb-4 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3">
          <div className="text-[#1B2430] text-sm font-semibold mb-0.5">
            Adding more for {[brand.trim(), model.trim()].filter(Boolean).join(" ")}{Number(yearFrom) ? ` ${yearFrom}${Number(yearTo) && Number(yearTo) !== Number(yearFrom) ? "–" + yearTo : ""}` : ""}?
          </div>
          <div className="text-[#5A6472] text-xs mb-2">
            Tick the parts you also have for this car and they are saved together with this one.
            They share the car, years, condition and colour above; give each its own count and price.
            Parts marked with a number are already on your shelf for this car.
          </div>
          <div className="flex flex-wrap gap-1.5">
            {suggested.map((s) => {
              const on = !!extras[s.key];
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleExtra(s.key)}
                  aria-pressed={on}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-semibold border ${on ? "bg-[#2563EB] text-white border-[#2563EB]" : "bg-white text-[#1B2430] border-[#DEE3E9]"}`}
                >
                  {on ? "✓ " : "+ "}{s.label}{s.filed ? ` (${s.filed})` : ""}
                </button>
              );
            })}
          </div>
          {suggested.filter((s) => extras[s.key]).map((s) => {
            const ex = extras[s.key];
            const gp = gridPositionsFor(s.key);
            return (
              <div key={s.key} className="mt-3 bg-white border border-[#DEE3E9] rounded-md p-2.5">
                <div className="text-xs font-bold text-[#1B2430] mb-1.5">{s.label}</div>
                <div className="grid grid-cols-2 gap-2">
                  {gp ? gp.map((p) => (
                    <label key={p} className="block">
                      <span className="block text-[11px] font-semibold text-[#5A6472] mb-1">{p}</span>
                      <input
                        type="number" min="0" inputMode="numeric" placeholder="0"
                        value={ex.counts?.[p] ?? ""}
                        onChange={(e) => patchExtra(s.key, { counts: { ...ex.counts, [p]: e.target.value } })}
                        className={inputCls}
                      />
                    </label>
                  )) : (
                    <label className="block">
                      <span className="block text-[11px] font-semibold text-[#5A6472] mb-1">How many</span>
                      <input
                        type="number" min="1" inputMode="numeric" placeholder="1"
                        value={ex.qty}
                        onChange={(e) => patchExtra(s.key, { qty: e.target.value })}
                        className={inputCls}
                      />
                    </label>
                  )}
                  <label className="block">
                    <span className="block text-[11px] font-semibold text-[#5A6472] mb-1">Price (KES) — optional</span>
                    <input
                      type="number" min="0" inputMode="numeric" placeholder="Add later"
                      value={ex.price}
                      onChange={(e) => patchExtra(s.key, { price: e.target.value })}
                      className={inputCls}
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Field label="Location (Warehouse / Rack / Shelf / Bin)">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <input value={warehouse} onChange={(e) => setWarehouse(e.target.value)} placeholder="A" className={inputCls} />
          <input value={rack} onChange={(e) => setRack(e.target.value)} placeholder="Rack 03" className={inputCls} />
          <input value={shelf} onChange={(e) => setShelf(e.target.value)} placeholder="Shelf 02" className={inputCls} />
          <input value={bin} onChange={(e) => setBin(e.target.value)} placeholder="Bin 05" className={inputCls} />
        </div>
      </Field>

      <Field label="Images (main / back / damage / extra — up to 4)">
        <label className="flex items-center gap-2 cursor-pointer bg-[#FFFFFF] border border-dashed border-[#DEE3E9] rounded-md px-3 py-3 text-[#5A6472] hover:border-[#2563EB]">
          <ImagePlus size={16} /> <span className="text-sm">Take or upload images</span>
          <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
        </label>
        {images.length > 0 && (
          <div className="flex gap-2 mt-2 flex-wrap">
            {images.map((src, i) => (
              <div key={i} className="relative">
                <img src={src} alt="" className="w-16 h-16 object-cover rounded border border-[#DEE3E9]" />
                <button
                  onClick={() => setImages(images.filter((_, j) => j !== i))}
                  className="absolute -top-1.5 -right-1.5 bg-[#DC3B2E] text-white rounded-full w-5 h-5 flex items-center justify-center"
                >
                  <X size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
      </Field>

      <Field label="Notes">
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Any extra detail…" className={inputCls} />
      </Field>

      <div className="text-xs text-[#5A6472] mb-3 bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
        Auto-generated code:{" "}
        <span className="font-mono text-[#2563EB]">{previewCode}</span>
        <br />
        Location: <span className="font-mono text-[#2563EB]">{previewLoc}</span>
      </div>

      {err && (
        <div className="text-[#DC3B2E] text-sm mb-3 flex items-center gap-1.5">
          <AlertTriangle size={14} /> {err}
        </div>
      )}

      <button
        onClick={submit}
        className="w-full bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
      >
        <Plus size={18} /> Add to inventory
      </button>

      {/* Down at the bottom of the adding screen, which is where the need comes
          up: you go to file a part, there is no section for it, and rather than
          stopping to ask somebody you say so here. */}
      <CommandBox
        items={items}
        categories={categories}
        sales={sales}
        salesReady={salesReady}
        user={user}
        admin={admin}
        canEdit={canEdit}
        canDelete={canDelete}
        onChanged={onChanged}
        onGo={onGo}
      />
    </div>
  );
}

/* ======================= BULK ENTRY =======================
   Paste a list the way it was written - on WhatsApp, in a notebook,
   in a supplier's message - and the shop reads it. Every line becomes
   a row you can correct before anything is saved. Nothing is written
   to the inventory until the Save button is pressed.
*/
/* `initialText` is a list handed over from the Ask-or-tell box, which has already
   read it once and created whatever sections it needed. So this screen opens on
   the CHECKING step with the lines already read, not on the empty paste step with
   the words sitting there waiting for somebody to press Read — a person who has
   just watched the app understand their list would reasonably read that second
   screen as it having forgotten. */
export function BulkAddTab({ items, categories, sales = [], salesReady = true, onAddMany, user, admin = false, canEdit = false, canDelete = false, onChanged, onGo, initialText = "", screen = null }) {
  const [text, setText] = useState(initialText);
  const [rows, setRows] = useState(() =>
    String(initialText || "").trim() ? parsePartsList(initialText, categories) : null
  ); // null = still on the paste step
  const [openId, setOpenId] = useState(null); // which row is expanded for editing
  /* Which rows are ticked, for putting a section on several at once. A fifty-line
     paste where forty lines are headlights was forty taps into forty separate
     dropdowns — which is why lists were being typed into the new-section name box
     instead. Ticking is by row id and not by position: a row can be dropped while
     rows are ticked, and the ticks have to stay on the right lines. */
  const [picked, setPicked] = useState(() => new Set());
  /* WHERE THE LIST GOES, chosen before anything is pasted. "" = let each line
     (or a heading inside the list) say. `forceDest` puts every line there, even
     ones that name another section. */
  const [dest, setDest] = useState("");
  const [forceDest, setForceDest] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null); // { added, failed, codes }
  /* "Saved by mistake?" — one tap takes back the list that was just saved. Two taps
     really: the second asks "are you sure", because it removes a whole list. */
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const undoList = async () => {
    const codes = done?.codes || [];
    if (!codes.length) return;
    setUndoing(true);
    try {
      const { gone } = await api.deleteItemsBulk(codes, user, { disposal: "duplicate", takenBy: "List saved by mistake" });
      await onChanged?.();
      setDone({ ...done, codes: [], removed: gone?.length ?? codes.length });
    } catch (e) {
      setDone({ ...done, undoError: e?.message || String(e) });
    } finally {
      setUndoing(false);
      setConfirmUndo(false);
    }
  };
  /* ---- uploading a document ----
     `docNote` is what the reader made of the file, said in words: how many lines,
     which columns it used, which it left alone, and anything it had to leave out.
     It is shown rather than kept quiet, because a document read wrongly and read
     rightly look identical once the text is in the box. */
  const [reading, setReading] = useState(false);
  const [docNote, setDocNote] = useState("");
  const [docErr, setDocErr] = useState("");
  const fileRef = React.useRef(null);

  /* ---- saying the list out loud ----
     `heard` is the words still being said, shown as they arrive and cleared the
     moment they land in the box. It is not part of the list: a person talking to a
     microphone with no sign that it is hearing them says the whole line again. */
  const [hearing, setHearing] = useState(false);
  const [heard, setHeard] = useState("");
  const [micErr, setMicErr] = useState("");
  const [spoken, setSpoken] = useState(0);
  const micRef = React.useRef(null);
  const micOk = useMemo(() => speechSupported(), []);

  const mic = () => {
    if (!micRef.current) {
      micRef.current = createDictation({
        /* Added to the box, never over it — the same rule as an upload. */
        onLines: (lines) => {
          setText((prev) => appendLines(prev, lines));
          setSpoken((n) => n + lines.length);
          setHeard("");
          setMicErr("");
        },
        onPartial: setHeard,
        onError: (m) => { setMicErr(m); setHeard(""); },
        onStateChange: (s) => { setHearing(s === "on"); if (s === "off") setHeard(""); },
      });
    }
    return micRef.current;
  };

  /* Left listening after somebody walks away from this screen, the microphone stays
     on with nowhere to put what it hears. */
  useEffect(() => () => { try { micRef.current?.stop(); } catch { /* already gone */ } }, []);

  const takeFile = async (file) => {
    if (!file || reading) return;
    setReading(true);
    setDocErr("");
    setDocNote("");
    try {
      const out = await readDocument({ name: file.name, buffer: await file.arrayBuffer() });
      /* Added to whatever is already in the box, never over it. Somebody may have
         typed six lines by hand and then remembered the sheet, and losing those
         six would be this screen's fault. */
      setText((prev) => (prev.trim() ? `${prev.replace(/\s+$/, "")}\n${out.text}` : out.text));
      setDocNote(`${file.name} — ${out.note}`);
    } catch (e) {
      setDocErr(e?.message || "That file could not be read.");
    } finally {
      setReading(false);
      /* Cleared so choosing the same file again still counts as a change. */
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const read = () => {
    /* The microphone goes off on the way to the checking screen. The box it was
       filling is not on that screen, and a microphone still listening to a room
       while nobody can see what it heard is the worst of both. */
    try { micRef.current?.stop(); } catch { /* already gone */ }
    // The shop's own sections are passed in, so "boot light - Toyota Premio"
    // files itself instead of coming back asking which category it is.
    let parsed = parsePartsList(text, categories, dest);
    if (dest && forceDest) parsed = parsed.flatMap((r) => settle({ ...r, cat: dest, catAsk: "" }));
    setRows(parsed);
    setOpenId(null);
    setPicked(new Set());
    setDone(null);
  };

  /* What a row is still missing, worked out in one place because two places would
     eventually disagree — and a row that says it is ready when it is not gets
     saved. Used by the one-row edit and by putting a section on many rows. */
  const recount = (row) => {
    const miss = [];
    if (!row.cat) miss.push("category");
    if (!row.brand) miss.push("brand");
    if (!row.model) miss.push("model");
    // No year is fine - see parsePartLine. It saves as unknown.
    // One rule for the side, shared with the reader - see sideMissing.
    miss.push(...sideMissing(row.cat, row.side));
    return { ...row, missing: miss };
  };

  /* A row whose side becomes "Pair" turns into two rows, Left and Right: a pair
     is two parts, and one of them can be sold while the other stays. */
  const settle = (r) => splitPairRow(recount(r));
  const patch = (id, changes) =>
    setRows((prev) => prev.flatMap((r) => (r.id === id ? settle({ ...r, ...changes }) : [r])));

  /* The same change to a batch of rows, in one pass. Fifty calls to patch() would
     each rebuild the whole list off the previous one, and a section put on forty
     rows must be one thing that happened, not forty. */
  const patchMany = (ids, changes) => {
    const set = ids instanceof Set ? ids : new Set(ids);
    if (!set.size) return;
    setRows((prev) => prev.flatMap((r) => (set.has(r.id) ? settle({ ...r, ...changes }) : [r])));
  };

  /* A dropped row must lose its tick as well, or "the 3 ticked" counts a line
     that is no longer on the screen. */
  const drop = (id) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
    setPicked((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const ready = (rows || []).filter((r) => r.missing.length === 0);
  const needsWork = (rows || []).filter((r) => r.missing.length > 0);

  /* One part per line, which is the whole of the rule: a line is not put beside
     the stock already on the shelf, and it is not put beside the lines above it
     either. Two lines that read the same are two parts. See planRows — the reason
     it works this way, and what it used to do instead, is written there.

     This list is also only ever this shop's list. Nothing is read from or written
     to the other shop's stock, and that is not this screen's doing: every read
     and write is narrowed to the shop signed in at the one place they all go
     through (shopFrom, src/lib/supabase.js). */
  const plans = useMemo(
    () => new Map(planRows(ready, categories).map((p) => [p.id, p.item])),
    [ready, categories]
  );
  const itemFor = (r) => plans.get(r.id) || rowToNewItem(r, categories);

  /* The same part written more than once is NOT a mistake here: each line is one
     more piece of it, and the pieces add up. So this does not warn and does not
     drop anything on its own. It only counts how many lines read the same, so the
     checking screen can say "3 pieces of this" and so somebody who really did type a
     line twice can find it and drop it on purpose. */
  const sameGroups = useMemo(() => {
    const map = new Map();
    for (const r of rows || []) {
      if (!r.brand && !r.model) continue;
      const k = dupKey({ ...r, qty: 0, price: 0, location: "", supplier: "" });
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(r);
    }
    return [...map.values()].filter((g) => g.length > 1);
  }, [rows]);
  const repeatIds = useMemo(() => new Set(sameGroups.flatMap((g) => g.slice(1).map((r) => r.id))), [sameGroups]);
  const dropRepeats = () => {
    setRows((prev) => prev.filter((r) => !repeatIds.has(r.id)));
    setPicked((prev) => new Set([...prev].filter((id) => !repeatIds.has(id))));
  };

  /* Parts and pieces are two different counts and both get said, because neither
     one on its own is the truth. A line that says x3 is ONE part with THREE
     pieces on it: "50 parts" alone hides nine pieces that went onto the shelf,
     and "59" alone promises fifty-nine codes. Blank means one — the part is
     here — which is the same rule the row itself shows. */
  const pieces = ready.reduce((n, r) => n + Math.max(1, Number(r.qty) || 0), 0);

  const save = async () => {
    if (!ready.length) return;
    setSaving(true);
    /* Every ready line, in the order it was written, each one a new part with its
       own code. The whole list goes through one handler now: there is no second
       kind of line left for it to be split into. */
    const res = await onAddMany(ready.map(itemFor));
    setSaving(false);
    setDone({ added: res.added, pieces, failed: res.failed, firstError: res.firstError, codes: res.codes || [] });
    setConfirmUndo(false);
    // Keep only the rows that still need attention, so the screen shows
    // exactly what is left to do.
    setRows(needsWork);
    const left = new Set(needsWork.map((r) => r.id));
    setPicked((prev) => new Set([...prev].filter((id) => left.has(id))));
  };

  /* ---------- step 1: paste ---------- */
  if (rows === null) {
    return (
      <div className="bp-fade-up">
        <SectionTitle eyebrow={screen?.eyebrow || "Bulk entry"} title={screen?.name || "Add a List of Parts"} />

        {/* FIRST, before anything is pasted: where the list goes. */}
        <ListDestination
          categories={categories}
          dest={dest}
          setDest={setDest}
          forceDest={forceDest}
          setForceDest={setForceDest}
          admin={admin}
          user={user}
          onChanged={onChanged}
        />

        <div className="text-[#5A6472] text-xs mb-4 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3 leading-relaxed">
          Write or paste the parts the way you normally say them — one per line,{" "}
          <span className="font-semibold text-[#1B2430]">upload the sheet somebody sent you</span>, or{" "}
          <span className="font-semibold text-[#1B2430]">read them out loud</span>. The shop works
          out the <span className="font-semibold text-[#1B2430]">category, vehicle, year and side</span>{" "}
          by itself, and shows you everything for checking before it saves.
          <div className="mt-2 font-mono text-[11px] text-[#1B2430] bg-white border border-[#DEE3E9] rounded p-2 leading-relaxed">
            Left-hand side side mirror - Honda Fit (2010 model)<br />
            Left-hand side front door - Mazda CX-5 (2012-2016 model)<br />
            Front bumper - Lexus IS 250 (2008 model)<br />
            <br />
            THESE ARE HEADLIGHTS:<br />
            Left-hand side, Toyota Prado 150 (2016 model)<br />
            Right-hand side, Honda Fit (2010 model)
          </div>
          <div className="mt-2">
            <span className="font-semibold text-[#1B2430]">Say the section once, at the top.</span>{" "}
            A line like <span className="font-mono">THESE ARE HEADLIGHTS:</span> — or just{" "}
            <span className="font-mono">HEADLIGHTS:</span> — puts every line under it in that
            section, so you only write the cars. Write the next section the same way when you get
            to it. A line that names its own section keeps it, so nothing is forced.
          </div>
          <div className="mt-2">
            <span className="font-semibold text-[#1B2430]">Write everything you know</span> — it all
            gets kept. Price <span className="font-mono">@ 8500</span>, how many{" "}
            <span className="font-mono">x2</span> or <span className="font-mono">2x</span> or{" "}
            <span className="font-mono">2 pcs</span>, colour <span className="font-mono">silver</span>,
            shelf <span className="font-mono">shelf D-01</span>, where it came from{" "}
            <span className="font-mono">from Ex Japan</span>, and words like{" "}
            <span className="font-mono">brand new</span>, <span className="font-mono">xenon</span>.
            Anything the shop has no field for — “with bracket”, “small crack on the corner” — is
            saved onto the part as a note rather than dropped. Everything is shown for checking on
            the next screen.
          </div>
          <div className="mt-2">
            <span className="font-semibold text-[#1B2430]">Every line is saved as its own part</span>,
            written the way you wrote it. Two lines that read the same are not duplicates — they are
            two pieces, each with its own code, and the pieces add up. A line for a{" "}
            <span className="font-mono">pair</span> or <span className="font-mono">left and right</span>{" "}
            becomes two parts, Left and Right, so one can be sold while the other stays. This list
            is this shop's list only.
          </div>
        </div>

        {/* ---------- UPLOAD A DOCUMENT ----------
            The file is read here in the shop's own browser and turned into the
            lines below. Nothing is sent anywhere and nothing is saved: the text
            lands in the same box, goes through the same reader, and every line is
            shown for checking before one part is written. */}
        <div
          onDragOver={(e) => { e.preventDefault(); }}
          onDrop={(e) => { e.preventDefault(); takeFile(e.dataTransfer?.files?.[0]); }}
          className="mb-4 border border-dashed border-[#DEE3E9] rounded-md p-3 bg-[#FFFFFF]"
        >
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            accept=".csv,.tsv,.txt,.md,.xlsx,.xlsm,.docx,.pdf,.json,.html,.htm,.xls,.doc"
            onChange={(e) => takeFile(e.target.files?.[0])}
          />
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => fileRef.current?.click()}
              disabled={reading}
              className="flex items-center gap-2 bg-[#1B2430] text-[#F3F5F8] text-xs font-bold uppercase tracking-wide rounded-md px-3 py-2 disabled:opacity-50"
            >
              {reading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {reading ? "Reading the file…" : "Upload a document"}
            </button>
            <span className="text-[11px] text-[#5A6472]">
              Excel, Word, CSV, PDF or a text file — or drag it onto this box.
            </span>
          </div>
          <div className="text-[11px] text-[#5A6472] mt-2 leading-relaxed">
            The lines appear below for you to check. Nothing is saved until you say so, and what is
            already typed is kept — an upload is added to it.
            {" "}A photograph of a written list cannot be read: there is no text in a picture.
          </div>

          {docErr && (
            <div className="mt-2 text-xs text-[#DC3B2E] bg-[#FBEAE8] border border-[#DC3B2E] rounded p-2 flex items-start gap-2">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              <span>{docErr}</span>
            </div>
          )}
          {docNote && (
            <div className="mt-2 text-xs text-[#15926A] bg-[#E6F6EF] border border-[#15926A] rounded p-2 flex items-start gap-2">
              <FileText size={13} className="mt-0.5 shrink-0" />
              <span>{docNote}</span>
            </div>
          )}
        </div>

        {/* ---------- SAY THE LIST OUT LOUD ----------
            For counting a shelf with both hands full, which is when a list actually
            gets made. The words go into the same box, through the same reader, onto
            the same checking screen — nothing is saved by talking. */}
        <div className="mb-4 border border-dashed border-[#DEE3E9] rounded-md p-3 bg-[#FFFFFF]">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => { setMicErr(""); if (hearing) mic().stop(); else mic().start(); }}
              disabled={!micOk}
              className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wide rounded-md px-3 py-2 disabled:opacity-50 ${
                hearing ? "bg-[#DC3B2E] text-[#F3F5F8]" : "bg-[#15926A] text-[#F3F5F8]"
              }`}
            >
              {!micOk ? <MicOff size={14} /> : hearing ? <Square size={14} /> : <Mic size={14} />}
              {hearing ? "Stop listening" : "Say the list out loud"}
            </button>
            {hearing ? (
              <span className="text-[11px] font-semibold text-[#15926A] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#DC3B2E] animate-pulse" />
                Listening. One part, then a small pause.
              </span>
            ) : (
              <span className="text-[11px] text-[#5A6472]">
                {micOk
                  ? "One part, then a small pause — the pause starts the next line."
                  : "This browser cannot listen. Use Chrome or Safari, or type the list."}
              </span>
            )}
            {spoken > 0 && (
              <span className="text-[11px] font-semibold text-[#15926A]">
                {spoken} line{spoken !== 1 ? "s" : ""} written down
              </span>
            )}
          </div>

          {/* What it is hearing right now, so nobody talks to a microphone that
              stopped listening two parts ago. */}
          {hearing && (
            <div className="mt-2 text-xs text-[#1B2430] bg-[#EEF2F6] border border-[#DEE3E9] rounded p-2 min-h-[2rem] italic">
              {heard || "Go ahead…"}
            </div>
          )}

          <div className="text-[11px] text-[#5A6472] mt-2 leading-relaxed">
            Say it the way you would say it to somebody:{" "}
            <span className="font-mono text-[#1B2430]">
              left hand side headlight Toyota Premio twenty sixteen at eight thousand five hundred
            </span>
            . Years said as <span className="font-mono">twenty sixteen</span>, prices as{" "}
            <span className="font-mono">at eight thousand five hundred</span>, how many as{" "}
            <span className="font-mono">times two</span>. Say{" "}
            <span className="font-mono">these are headlights</span> once to start a section, and{" "}
            <span className="font-mono">next item</span> if you run two parts together without a
            pause. Every line appears below to be read and corrected before anything is saved.
            {" "}The listening is your browser's own — the same thing the keyboard's microphone key
            uses. This shop sends no recording anywhere.
          </div>

          {micErr && (
            <div className="mt-2 text-xs text-[#DC3B2E] bg-[#FBEAE8] border border-[#DC3B2E] rounded p-2 flex items-start gap-2">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              <span>{micErr}</span>
            </div>
          )}
        </div>


        <Field label="Your list">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            placeholder={"Left-hand side headlight - Toyota Premio 2016\nRear bumper - Nissan Note 2014\n..."}
            className={inputCls + " font-mono text-sm"}
            /* A file dragged onto the big box is read here as well. Left alone, the
               browser would throw the whole page away and open the file instead,
               losing anything already typed — and the big box is the one somebody
               aims at. Dragged TEXT is left to the browser to paste as usual. */
            onDragOver={(e) => { if (e.dataTransfer?.types?.includes("Files")) e.preventDefault(); }}
            onDrop={(e) => {
              const file = e.dataTransfer?.files?.[0];
              if (!file) return;
              e.preventDefault();
              takeFile(file);
            }}
          />
        </Field>

        <button
          onClick={read}
          disabled={!text.trim()}
          className="w-full bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.99] transition-transform"
        >
          <Wand2 size={18} /> Read the list
        </button>

        {/* On this screen too, because pasting a list is exactly when you find
            out a whole family of parts has no section to go in. */}
        <CommandBox
          items={items}
          categories={categories}
          sales={sales}
          salesReady={salesReady}
          user={user}
          admin={admin}
          canEdit={canEdit}
          canDelete={canDelete}
          onChanged={onChanged}
          onGo={onGo}
        />
      </div>
    );
  }

  /* ---------- step 2: check and save ---------- */
  return (
    <div className="bp-fade-up">
      <SectionTitle
        eyebrow="Bulk entry"
        title="Check Before Saving"
        right={
          <button
            onClick={() => { setRows(null); setDone(null); }}
            className="text-xs font-bold uppercase tracking-wide text-[#2563EB] border border-[#DEE3E9] rounded-md px-3 py-2 hover:border-[#2563EB]"
          >
            Back to the list
          </button>
        }
      />

      {done && (
        <div className={`rounded-md p-3 text-sm mb-4 flex items-start gap-2 border ${
          done.failed ? "bg-[#FBEAE8] border-[#DC3B2E] text-[#DC3B2E]" : "bg-[#E6F6EF] border-[#15926A] text-[#15926A]"
        }`}>
          {done.failed ? <AlertTriangle size={15} className="mt-0.5" /> : <Check size={15} className="mt-0.5" />}
          <div>
            <div className="font-semibold">
              {done.added
                ? `${done.added} part${done.added !== 1 ? "s" : ""} added, each with its own code`
                : "Nothing was saved"}
              {/* The pieces only where they differ, and only when nothing failed —
                  a total counted off the rows we tried to save is not the truth
                  about the rows that landed. */}
              {done.added && !done.failed && done.pieces !== done.added
                ? ` — ${done.pieces} pieces in total, counted as the list wrote them`
                : ""}.
            </div>
            {done.failed > 0 && (
              <div className="text-xs mt-0.5">
                {done.failed} could not be saved — {done.firstError || "please try those again"}.
              </div>
            )}
            {done.removed > 0 && (
              <div className="text-xs mt-1 text-[#1B2430]">
                {done.removed} part{done.removed !== 1 ? "s" : ""} taken back out. They are kept in Inventory → Deleted parts, where Undo puts them back.
              </div>
            )}
            {done.undoError && <div className="text-xs mt-1">Could not remove them: {done.undoError}</div>}
            {canDelete && done.codes?.length > 0 && (
              <div className="mt-2 text-[#1B2430]">
                {!confirmUndo ? (
                  <button
                    onClick={() => setConfirmUndo(true)}
                    className="text-[11px] font-bold uppercase tracking-wide rounded px-2.5 py-1.5 border border-[#DC3B2E] text-[#DC3B2E] bg-white"
                  >
                    Saved by mistake? Remove this list
                  </button>
                ) : (
                  <div className="text-xs">
                    Remove all {done.codes.length} part{done.codes.length !== 1 ? "s" : ""} that were just saved?
                    <div className="flex gap-2 mt-1.5">
                      <button
                        onClick={undoList}
                        disabled={undoing}
                        className="text-[11px] font-bold uppercase tracking-wide rounded px-2.5 py-1.5 bg-[#DC3B2E] text-white disabled:opacity-50"
                      >
                        {undoing ? "Removing…" : "Yes, remove them"}
                      </button>
                      <button
                        onClick={() => setConfirmUndo(false)}
                        className="text-[11px] font-bold uppercase tracking-wide rounded px-2.5 py-1.5 border border-[#DEE3E9] bg-white text-[#5A6472]"
                      >
                        Keep them
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="text-center text-[#5A6472] text-sm bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-6">
          Nothing left to check.
        </div>
      ) : (
        <>
          <div className="flex gap-2 mb-4 text-xs flex-wrap">
            {ready.length > 0 && (
              <span className="bg-[#15926A22] text-[#15926A] font-bold rounded px-2 py-1">
                {ready.length} part{ready.length !== 1 ? "s" : ""} ready
              </span>
            )}
            {pieces !== ready.length && (
              <span className="bg-[#15926A22] text-[#15926A] font-bold rounded px-2 py-1">
                {pieces} pieces on the shelf
              </span>
            )}
            {needsWork.length > 0 && (
              <span className="bg-[#DC3B2E22] text-[#DC3B2E] font-bold rounded px-2 py-1">
                {needsWork.length} need{needsWork.length === 1 ? "s" : ""} a detail
              </span>
            )}
          </div>

          {/* Putting a section on many rows at once. This is the answer to the
              thing that made this screen hard: the list comes in with no sections
              on it, and correcting them one dropdown at a time is not work anybody
              finishes. */}
          <BulkAssignBar
            categories={categories}
            rows={rows}
            picked={picked}
            setPicked={setPicked}
            onApply={(ids, catKey) => patchMany(ids, { cat: catKey })}
            admin={admin}
            user={user}
            onChanged={onChanged}
          />

          {ready.length > 0 && (
            <div className="text-xs text-[#5A6472] mb-3 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3 leading-relaxed">
              Each line below is saved as{" "}
              <span className="font-semibold text-[#1B2430]">its own part with its own code</span>,
              exactly as written — two lines that read the same are two parts. Nothing goes onto a
              part already on the shelf. A line that says more than one keeps that number of pieces
              on it, so check the count on each row: it is what the shelf will read. Tap a row to
              correct it, or drop it, before you save.
            </div>
          )}

          {sameGroups.length > 0 && (
            <div className="mb-3 border border-[#DEE3E9] bg-[#EEF2F6] rounded-md p-3 text-xs text-[#5A6472] leading-relaxed">
              <div className="font-semibold text-[#1B2430] mb-1">
                {sameGroups.length} part{sameGroups.length !== 1 ? "s" : ""} written more than once — the pieces add up
              </div>
              {sameGroups.slice(0, 4).map((g) => {
                const r = g[0];
                const n = g.reduce((t, x) => t + Math.max(1, Number(x.qty) || 0), 0);
                return (
                  <div key={r.id}>
                    {[r.brand, r.model, r.side].filter(Boolean).join(" ")}: {g.length} lines = <span className="font-semibold text-[#1B2430]">{n} pieces</span>
                  </div>
                );
              })}
              {sameGroups.length > 4 && <div>…and {sameGroups.length - 4} more</div>}
              <div className="mt-1">
                Nothing is dropped for you. If one line was typed twice by mistake, tick the extra
                ones and drop them here, before they are saved.
              </div>
              <div className="flex gap-2 mt-2 flex-wrap">
                <button
                  onClick={() => setPicked(new Set(repeatIds))}
                  className="text-[11px] font-bold uppercase tracking-wide rounded px-2.5 py-1.5 border border-[#DEE3E9] bg-white text-[#1B2430]"
                >
                  Tick the extra lines
                </button>
                <button
                  onClick={dropRepeats}
                  className="text-[11px] font-bold uppercase tracking-wide rounded px-2.5 py-1.5 border border-[#DC3B2E] text-[#DC3B2E] bg-white"
                >
                  Drop the {repeatIds.size} extra
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2 mb-4">
            {rows.map((r) => (
              /* The tick sits OUTSIDE the row, not inside it: the row's own header
                 is a button, and a button inside a button is a tap that does two
                 things or nothing depending on the phone. */
              <div key={r.id} className="flex items-start gap-2">
                <button
                  onClick={() =>
                    setPicked((prev) => {
                      const next = new Set(prev);
                      next.has(r.id) ? next.delete(r.id) : next.add(r.id);
                      return next;
                    })
                  }
                  className={`mt-2.5 shrink-0 ${picked.has(r.id) ? "text-[#2563EB]" : "text-[#5A6472]"}`}
                  aria-label={picked.has(r.id) ? "Untick this line" : "Tick this line"}
                >
                  {picked.has(r.id) ? <CheckSquare size={18} /> : <Square size={18} />}
                </button>
                <div className="min-w-0 flex-1">
                  <BulkRow
                    row={r}
                    categories={categories}
                    items={items}
                    open={openId === r.id}
                    onToggle={() => setOpenId(openId === r.id ? null : r.id)}
                    onPatch={(c) => patch(r.id, c)}
                    onDrop={() => drop(r.id)}
                  />
                </div>
              </div>
            ))}
          </div>

          {needsWork.length > 0 && (
            <div className="text-xs text-[#5A6472] mb-3 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3">
              The rows marked in red are missing something. Tap one to fill it in — or leave them and
              save the rest now.
            </div>
          )}

          <button
            onClick={save}
            disabled={saving || ready.length === 0}
            className="w-full bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.99] transition-transform"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
            {saving
              ? "Saving…"
              : /* The button says the number of codes it is about to mint, because
                   that is now the only thing it does. */
                ready.length
                ? `Add ${ready.length} part${ready.length !== 1 ? "s" : ""}${
                    pieces !== ready.length ? ` · ${pieces} pieces` : ""
                  }`
                : "Nothing ready to save"}
          </button>
        </>
      )}
    </div>
  );
}

/* ---- WHERE DOES THIS LIST GO? ----
   Picked before the paste, so a list of forty headlights is one choice and then
   forty lines of cars — not forty dropdowns afterwards. A section that does not
   exist yet can be made right here in two taps (a name, then Add): it is chosen
   for you as soon as it exists, so the very next thing to do is paste.

   Nothing is saved from here. The choice only decides what the reader files
   un-named lines under; every line is still shown for checking first. */
function ListDestination({ categories, dest, setDest, forceDest, setForceDest, admin, user, onChanged }) {
  const [making, setMaking] = useState(false);
  const [name, setName] = useState("");
  const [inside, setInside] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const taken = categories.map((c) => c.key);
  const key = suggestCategoryKey(name, taken);
  const chosen = categories.find((c) => c.key === dest);

  const make = async () => {
    const label = name.trim();
    if (!label) { setErr("Give the section a name."); return; }
    if (key.length !== 3) { setErr("No three-letter code left for that name — try another wording."); return; }
    setBusy(true); setErr("");
    try {
      await api.addPartCategory(
        { key, label, shelf: suggestShelf(categories), color: CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length], parent: inside || null },
        user
      );
      setDest(key);
      setMaking(false); setName(""); setInside("");
      await onChanged?.();
    } catch (e) {
      setErr(e.message || String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-4 bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
      <div className="text-xs font-bold uppercase tracking-wide text-[#5A6472] mb-2">
        Step 1 — where does this list go?
      </div>

      <select
        value={dest}
        onChange={(e) => setDest(e.target.value)}
        className={inputCls}
      >
        <option value="">Let the list say (each line, or a heading)</option>
        <CategoryOptions categories={categories} shelf />
      </select>

      {chosen ? (
        <div className="mt-2 text-[11px] text-[#5A6472] leading-relaxed">
          Lines that name no section go into{" "}
          <span className="font-semibold text-[#1B2430]">{categoryPath(categories, chosen.key)}</span> — so
          you only write the cars. A heading inside the list (like{" "}
          <span className="font-mono">FRONT BUMPERS:</span>) still takes over from that line.
          <label className="flex items-center gap-2 mt-2 text-[#1B2430] font-semibold cursor-pointer">
            <input type="checkbox" checked={forceDest} onChange={(e) => setForceDest(e.target.checked)} />
            Put every line here, even ones that name another section
          </label>
        </div>
      ) : (
        <div className="mt-2 text-[11px] text-[#5A6472]">
          Pick a section and every line you paste is filed there. Leave it as is to write the
          section inside the list instead.
        </div>
      )}

      {admin && !making && (
        <button
          onClick={() => { setMaking(true); setErr(""); }}
          className="mt-3 w-full text-xs text-[#2563EB] font-bold uppercase tracking-wide border border-[#2563EB] rounded-md py-2.5 flex items-center justify-center gap-1.5"
        >
          <Plus size={14} /> Create a new section for this list
        </button>
      )}
      {!admin && (
        <div className="mt-2 text-[11px] text-[#5A6472]">
          The section you need is not there? Only an admin can create a new one — ask them, then
          it will appear in this box.
        </div>
      )}

      {making && (
        <div className="mt-3 border-t border-[#DEE3E9] pt-3">
          <div className="flex gap-2 items-end flex-wrap">
            <div className="flex-1 min-w-[10rem]">
              <label className="block text-[11px] font-bold uppercase tracking-wide text-[#5A6472] mb-1">
                Section name
              </label>
              <input
                value={name}
                onChange={(e) => { setName(e.target.value); setErr(""); }}
                onKeyDown={(e) => { if (e.key === "Enter") make(); }}
                placeholder="Main Switches"
                className={inputCls}
                autoFocus
              />
            </div>
            <button
              onClick={make}
              disabled={busy || !name.trim()}
              className="text-[11px] font-bold uppercase tracking-wide rounded px-3 py-2.5 bg-[#2563EB] text-[#F3F5F8] flex items-center gap-1 disabled:opacity-40"
            >
              {busy ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
              {busy ? "Making…" : "Add"}
            </button>
            <button
              onClick={() => { setMaking(false); setErr(""); }}
              className="text-[11px] font-bold uppercase tracking-wide rounded px-3 py-2.5 border border-[#DEE3E9] text-[#5A6472]"
            >
              Cancel
            </button>
          </div>
          <div className="mt-2 flex items-center gap-2 flex-wrap text-[11px] text-[#5A6472]">
            <span>Inside</span>
            <select value={inside} onChange={(e) => setInside(e.target.value)} className={inputCls + " !w-auto !py-1.5 text-xs"}>
              <option value="">Its own section</option>
              {topLevel(categories).map((p) => (
                <option key={p.key} value={p.key}>{p.label} ({p.key})</option>
              ))}
            </select>
            {name.trim() && key && (
              <span>Code <span className="font-mono text-[#2563EB]">{key}-…</span> (cannot be changed later)</span>
            )}
          </div>
          {err && (
            <div className="text-[11px] text-[#DC3B2E] mt-2 flex items-start gap-1.5">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {err}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---- PUTTING A SECTION ON MANY ROWS AT ONCE ----
   Three targets, and they are three separate buttons rather than one button and a
   mode, because "apply" that quietly means something different depending on what
   is ticked is how forty correct rows get overwritten:

     all of them          — the usual case: one paste, one kind of part
     the ones with none   — the second usual case: the reader got most of them
     the ticked ones      — the awkward case: one list, several kinds

   Nothing here saves anything. Every row still goes through the same checking
   screen and the same Save button. */
function BulkAssignBar({ categories, rows, picked, setPicked, onApply, admin, user, onChanged }) {
  const [choice, setChoice] = useState("");
  const [note, setNote] = useState("");
  const [making, setMaking] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newInside, setNewInside] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const none = rows.filter((r) => !r.cat);
  const chosen = categories.find((c) => c.key === choice);

  const apply = (list) => {
    if (!choice || !list.length) return;
    onApply(list.map((r) => r.id), choice);
    setNote(
      `${list.length} line${list.length !== 1 ? "s" : ""} put in ${categoryPath(categories, choice)}.`
    );
    setPicked(new Set());
  };

  /* A section that does not exist yet, made from here. The reason this is on this
     screen and not only in Settings: you find out a section is missing while you
     are holding the list that needs it, and leaving to make one means coming back
     to a screen you have to paste into again. */
  const taken = categories.map((c) => c.key);
  const newKey = suggestCategoryKey(newLabel, taken);
  const makeIt = async () => {
    if (!newLabel.trim()) { setErr("Give the section a name."); return; }
    if (newKey.length !== 3) { setErr("No three-letter code left for that name — try another wording."); return; }
    setBusy(true); setErr("");
    try {
      await api.addPartCategory(
        { key: newKey, label: newLabel.trim(), shelf: suggestShelf(categories), color: CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length], parent: newInside || null },
        user
      );
      /* Chosen, not applied. Which lines go in it is the next decision and it is
         the person's, not ours — a new section applied to all fifty rows because
         somebody typed a name would be worse than the problem it solves. */
      setChoice(newKey);
      setNote(`${newLabel.trim()} created — now say which lines go in it.`);
      setMaking(false); setNewLabel(""); setNewInside("");
      onChanged?.();
    } catch (e) {
      setErr(e.message || String(e));
    } finally {
      setBusy(false);
    }
  };

  const btn = "text-[11px] font-bold uppercase tracking-wide rounded px-2.5 py-1.5 border disabled:opacity-40";

  return (
    <div className="mb-4 bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
      <div className="text-xs font-bold uppercase tracking-wide text-[#5A6472] mb-2">
        Put a section on several lines at once
      </div>

      <select
        value={choice}
        onChange={(e) => { setChoice(e.target.value); setNote(""); }}
        className={inputCls + " mb-2"}
      >
        <option value="">Choose the section…</option>
        <CategoryOptions categories={categories} shelf />
      </select>

      <div className="flex flex-wrap gap-2 mb-2">
        <button
          onClick={() => apply(rows)}
          disabled={!choice}
          className={btn + " border-[#2563EB] text-[#2563EB]"}
        >
          All {rows.length} line{rows.length !== 1 ? "s" : ""}
        </button>
        {none.length > 0 && none.length !== rows.length && (
          <button
            onClick={() => apply(none)}
            disabled={!choice}
            className={btn + " border-[#2563EB] text-[#2563EB]"}
          >
            The {none.length} with no section
          </button>
        )}
        <button
          onClick={() => apply(rows.filter((r) => picked.has(r.id)))}
          disabled={!choice || picked.size === 0}
          className={btn + " border-[#DEE3E9] text-[#5A6472]"}
        >
          The {picked.size} ticked
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5A6472]">
        <span className="font-semibold">Tick:</span>
        <button onClick={() => setPicked(new Set(rows.map((r) => r.id)))} className="text-[#2563EB] font-semibold">
          all
        </button>
        {none.length > 0 && (
          <button onClick={() => setPicked(new Set(none.map((r) => r.id)))} className="text-[#2563EB] font-semibold">
            the {none.length} with no section
          </button>
        )}
        <button onClick={() => setPicked(new Set())} className="text-[#2563EB] font-semibold">
          none
        </button>
        {admin && !making && (
          <button
            onClick={() => { setMaking(true); setErr(""); }}
            className="text-[#2563EB] font-semibold flex items-center gap-1 ml-auto"
          >
            <Plus size={12} /> A section that doesn't exist yet
          </button>
        )}
      </div>

      {making && (
        <div className="mt-3 border-t border-[#DEE3E9] pt-3">
          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-[10rem]">
              <label className="block text-[11px] font-bold uppercase tracking-wide text-[#5A6472] mb-1">
                What is it called?
              </label>
              <input
                value={newLabel}
                onChange={(e) => { setNewLabel(e.target.value); setErr(""); }}
                placeholder="Main Switches"
                className={inputCls}
                autoFocus
              />
            </div>
            <div className="flex-1 min-w-[10rem]">
              <label className="block text-[11px] font-bold uppercase tracking-wide text-[#5A6472] mb-1">
                Inside
              </label>
              <select value={newInside} onChange={(e) => setNewInside(e.target.value)} className={inputCls}>
                <option value="">Its own section</option>
                {topLevel(categories).map((p) => (
                  <option key={p.key} value={p.key}>{p.label} ({p.key})</option>
                ))}
              </select>
            </div>
          </div>
          <div className="text-[11px] text-[#5A6472] mt-2">
            {newLabel.trim() && newKey
              ? <>Parts filed here will be coded <span className="font-mono text-[#2563EB]">{newKey}-…</span>, and the code cannot be changed afterwards.</>
              : "It behaves like any other section afterwards — its own code prefix, its own shelf."}
          </div>
          {err && (
            <div className="text-[11px] text-[#DC3B2E] mt-2 flex items-start gap-1.5">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {err}
            </div>
          )}
          <div className="flex gap-2 mt-2">
            <button
              onClick={makeIt}
              disabled={busy || !newLabel.trim()}
              className={btn + " border-[#2563EB] bg-[#2563EB] text-[#F3F5F8] flex items-center gap-1"}
            >
              {busy ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
              {busy ? "Making it…" : "Make the section"}
            </button>
            <button
              onClick={() => { setMaking(false); setErr(""); }}
              className={btn + " border-[#DEE3E9] text-[#5A6472]"}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {note && (
        <div className="mt-2 text-[11px] text-[#15926A] font-semibold flex items-start gap-1.5">
          <Check size={12} className="mt-0.5 shrink-0" /> {note}
        </div>
      )}

      {chosen && (
        <div className="mt-2 text-[11px] text-[#5A6472]">
          Codes in {chosen.label} read{" "}
          <span className="font-mono text-[#2563EB]">{chosen.key}-TOY-PRE-16-0042</span>. A line that
          already names its own section keeps it unless you include it above.
        </div>
      )}
    </div>
  );
}

/* One parsed line, collapsed to a summary until tapped. */
function BulkRow({ row, categories, items, open, onToggle, onPatch, onDrop }) {
  const cat = categories.find((c) => c.key === row.cat);
  const bad = row.missing.length > 0;
  const brandModels =
    BRANDS.find((b) => b.name.toLowerCase() === String(row.brand).toLowerCase())?.models || [];
  // What the code will look like, so staff recognise it on the shelf label.
  const preview =
    row.cat && (row.brand || row.model)
      ? generateCode(
          { cat: row.cat, brand: row.brand, model: row.model, yearFrom: row.yearFrom, side: row.side, variant: row.variant },
          items
        ).replace(/-\d+$/, "-####")
      : "";

  return (
    <div className={`bg-[#FFFFFF] border rounded-md overflow-hidden ${
      bad ? "border-[#DC3B2E]" : "border-[#DEE3E9]"
    }`}>
      <button onClick={onToggle} className="w-full text-left px-3 py-2.5 flex items-start gap-2">
        <span
          className="w-1.5 self-stretch rounded-full shrink-0"
          style={{ background: bad ? "#DC3B2E" : cat?.color || "#DEE3E9" }}
        />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-[#1B2430] truncate">
            {cat?.label || "No category yet"}
            {row.brand || row.model ? ` — ${[row.brand, row.model].filter(Boolean).join(" ")}` : ""}
          </div>
          <div className="text-[11px] text-[#5A6472] truncate">
            {[
              row.series && `Series ${row.series}`,
              row.yearFrom
                ? (row.yearTo && row.yearTo !== row.yearFrom ? `${row.yearFrom}-${row.yearTo}` : row.yearFrom)
                : "year not known",
              row.side,
              row.variant,
              row.condition,
              row.color,
              // Blank means 1, not 0 — the part is here. Say so on the line so
              // nobody is surprised by what gets saved.
              `${Math.max(1, Number(row.qty) || 0)} pc${Math.max(1, Number(row.qty) || 0) !== 1 ? "s" : ""}`,
              row.price ? `KES ${Number(row.price).toLocaleString()}` : "",
              row.location && `Shelf ${row.location}`,
              row.supplier && `from ${row.supplier}`,
            ]
              .filter(Boolean)
              .join(" · ") || row.raw}
          </div>
          {/* The words that didn't belong to any field. Shown here because a
              note the person typed and can't see is a note they assume was
              lost — which is exactly what used to happen. */}
          {row.extra && (
            <div className="text-[11px] text-[#2563EB] truncate mt-0.5" title={row.extra}>
              Also noted: {row.extra}
            </div>
          )}
          {/* Where the section came from, when it did not come off this line. The
              person wrote it once at the top of the run and is entitled to see
              that it was understood — and to see it on the row that got it, not
              only on the heading they typed. */}
          {(row.catFromHeading || row.brandFromHeading) && (
            <div className="text-[11px] text-[#5A6472] truncate mt-0.5">
              From the heading above:{" "}
              {[row.catFromHeading ? cat?.label || "section" : "", row.brandFromHeading ? row.brand : ""]
                .filter(Boolean)
                .join(" · ")}
            </div>
          )}
          {bad && (
            <div className="text-[11px] text-[#DC3B2E] font-semibold mt-0.5">
              Still needs: {row.missing.join(", ")}
            </div>
          )}
        </div>
        <ChevronRight
          size={16}
          className={`text-[#5A6472] shrink-0 mt-1 transition-transform ${open ? "rotate-90" : ""}`}
        />
      </button>

      {open && (
        <div className="px-3 pb-3 border-t border-[#DEE3E9] pt-3">
          <div className="text-[11px] text-[#5A6472] mb-3 italic">You wrote: “{row.raw}”</div>

          <Field label="Category / section">
            <select value={row.cat} onChange={(e) => onPatch({ cat: e.target.value })} className={inputCls}>
              <option value="">— choose —</option>
              <CategoryOptions categories={categories} shelf />
            </select>
          </Field>

          <div className="flex gap-3">
            <div className="flex-1">
              <Field label="Brand">
                <input value={row.brand} onChange={(e) => onPatch({ brand: e.target.value })} list="brand-list" className={inputCls} />
                <datalist id="brand-list">
                  {BRANDS.map((b) => <option key={b.name} value={b.name} />)}
                </datalist>
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Model">
                <input value={row.model} onChange={(e) => onPatch({ model: e.target.value })} list={`bm-${row.id}`} className={inputCls} />
                <datalist id={`bm-${row.id}`}>
                  {brandModels.map((m) => <option key={m} value={m} />)}
                </datalist>
              </Field>
            </div>
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <Field label="Series">
                <input value={row.series} onChange={(e) => onPatch({ series: e.target.value })} placeholder="150" className={inputCls} />
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Year from">
                <input type="number" value={row.yearFrom} onChange={(e) => onPatch({ yearFrom: e.target.value })} className={inputCls} />
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Year to">
                <input type="number" value={row.yearTo} onChange={(e) => onPatch({ yearTo: e.target.value })} className={inputCls} />
              </Field>
            </div>
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <Field label="Side">
                <select value={row.side} onChange={(e) => onPatch({ side: e.target.value })} className={inputCls}>
                  <option value="">— none —</option>
                  {sidesFor(row.cat, row.side).map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Condition">
                <select value={row.condition} onChange={(e) => onPatch({ condition: e.target.value })} className={inputCls}>
                  <option value="">Genuine Used</option>
                  {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
            </div>
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <Field label="Price (KES) — optional">
                <input type="number" value={row.price} onChange={(e) => onPatch({ price: e.target.value })} placeholder="Later is fine" className={inputCls} />
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Quantity">
                <input type="number" min="1" value={row.qty} onChange={(e) => onPatch({ qty: e.target.value })} placeholder="1" className={inputCls} />
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Colour">
                <input value={row.color || ""} onChange={(e) => onPatch({ color: e.target.value })} placeholder="Silver" className={inputCls} />
              </Field>
            </div>
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <Field label="Shelf / location">
                <input value={row.location || ""} onChange={(e) => onPatch({ location: e.target.value })} placeholder="Unassigned" className={inputCls} />
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Supplier">
                <input value={row.supplier || ""} onChange={(e) => onPatch({ supplier: e.target.value })} placeholder="Ex Japan" className={inputCls} />
              </Field>
            </div>
          </div>

          {/* Anything else the line said, kept as written and editable. It is
              saved onto the part, so what the person typed survives even when
              the shop has no field for it. */}
          <Field
            label="Anything else written on the line"
            hint="Saved onto the part as a note. Nothing you typed is thrown away."
          >
            <textarea
              value={row.extra || ""}
              onChange={(e) => onPatch({ extra: e.target.value })}
              rows={2}
              placeholder="e.g. with bracket, small crack on the corner"
              className={inputCls}
            />
          </Field>

          {preview && (
            <div className="text-xs text-[#5A6472] mb-3">
              Code will be <span className="font-mono text-[#2563EB]">{preview}</span>
            </div>
          )}

          <button
            onClick={onDrop}
            className="text-xs font-bold uppercase tracking-wide text-[#DC3B2E] border border-[#DEE3E9] rounded-md px-3 py-2 flex items-center gap-1.5 hover:border-[#DC3B2E]"
          >
            <Trash2 size={13} /> Remove this line
          </button>
        </div>
      )}
    </div>
  );
}

/* ======================= ADD STOCK ======================= */
export function AddStockTab({ items, categories, onAddStock, initialCode = "" }) {
  const [query, setQuery] = useState("");
  // A part long-pressed in Search arrives already chosen.
  const [selected, setSelected] = useState(
    () => (initialCode ? items.find((i) => i.code === initialCode) || null : null)
  );
  const [amount, setAmount] = useState("");
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return items.filter((i) => matchesQuery(i, categories.find((c) => c.key === i.cat), q)).slice(0, 8);
  }, [items, categories, query]);

  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow="Restock" title="Add New Stock" />
      {!selected ? (
        <>
          <Field label="Find the part">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Code, name, or vehicle…" className={inputCls} autoFocus />
          </Field>
          <div className="space-y-2">
            {matches.map((it) => (
              <button key={it.code} onClick={() => setSelected(it)} className="w-full text-left">
                <ItemCard item={it} categories={categories} />
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="mb-4">
            <ItemCard item={selected} categories={categories} />
          </div>
          <Field label="Quantity to add">
            <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} autoFocus />
          </Field>
          <div className="flex gap-3">
            <button
              onClick={() => { setSelected(null); setAmount(""); setQuery(""); }}
              className="flex-1 border border-[#DEE3E9] rounded-md py-3 font-semibold uppercase text-sm tracking-wide text-[#5A6472]"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                const n = Number(amount);
                if (n > 0) {
                  onAddStock(selected.code, n);
                  setSelected(null); setAmount(""); setQuery("");
                }
              }}
              className="flex-1 bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2"
            >
              <PackagePlus size={18} /> Confirm
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ======================= EDIT PARTS (admin) ======================= */
/* Admin-only: browse the list, pick a part, edit its details, price - and the
   shelf count.

   The count used to be read-only here, with a note pointing at Add Stock and
   Sell. That is right for stock arriving and stock going out of the door, and
   wrong for the third case, which is the common one: the number in the system
   simply does not match the number on the shelf. Adding four pieces that never
   arrived, or selling four that nobody bought, both put a lie in the day's
   figures. So a correction goes in as a correction - through api.adjustQty,
   which asks why and records it under the person's name. */
export function EditPartsTab({ items, categories, onSave, onBulkSave, onAdjust, initialCode = "", focusInfo = false }) {
  const [query, setQuery] = useState("");
  // A part long-pressed in Search arrives already open for editing.
  const [selected, setSelected] = useState(
    () => (initialCode ? items.find((i) => i.code === initialCode) || null : null)
  );
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedCodes, setSelectedCodes] = useState([]);
  const [replacementText, setReplacementText] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMessage, setBulkMessage] = useState("");

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? items.filter((i) => matchesQuery(i, categories.find((c) => c.key === i.cat), q))
      : items;
    return list.slice(0, bulkMode ? 1000 : 20);
  }, [items, categories, query, bulkMode]);
  /* In the stock list's own order, NOT the order the boxes were ticked in. The pasted
     list is matched to these by position, so the order has to be something a person
     can predict: the same order they see on screen and the same order Copy gives. */
  const selectedItems = useMemo(() => {
    const set = new Set(selectedCodes);
    return items.filter((i) => set.has(i.code));
  }, [selectedCodes, items]);
  const parsed = useMemo(() => readReplacement(replacementText, selectedItems), [replacementText, selectedItems]);

  if (selected) {
    /* The row as it stands now, not as it was when it was tapped. It matters
       for the count: a part can be sold on another phone while this screen is
       open, and the form must be arguing with the real number. */
    const live = items.find((i) => i.code === selected.code) || selected;
    return (
      <EditPartForm
        key={selected.code}
        item={live}
        categories={categories}
        focusInfo={focusInfo}
        onCancel={() => setSelected(null)}
        canAdjust={Boolean(onAdjust)}
        onSave={async ({ stockChange, ...patch }) => {
          /* The count first, and only carry on if it went through - if the
             correction failed, saving the details would close the screen and
             the count would silently stay wrong. */
          if (stockChange) {
            const counted = await onAdjust(selected.code, stockChange.to, stockChange.reason);
            if (counted === false) return;
          }
          const ok = await onSave(selected.code, patch);
          if (ok !== false) setSelected(null);
        }}
      />
    );
  }

  const copyOriginals = async () => {
    try {
      await navigator.clipboard.writeText(bulkCopyText(selectedItems));
      setBulkMessage(`Copied ${selectedItems.length} lines. Change the descriptions, keep the order, and paste the whole list back below.`);
    } catch {
      setBulkMessage("This phone would not allow copying. Press and hold the Original column below to copy it by hand.");
    }
  };

  const applyBulk = async () => {
    if (!selectedItems.length) { setBulkMessage("Select at least one part first."); return; }
    if (!parsed.countOk) {
      setBulkMessage(`You pasted ${parsed.pasted} line${parsed.pasted === 1 ? "" : "s"} for ${selectedItems.length} selected part${selectedItems.length === 1 ? "" : "s"}. The counts must match; nothing has been changed.`);
      return;
    }
    if (parsed.errors.length) { setBulkMessage(`${parsed.errors[0]} Nothing has been changed.`); return; }
    const changes = parsed.changes;
    if (!changes.length) { setBulkMessage("Every pasted description is the same as it already is, so there is nothing to change."); return; }
    const confirmed = await askConfirm({
      title: `Update ${changes.length} description${changes.length === 1 ? "" : "s"}?`,
      message: `Only the description (name) changes${parsed.unchanged ? `; ${parsed.unchanged} line${parsed.unchanged === 1 ? " is" : "s are"} already identical and will be left alone` : ""}. Stock codes, quantities, prices, vehicle fields, shelf, photos and sales history stay exactly as they are.`,
      confirmLabel: "Update descriptions",
    });
    if (!confirmed) return;
    setBulkBusy(true); setBulkMessage("");
    let failed = [];
    let done = 0;
    if (onBulkSave) {
      try {
        const result = await onBulkSave(changes);
        done = result?.done?.length || 0;
        failed = (result?.failed || []).map((f) => (typeof f === "string" ? f : f.code));
      } catch (e) { failed = changes.map((c) => c.code); setBulkMessage(e?.message || "Bulk update failed."); }
    } else {
      for (const change of changes) {
        try {
          const ok = await onSave(change.code, { name: change.description });
          if (ok === false) failed.push(change.code); else done += 1;
        } catch { failed.push(change.code); }
      }
    }
    setBulkBusy(false);
    setBulkMessage(failed.length
      ? `${done} updated. ${failed.length} did not save (${failed.join(", ")}). Only those are left selected so you can try them again.`
      : `Done: ${done} description${done === 1 ? "" : "s"} updated.`);
    if (failed.length) {
      const retry = changes.filter((c) => failed.includes(c.code));
      setSelectedCodes(retry.map((c) => c.code));
      setReplacementText(retry.map((c) => `${c.code}\t${c.description}`).join("\n"));
    } else { setSelectedCodes([]); setReplacementText(""); }
  };

  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow="Admin · manage parts" title="Edit Parts" />
      <div className="text-[#5A6472] text-xs mb-3">
        Pick a part to edit its details, or select multiple parts to copy and replace their descriptions in one operation.
      </div>
      <div className="flex gap-2 mb-3">
        <button onClick={() => { setBulkMode(false); setSelectedCodes([]); setBulkMessage(""); }} className={`flex-1 rounded-md px-3 py-2 text-xs font-bold border ${!bulkMode ? "bg-[#2563EB] text-white border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`}>Single edit</button>
        <button onClick={() => { setBulkMode(true); setSelected(null); }} className={`flex-1 rounded-md px-3 py-2 text-xs font-bold border ${bulkMode ? "bg-[#2563EB] text-white border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`}>Bulk description editor</button>
      </div>
      <div className="relative mb-4">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5A6472]" />
        <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find by code, part name, vehicle…" className="w-full bg-[#FFFFFF] border border-[#DEE3E9] rounded-md pl-10 pr-9 py-3 text-[#1B2430] placeholder-[#5A6472] outline-none focus:border-[#2563EB]" />
        {query && <button onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A6472]"><X size={16} /></button>}
      </div>
      {bulkMode && (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-3 mb-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="text-sm font-bold text-[#1B2430]">Bulk description replacement</div>
            <span className="text-xs text-[#2563EB] font-bold">{selectedItems.length} selected</span>
          </div>
          <div className="flex flex-wrap gap-2 mb-3">
            <button onClick={() => setSelectedCodes(matches.map((i) => i.code))} className="px-3 py-2 rounded-md border border-[#DEE3E9] text-xs font-semibold">Select visible ({matches.length})</button>
            <button onClick={() => setSelectedCodes([])} className="px-3 py-2 rounded-md border border-[#DEE3E9] text-xs font-semibold">Clear selection</button>
            <button disabled={!selectedItems.length} onClick={copyOriginals} className="px-3 py-2 rounded-md bg-[#2563EB] text-white text-xs font-bold disabled:opacity-40">Copy original list</button>
          </div>
          <div className="text-[11px] text-[#5A6472] mb-2">Tick the parts below, press Copy, edit the descriptions, then paste the whole list back. Keep one line per part and the same order; the stock code at the start of each line may stay (it is used to catch lines that got mixed up).</div>
          <textarea value={replacementText} onChange={(e) => setReplacementText(e.target.value)} rows={5} placeholder={'Paste revised descriptions here, one per line…'} className="w-full border border-[#DEE3E9] rounded-md p-3 text-sm outline-none focus:border-[#2563EB]" />
          {(replacementText.trim() || selectedItems.length > 0) && (
            <div className={`mt-2 text-[11px] font-semibold ${parsed.countOk && !parsed.errors.length ? "text-[#15926A]" : "text-[#8A6400]"}`}>
              {parsed.pasted} line{parsed.pasted === 1 ? "" : "s"} pasted · {selectedItems.length} part{selectedItems.length === 1 ? "" : "s"} selected
              {parsed.countOk && !parsed.errors.length && parsed.pasted > 0 && ` · ${parsed.changes.length} will change${parsed.unchanged ? `, ${parsed.unchanged} already the same` : ""}`}
              {parsed.errors[0] && ` · ${parsed.errors[0]}`}
            </div>
          )}
          {selectedItems.length > 0 && (
            <div className="mt-3 border border-[#DEE3E9] rounded-md overflow-hidden">
              <div className="grid grid-cols-[1fr_1fr] bg-[#EEF2F6] text-[10px] uppercase font-bold text-[#5A6472] p-2"><span>Original</span><span>Replacement preview</span></div>
              {selectedItems.map((it, index) => {
                const row = parsed.rows[index];
                const desc = row?.error ? "" : row?.description || "";
                const same = desc && desc === (it.name || "");
                return (
                  <div key={it.code} className="grid grid-cols-[1fr_1fr] gap-2 p-2 border-t border-[#DEE3E9] text-[11px]">
                    <span className="min-w-0 break-words"><b>{it.code}</b><br />{it.name}</span>
                    <span className={`min-w-0 break-words ${row?.error ? "text-[#DC3B2E]" : same ? "text-[#5A6472]" : "text-[#2563EB]"}`}>
                      {row?.error ? "Check this line" : desc ? (same ? "Same as now" : desc) : "Waiting for replacement…"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          {bulkMessage && <div className="text-xs mt-3 text-[#5A6472]">{bulkMessage}</div>}
          <button disabled={bulkBusy || !parsed.ready} onClick={applyBulk} className="w-full mt-3 rounded-md bg-[#15926A] text-white py-3 text-xs font-bold uppercase tracking-wide disabled:opacity-40">{bulkBusy ? "Updating descriptions…" : parsed.ready ? `Update ${parsed.changes.length} description${parsed.changes.length === 1 ? "" : "s"}` : "Paste the edited list to continue"}</button>
        </div>
      )}
      <div className="space-y-2">
        {matches.map((it) => bulkMode ? (
          <label key={it.code} className="flex items-center gap-2 w-full text-left cursor-pointer">
            <input type="checkbox" checked={selectedCodes.includes(it.code)} onChange={(e) => setSelectedCodes((prev) => e.target.checked ? [...prev, it.code] : prev.filter((code) => code !== it.code))} />
            <span className="flex-1 min-w-0"><ItemCard item={it} categories={categories} /></span>
          </label>
        ) : (
          <button key={it.code} onClick={() => setSelected(it)} className="w-full text-left"><ItemCard item={it} categories={categories} /></button>
        ))}
        {matches.length === 0 && <div className="text-[#5A6472] text-sm py-8 text-center">No part matches that search.</div>}
        {bulkMode && matches.length === 1000 && <p className="text-[10px] text-[#5A6472]">Showing the first 1,000 matches. Narrow the search to select a smaller batch.</p>}
      </div>
    </div>
  );
}

function EditPartForm({ item, categories, onCancel, onSave, canAdjust = false, focusInfo = false }) {
  const [cat, setCat] = useState(item.cat || categories[0]?.key || "");
  const [brand, setBrand] = useState(item.brand || "");
  const [model, setModel] = useState(item.model || "");
  const [series, setSeries] = useState(item.series || "");
  const [yearFrom, setYearFrom] = useState(item.yearFrom || "");
  const [yearTo, setYearTo] = useState(item.yearTo || "");
  const [condition, setCondition] = useState(item.condition || CONDITIONS[0]);
  const [side, setSide] = useState(item.side || SIDES[0]);
  const [color, setColor] = useState(item.color || "");
  const [name, setName] = useState(item.name || "");
  const [price, setPrice] = useState(item.price ?? "");
  /* A stored 3 shows as blank, because a stored 3 is the old column default that
     nobody typed — showing it would invite somebody to save it back as a real
     choice and put the part in the reorder list for good. */
  const [min, setMin] = useState(reorderLevel(item) || "");
  const [location, setLocation] = useState(item.location || "");
  const [supplier, setSupplier] = useState(item.supplier || "");
  const [notes, setNotes] = useState(item.notes || "");
  const [images, setImages] = useState(Array.isArray(item.images) ? item.images.filter(Boolean) : []);
  /* The shelf count, and why it is being changed. Kept as typed text so the box
     can be emptied while somebody counts again, rather than snapping to 0. */
  const [qty, setQty] = useState(String(item.qty ?? 0));
  const [qtyTouched, setQtyTouched] = useState(false);
  const [qtyWhy, setQtyWhy] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  /* The stock list is fetched without photos so it loads fast, which means
     the photos may not have arrived yet when this form opens. Pull the full
     row so saving can't blank out photos the form never had. */
  React.useEffect(() => {
    let alive = true;
    if (!api.fetchItem) return;
    api.fetchItem(item.code)
      .then((full) => {
        if (!alive) return;
        const got = Array.isArray(full.images) ? full.images.filter(Boolean) : [];
        // Don't clobber photos the user has just added or removed.
        setImages((prev) => (prev.length === 0 && got.length ? got : prev));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [item.code]);

  /* Follow the real count until somebody types over it. Two things this stops:
     a sale recorded on another phone leaving a stale number in the box, which
     would then be saved back as a "correction"; and a count that saved fine
     followed by a detail save that didn't, which would otherwise be corrected
     to the same number twice. */
  React.useEffect(() => {
    if (!qtyTouched) setQty(String(item.qty ?? 0));
  }, [item.qty, qtyTouched]);

  // "Add information" from the search long-press jumps straight to the
  // location / supplier / notes / photos block.
  const infoRef = React.useRef(null);
  React.useEffect(() => {
    if (focusInfo && infoRef.current) {
      infoRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [focusInfo]);

  const brandModels = BRANDS.find((b) => b.name.toLowerCase() === brand.toLowerCase())?.models || [];

  // Read picked files as data URLs (compressed) and add to the gallery (max 4).
  const onFiles = (fileList) => {
    const files = Array.from(fileList).slice(0, 4);
    Promise.all(files.map(readImageCompressed)).then((urls) =>
      setImages((prev) => [...prev, ...urls].slice(0, 4))
    );
  };

  /* Whether the count is being changed at all, worked out once so the box, the
     warning and the save all agree. A blank box is somebody mid-count, not a
     request to set the shelf to nothing. */
  const qtyTyped = String(qty).trim();
  const qtyNum = Number(qtyTyped);
  const qtyValid = qtyTyped !== "" && Number.isInteger(qtyNum) && qtyNum >= 0;
  const qtyMoved = canAdjust && qtyValid && qtyNum !== Number(item.qty || 0);

  const submit = async () => {
    if (!brand.trim() || !model.trim() || price === "") {
      setErr("Brand, model and price are required.");
      return;
    }
    if (canAdjust && qtyTyped !== "" && !qtyValid) {
      setErr("The number on the shelf must be a whole number, 0 or more.");
      return;
    }
    /* A reason is required, because a count that changed for no stated reason is
       indistinguishable from a mistake when somebody reads it back next month. */
    if (qtyMoved && qtyWhy.trim().length < 3) {
      setErr("Say why the count is changing - a recount, breakage, a part taken without being recorded.");
      return;
    }
    setErr("");
    setSaving(true);
    try {
      await onSave({
        cat,
        brand: brand.trim(),
        model: model.trim(),
        series: series.trim(),
        // Emptying the box means "we don't actually know" and must stick.
        // It used to fall back to the stored year, so a wrong year could
        // never be cleared - only overwritten with another guess.
        yearFrom: Number(yearFrom) || null,
        yearTo: Number(yearTo) || Number(yearFrom) || null,
        condition,
        side,
        color: color.trim(),
        name: name.trim(),
        price: Number(price),
        // Blank stays blank: warn only when the part is finished.
        min: String(min).trim() === "" ? null : Number(min) || LOW_STOCK_THRESHOLD,
        location: location.trim(),
        supplier: supplier.trim(),
        notes: notes.trim(),
        images,
        /* Not one of the row's details: the screen above puts this through
           adjustQty so it lands in Notifications with a reason and a name. */
        ...(qtyMoved ? { stockChange: { to: qtyNum, reason: qtyWhy.trim() } } : {}),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bp-fade-up">
      <SectionTitle
        eyebrow="Admin · editing"
        title="Edit Part"
        right={
          <button onClick={onCancel} className="flex items-center gap-1 text-[#2563EB] font-semibold text-sm rounded-md px-2 py-1 hover:bg-[#EEF2F6]">
            <ArrowLeft size={16} /> Back to list
          </button>
        }
      />

      <div className="text-xs text-[#5A6472] mb-3 bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
        Code: <span className="font-mono text-[#2563EB]">{item.code}</span>
        {!canAdjust && (
          <>
            <span className="mx-2">·</span>
            In stock: <span className="font-semibold text-[#1B2430]">{item.qty}</span>
          </>
        )}
      </div>

      {/* The count on the shelf. Its own block, away from the details, because
          it is the one field on this screen that changes what the shop owns. */}
      {canAdjust && (
        <div className="mb-4 bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
          <div className="flex items-end gap-3">
            <div className="w-28">
              <Field label="On the shelf">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={qty}
                  onChange={(e) => { setQtyTouched(true); setQty(e.target.value); }}
                  className={inputCls}
                />
              </Field>
            </div>
            <div className="flex-1 text-[11px] text-[#5A6472] leading-relaxed pb-3">
              {qtyMoved ? (
                <span className="text-[#B45309] font-semibold">
                  {item.qty} → {qtyNum} ({qtyNum > Number(item.qty || 0) ? "+" : ""}
                  {qtyNum - Number(item.qty || 0)})
                </span>
              ) : (
                <>
                  Change this only to make the system match what is actually there.
                  Stock arriving belongs on Add New Stock, stock sold on Sales.
                </>
              )}
            </div>
          </div>

          {/* Only asked for once the number has actually moved, so the common
              case - editing a name or a price - is not made to explain itself. */}
          {qtyMoved && (
            <div className="mt-1">
              <Field label="Why is the count changing?" hint="Goes into Notifications with your name on it.">
                <input
                  value={qtyWhy}
                  onChange={(e) => setQtyWhy(e.target.value)}
                  placeholder="e.g. recounted the shelf / one broken / taken by the workshop"
                  className={inputCls}
                />
              </Field>
              <div className="text-[11px] text-[#5A6472] -mt-1">
                This is recorded as a correction, not a sale - it changes no money
                and appears in no day&rsquo;s takings.
              </div>
            </div>
          )}
        </div>
      )}

      <Field label="Category / section">
        <select value={cat} onChange={(e) => setCat(e.target.value)} className={inputCls}>
          <CategoryOptions categories={categories} />
        </select>
      </Field>

      <div className="flex gap-3">
        <div className="flex-1">
          <Field label="Vehicle brand">
            <input value={brand} onChange={(e) => setBrand(e.target.value)} list="edit-brand-list" className={inputCls} />
            <datalist id="edit-brand-list">{BRANDS.map((b) => <option key={b.name} value={b.name} />)}</datalist>
          </Field>
        </div>
        <div className="flex-1">
          <Field label="Model">
            <input value={model} onChange={(e) => setModel(e.target.value)} list="edit-model-list" className={inputCls} />
            <datalist id="edit-model-list">{brandModels.map((m) => <option key={m} value={m} />)}</datalist>
          </Field>
        </div>
      </div>

      <div className="flex gap-3">
        <div className="flex-1">
          <Field label="Series (optional)"><input value={series} onChange={(e) => setSeries(e.target.value)} className={inputCls} /></Field>
        </div>
        <div className="flex-1">
          <Field label="Year from"><input type="number" value={yearFrom} onChange={(e) => setYearFrom(e.target.value)} className={inputCls} /></Field>
        </div>
        <div className="flex-1">
          <Field label="Year to"><input type="number" value={yearTo} onChange={(e) => setYearTo(e.target.value)} className={inputCls} /></Field>
        </div>
      </div>

      <div className="flex gap-3">
        <div className="flex-1">
          <Field label="Condition">
            <select value={condition} onChange={(e) => setCondition(e.target.value)} className={inputCls}>
              {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
        </div>
        <div className="flex-1">
          <Field label="Side">
            <select value={side} onChange={(e) => setSide(e.target.value)} className={inputCls}>
              {sidesFor(cat, side).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
        </div>
        <div className="flex-1">
          <Field label="Color"><input value={color} onChange={(e) => setColor(e.target.value)} className={inputCls} /></Field>
        </div>
      </div>

      <Field label="Display name"><input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} /></Field>

      <div className="flex gap-3">
        <div className="flex-1">
          <Field label="Price (KES)"><input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} /></Field>
        </div>
        <div className="flex-1">
          <Field label="Low-stock at" hint="Blank means warn when it's finished.">
            <input type="number" min="0" value={min} onChange={(e) => setMin(e.target.value)} placeholder="when finished" className={inputCls} />
          </Field>
        </div>
      </div>

      <div ref={infoRef} className={focusInfo ? "scroll-mt-20 rounded-lg ring-2 ring-[#B45309] ring-offset-2 p-3 -m-1 mb-2" : ""}>
        {focusInfo && (
          <div className="text-[11px] font-bold uppercase tracking-wide text-[#B45309] mb-2">
            Extra information
          </div>
        )}
        <Field label="Location"><input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="A / Rack 03 / Shelf 02 / Bin 05" className={inputCls} /></Field>
        <Field label="Supplier"><input value={supplier} onChange={(e) => setSupplier(e.target.value)} className={inputCls} /></Field>
        <Field label="Notes"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={inputCls} /></Field>

      <Field label="Photos (up to 4 — helps staff identify the part)">
        <label className="flex items-center gap-2 cursor-pointer bg-[#FFFFFF] border border-dashed border-[#DEE3E9] rounded-md px-3 py-3 text-[#5A6472] hover:border-[#2563EB]">
          <ImagePlus size={16} /> <span className="text-sm">{images.length ? "Add / change photos" : "Take or upload photos"}</span>
          <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
        </label>
        {images.length > 0 && (
          <div className="flex gap-2 mt-2 flex-wrap">
            {images.map((src, i) => (
              <div key={i} className="relative">
                <img src={src} alt="" className="w-16 h-16 object-cover rounded border border-[#DEE3E9]" />
                <button
                  type="button"
                  onClick={() => setImages(images.filter((_, j) => j !== i))}
                  className="absolute -top-1.5 -right-1.5 bg-[#DC3B2E] text-white rounded-full w-5 h-5 flex items-center justify-center"
                >
                  <X size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
      </Field>
      </div>

      {err && (
        <div className="text-[#DC3B2E] text-sm mb-3 flex items-center gap-1.5">
          <AlertTriangle size={14} /> {err}
        </div>
      )}

      <div className="flex gap-3">
        <button onClick={onCancel} className="flex-1 border border-[#DEE3E9] rounded-md py-3 font-semibold uppercase text-sm tracking-wide text-[#5A6472]">
          Cancel
        </button>
        <button
          onClick={submit}
          disabled={saving}
          className="flex-1 bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 active:scale-[0.99] transition-transform disabled:opacity-60"
        >
          <Check size={18} /> {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </div>
  );
}

/* ======================= EVERY SALE EVER MADE =======================
   The owner's words: "i can view all eve made undo sold items as returned no
   xplanation and also genert reports".

   THE UNDO IS ONE TAP AND ASKS NOTHING. No sheet, no confirm, no reason box.
   That is deliberate, and it is not carelessness:

   - A required reason box gets "x" typed into it. An optional one that still
     costs a screen gets the return recorded in the exercise book instead, which
     is the outcome this whole app exists to prevent.
   - A mis-tap is recoverable in the only way that matters at a counter: the part
     is back on the shelf and can be sold again. Nothing is erased — the sale
     stays on record, stamped as returned, and the return is its own movement
     under the name of whoever tapped.
   - It is therefore SAFER than the alternative, because the expensive mistake
     here is a return that never got recorded, not one recorded twice.

   The detailed version — with a reason, and the tick for "this came from another
   branch, don't put it back on our shelf" — still exists in Staff Activity, for
   the rare sale where the goods were never ours to restock. This screen always
   restocks, because at a counter they almost always were.

   WHO MAY TAP IT. Admins, any sale. Everybody else, only sales they recorded
   themselves — you can undo your own mistake without fetching the owner, and
   nobody quietly reverses somebody else's takings. The database enforces the
   shop boundary on top of that (see undo_sale in supabase/undo_and_activity.sql);
   it does not enforce this rule, which is a courtesy, not a lock. */

/* Newest first, and capped. A shop that has been trading for years has more sales
   than a phone should hold in memory at once, so the screen loads a page and says
   so — see countSales in lib/api.js for why the cap is announced rather than hidden. */
const SALES_PAGE = 2000;

const SALES_WINDOWS = [
  { id: "today", label: "Today" },
  { id: "week", label: "Last 7 days" },
  { id: "month", label: "This month" },
  { id: "all", label: "Everything" },
];

/* The start of a window, from a clock read once by the caller. Not read in here:
   a list that re-decides where "today" begins on every keystroke will drop a row
   at midnight in the middle of somebody scrolling. */
function salesWindowFrom(id, now) {
  const d = new Date(now);
  if (id === "today") return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  if (id === "week") return now - 7 * 86400000;
  if (id === "month") return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  return 0;
}

function windowLabel(id, now) {
  if (id === "all") return "Every sale on record";
  if (id === "today") return new Date(now).toLocaleDateString("en-KE", { day: "2-digit", month: "long", year: "numeric" });
  if (id === "week") return "The last seven days";
  return new Date(now).toLocaleDateString("en-KE", { month: "long", year: "numeric" });
}

/* ======================= CORRECT A SALE (admin) =======================
   Opens under the sale it is about. Fixes the sale in place, and the database keeps a
   record of who changed what, from what to what. The admin check is made by the
   database as well — this button only being hidden from staff is not the protection. */
const EDIT_LABELS = { name: "Name", qty: "Quantity", total: "Total", buyer: "Customer",
  phone: "Phone", paid: "Paid", method: "Method", ts: "Date" };
const showEditValue = (k, v) =>
  k === "ts" ? fmtDateTime(new Date(v).getTime())
  : k === "paid" ? (v ? "Paid" : "Not paid")
  : k === "total" ? `KES ${Number(v || 0).toLocaleString()}`
  : (v === "" || v == null ? "—" : String(v));

function SaleEditHistory({ saleId }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api.fetchSaleEdits(saleId).then(setRows).catch((e) => setErr(e.message || "Couldn't load."));
  }, [saleId]);
  if (err) return <div className="text-[11px] text-[#DC3B2E] mt-1">{err}</div>;
  if (!rows) return <div className="text-[11px] text-[#5A6472] mt-1">Loading…</div>;
  if (!rows.length) return <div className="text-[11px] text-[#5A6472] mt-1">No changes on record.</div>;
  return (
    <div className="mt-1 space-y-1.5">
      {rows.map((r, i) => (
        <div key={i} className="text-[11px] text-[#5A6472] bg-[#EEF2F6] rounded px-2 py-1.5">
          <div className="font-semibold text-[#1B2430]">
            {r.edited_by || "Admin"} · {fmtDateTime(new Date(r.edited_at).getTime())}
          </div>
          {Object.entries(r.changes || {}).map(([k, v]) => (
            <div key={k}>
              {EDIT_LABELS[k] || k}: {showEditValue(k, v.from)} → <b>{showEditValue(k, v.to)}</b>
            </div>
          ))}
          {r.reason ? <div className="italic">Reason: {r.reason}</div> : null}
        </div>
      ))}
    </div>
  );
}

function SaleEditor({ sale, user, onClose, onSaved }) {
  const pad = (n) => String(n).padStart(2, "0");
  const d0 = new Date(sale.ts);
  const [name, setName] = useState(sale.name);
  const [qty, setQty] = useState(String(sale.qty));
  const [total, setTotal] = useState(String(sale.total));
  const [buyer, setBuyer] = useState(sale.buyer);
  const [phone, setPhone] = useState(sale.phone);
  const [paid, setPaid] = useState(sale.paid !== false);
  const [method, setMethod] = useState(sale.method || "Cash");
  const [date, setDate] = useState(`${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}`);
  const [time, setTime] = useState(`${pad(d0.getHours())}:${pad(d0.getMinutes())}`);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  const submit = async () => {
    // Only what actually changed is sent, so the record shows exactly that.
    const patch = {};
    if (name.trim() !== sale.name) patch.name = name.trim();
    if (Number(qty) !== sale.qty) patch.qty = Math.max(1, Math.floor(Number(qty) || 1));
    if (Number(total) !== Number(sale.total)) patch.total = Math.max(0, Number(total) || 0);
    if (buyer !== sale.buyer) patch.buyer = buyer;
    if (phone !== sale.phone) patch.phone = phone;
    if (paid !== (sale.paid !== false)) patch.paid = paid;
    if (method !== (sale.method || "Cash")) patch.method = method;
    const when = new Date(`${date}T${time || "12:00"}`);
    if (!isNaN(when) && Math.abs(when.getTime() - sale.ts) > 59 * 1000) patch.ts = when.toISOString();
    if (!Object.keys(patch).length) { setErr("Nothing has been changed."); return; }
    setErr(""); setBusy(true);
    try {
      await api.editSale(sale.id, patch, user || "", reason);
      onSaved();
    } catch (e) {
      setErr(e.message || "Couldn't save the correction.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-2 border border-[#2563EB66] bg-[#2563EB08] rounded-md p-3 space-y-2.5">
      <div className="text-xs font-bold uppercase tracking-wide text-[#2563EB]">Correct this sale</div>
      <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quantity"><input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} className={inputCls} inputMode="numeric" /></Field>
        <Field label="Total (KES)"><input type="number" min="0" value={total} onChange={(e) => setTotal(e.target.value)} className={inputCls} inputMode="decimal" /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date"><input type="date" value={date} max={todayStr} onChange={(e) => setDate(e.target.value)} className={inputCls} /></Field>
        <Field label="Time"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Customer"><input value={buyer} onChange={(e) => setBuyer(e.target.value)} className={inputCls} /></Field>
        <Field label="Phone"><input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} inputMode="tel" /></Field>
      </div>
      <div className="flex gap-2">
        {[{ v: true, l: "Paid" }, { v: false, l: "Not paid" }].map((o) => (
          <button key={o.l} onClick={() => setPaid(o.v)}
            className={`flex-1 rounded-md py-2 font-semibold text-sm border ${paid === o.v ? "bg-[#2563EB18] border-[#2563EB] text-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`}>
            {o.l}
          </button>
        ))}
      </div>
      {paid && (
        <div className="flex gap-2">
          {["Cash", "M-PESA", "Bank"].map((m) => (
            <button key={m} onClick={() => setMethod(m)}
              className={`flex-1 rounded-md py-2 font-semibold text-sm border ${method === m ? "bg-[#2563EB18] border-[#2563EB] text-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`}>
              {m}
            </button>
          ))}
        </div>
      )}
      <Field label="Why is it being corrected? (optional)">
        <input value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} placeholder="e.g. price typed wrong" />
      </Field>
      <div className="text-[11px] text-[#5A6472]">
        Stock is not changed by this. If the quantity was wrong, correct the count in Edit Parts.
      </div>
      {err && (
        <div className="text-[12px] text-[#DC3B2E] flex items-start gap-1.5">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {err}
        </div>
      )}
      <div className="flex gap-2">
        <button onClick={onClose} className="flex-1 border border-[#DEE3E9] rounded-md py-2.5 text-sm font-semibold text-[#5A6472]">Cancel</button>
        <button onClick={submit} disabled={busy}
          className="flex-1 bg-[#2563EB] text-[#F3F5F8] rounded-md py-2.5 text-sm font-bold uppercase tracking-wide disabled:opacity-50 flex items-center justify-center gap-2">
          {busy ? <><Loader2 size={14} className="animate-spin" /> Saving…</> : "Save correction"}
        </button>
      </div>
    </div>
  );
}

function SalesHistory({ user = "", admin = false, onChanged }) {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(null);   // how many there are altogether
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [win, setWin] = useState("today");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [rowErr, setRowErr] = useState({});   // id -> message
  const [editingId, setEditingId] = useState(null);   // the sale being corrected (admin)
  const [changesId, setChangesId] = useState(null);   // the sale whose change record is open
  const [collecting, setCollecting] = useState(null);   // { id, mark } — the sale whose collection box is open
  const [onlyPending, setOnlyPending] = useState(false);   // show only goods still to be collected
  const [deletingId, setDeletingId] = useState(null);   // the sale whose "delete it?" box is open (admin)
  /* One clock reading per load, shared by the window maths and the labels, so
     the chips, the list and the printed heading all mean the same "today". */
  const [now, setNow] = useState(() => Date.now());

  const load = async () => {
    setLoading(true);
    setErr("");
    try {
      /* The count is a nicety and the rows are the point, so a count that fails
         must not empty the screen. Hence the two awaits rather than Promise.all
         with one rejection taking both down. */
      const raw = await api.fetchSales(SALES_PAGE);
      setRows(raw.map(api.rowToSale));
      setNow(Date.now());
      try { setTotal(await api.countSales()); } catch { setTotal(null); }
    } catch (e) {
      setErr(
        /returned_at|column|function|does not exist/i.test(e.message || "")
          ? "Run supabase/undo_and_activity.sql in the Supabase SQL editor to switch returns on."
          : e.message || "Couldn't load the sales."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const from = salesWindowFrom(win, now);
  const periodLabel = windowLabel(win, now);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((s) => {
      /* "To be collected" ignores the date window: goods sold three weeks ago and
         still not collected are exactly the ones somebody needs to find. */
      if (onlyPending) { if (s.fulfilment !== "pending" || s.returnedAt) return false; }
      else if (s.ts < from) return false;
      if (!q) return true;
      return [s.code, s.name, s.buyer, s.phone, s.by, s.method]
        .some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [rows, from, query, onlyPending]);
  const pendingCount = rows.filter((s) => s.fulfilment === "pending" && !s.returnedAt).length;

  /* Returns excluded from the money and the count, included in the list. The
     same rule as everywhere else: the sale happened, it just stopped counting.
     See isLiveSale in src/lib/finance.js — this screen and the statements must
     agree about what a returned sale is worth, which is nothing. */
  const live = shown.filter((s) => !s.returnedAt);
  const returned = shown.filter((s) => s.returnedAt);
  const takings = live.reduce((t, s) => t + Number(s.total || 0), 0);
  const unpaid = live.reduce((t, s) => (s.paid === false ? t + Number(s.total || 0) : t), 0);
  const units = live.reduce((t, s) => t + Number(s.qty || 0), 0);

  const mayUndo = (s) => !s.returnedAt && (admin || (s.by && s.by === user));

  /* One tap. It writes straight away and the row shows the outcome — see the
     note at the top of this section for why nothing is asked first. */
  const markReturned = async (s) => {
    if (busyId) return;
    setBusyId(s.id);
    setRowErr((m) => ({ ...m, [s.id]: "" }));
    try {
      await api.undoSale(s.id, user || "", "", s.code !== "MANUAL");
      /* Stamped locally as well as reloaded, so the row changes under the finger
         that tapped it instead of a second later when the fetch lands. */
      setRows((list) => list.map((r) =>
        r.id === s.id ? { ...r, returnedAt: Date.now(), returnedBy: user || "" } : r));
      onChanged?.();
      load();
    } catch (e) {
      setRowErr((m) => ({ ...m, [s.id]: e.message || "Couldn't record that return." }));
    } finally {
      setBusyId(null);
    }
  };

  /* Deleting a sale, returned or not. Admin only (the database checks that too). The sale
     leaves the list and the reports; a copy is kept in deleted_sales. Stock is untouched. */
  const deleteRow = async (s) => {
    if (busyId) return;
    setBusyId(s.id);
    setRowErr((m) => ({ ...m, [s.id]: "" }));
    try {
      await api.deleteSale(s.id, user || "");
      setRows((list) => list.filter((r) => r.id !== s.id));
      setDeletingId(null);
      onChanged?.();
      load();
    } catch (e) {
      setRowErr((m) => ({ ...m, [s.id]: e.message || "Couldn't delete that sale." }));
    } finally {
      setBusyId(null);
    }
  };

  const printReport = () =>
    printHtml(salesReportHtml({ doc: printDoc(user), sales: shown, periodLabel }));

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard icon={DollarSign} label="Takings" value={`KES ${takings.toLocaleString()}`} tone="gold" />
        <StatCard icon={ShoppingCart} label="Items sold" value={units} tone="green" />
        <StatCard icon={Clock} label="Not paid yet" value={`KES ${unpaid.toLocaleString()}`} tone="blue" />
        <StatCard icon={RotateCcw} label="Returned" value={returned.length} tone="red" />
      </div>

      <div className="flex gap-2 mb-3 overflow-x-auto pb-1">
        {SALES_WINDOWS.map((w) => (
          <button
            key={w.id}
            onClick={() => setWin(w.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap border ${
              win === w.id ? "bg-[#2563EB] text-[#F3F5F8] border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"
            }`}
          >
            {w.label}
          </button>
        ))}
        {(pendingCount > 0 || onlyPending) && (
          <button
            onClick={() => setOnlyPending((v) => !v)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap border ${
              onlyPending ? "bg-[#B45309] text-white border-[#B45309]" : "border-[#F59E0B] text-[#92400E]"
            }`}
          >
            To be collected ({pendingCount})
          </button>
        )}
        <button
          onClick={printReport}
          disabled={shown.length === 0}
          className="ml-auto shrink-0 px-3 py-1.5 rounded-md text-xs font-bold border border-[#DEE3E9] text-[#2563EB] flex items-center gap-1.5 disabled:opacity-40"
        >
          <Printer size={13} /> Print report
        </button>
      </div>

      <Field label="Find a sale">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Part code, item, customer, or who sold it…"
          className={inputCls}
        />
      </Field>

      {loading && <div className="text-[#5A6472] text-sm py-8 text-center">Loading…</div>}
      {err && (
        <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 text-sm mb-3 flex items-start gap-2">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {err}
        </div>
      )}

      {/* The cap, said out loud. "Everything" showing the most recent two thousand
          looks identical to a shop that has made two thousand sales. */}
      {!loading && total !== null && total > rows.length && (
        <div className="bg-[#FEF6E7] border border-[#E0A400] text-[#8A6400] rounded-md p-2.5 text-xs mb-3">
          Showing the most recent <b>{rows.length.toLocaleString()}</b> of{" "}
          <b>{total.toLocaleString()}</b> sales. Older ones are still on record and still
          in the Financial Statements — they are just not on this list.
        </div>
      )}

      {!loading && !err && shown.length === 0 && (
        <div className="text-[#5A6472] text-sm py-8 text-center italic">
          {query.trim() ? "No sale matches that." : "No sales in this period."}
        </div>
      )}

      <div className="space-y-2">
        {shown.map((s) => (
          <div
            key={s.id}
            className={`bg-white border rounded-md p-3 ${
              s.returnedAt ? "border-[#7C5CD644] opacity-70" : "border-[#DEE3E9]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono text-[11px] text-[#2563EB]">{s.code}</div>
                <div className={`font-semibold text-[#1B2430] ${s.returnedAt ? "line-through" : ""}`}>
                  {s.name} <span className="text-[#5A6472] font-normal">× {s.qty}</span>
                </div>
                <div className="text-[11px] text-[#5A6472] mt-0.5">
                  {fmtDateTime(s.ts)}
                  {s.buyer ? ` · ${s.buyer}` : ""}
                  {s.method ? ` · ${s.method}` : ""}
                  {s.by ? ` · sold by ${s.by}` : ""}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className={`font-extrabold tabular-nums text-[#1B2430] ${s.returnedAt ? "line-through" : ""}`}>
                  KES {Number(s.total || 0).toLocaleString()}
                </div>
                {s.paid === false && !s.returnedAt && (
                  <div className="text-[10px] font-bold uppercase tracking-wide text-[#B45309]">Not paid</div>
                )}
              </div>
            </div>

            {/* Collection: a sale still waiting to be taken says so loudly; one that
                has been collected only mentions it when somebody wrote down who. */}
            {!s.returnedAt && s.fulfilment === "pending" && (
              <div className="mt-2 text-[11px] bg-[#FEF3C7] border border-[#F59E0B66] text-[#92400E] rounded px-2 py-1.5">
                <b className="uppercase tracking-wide">To be collected</b>
                {s.collectOn ? ` · on ${dayText(s.collectOn)}` : ""}
                {s.collectorName ? ` · ${s.collectorName}` : ""}
                {s.collectorPhone ? ` · ${s.collectorPhone}` : ""}
                {s.collectorIdNo ? ` · ID ${s.collectorIdNo}` : ""}
              </div>
            )}
            {!s.returnedAt && s.fulfilment === "collected" &&
              (s.collectorName || s.collectorPhone || s.collectorIdNo) && (
              <div className="mt-2 text-[11px] text-[#5A6472]">
                <span className="font-semibold text-[#0F6B4D]">Collected</span>
                {s.collectedAt ? ` ${fmtDateTime(s.collectedAt)}` : ""}
                {s.collectorName ? ` by ${s.collectorName}` : ""}
                {s.collectorPhone ? ` · ${s.collectorPhone}` : ""}
                {s.collectorIdNo ? ` · ID ${s.collectorIdNo}` : ""}
                {s.handedOverBy ? ` · handed over by ${s.handedOverBy}` : ""}
              </div>
            )}
            {!s.returnedAt && collecting?.id !== s.id && (
              s.fulfilment === "pending" ? (
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={() => setCollecting({ id: s.id, mark: true })}
                    className="flex-1 flex items-center justify-center gap-1.5 bg-[#B45309] text-white rounded-md py-2 text-[11px] font-bold uppercase tracking-wide"
                  >
                    <CheckCircle2 size={13} /> Mark as collected
                  </button>
                  <button
                    onClick={() => setCollecting({ id: s.id, mark: false })}
                    className="px-3 border border-[#DEE3E9] rounded-md py-2 text-[11px] font-bold uppercase tracking-wide text-[#5A6472]"
                  >
                    Details
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setCollecting({ id: s.id, mark: false })}
                  className="mt-1.5 text-[11px] font-semibold text-[#2563EB] hover:underline"
                >
                  Collection details
                </button>
              )
            )}
            {collecting?.id === s.id && (
              <CollectionEditor
                sale={s}
                user={user}
                markCollected={collecting.mark}
                onClose={() => setCollecting(null)}
                onSaved={() => { setCollecting(null); onChanged?.(); load(); }}
              />
            )}

            {s.returnedAt && (
              <div className="mt-2 text-[11px] font-semibold text-[#7C5CD6] bg-[#7C5CD611] border border-[#7C5CD644] rounded px-2 py-1">
                Returned {fmtDateTime(s.returnedAt)}
                {s.returnedBy ? ` by ${s.returnedBy}` : ""} — back on the shelf, and out of the takings
              </div>
            )}

            {rowErr[s.id] && (
              <div className="mt-2 text-[11px] text-[#DC3B2E] flex items-start gap-1.5">
                <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {rowErr[s.id]}
              </div>
            )}

            {/* Corrected sales say so, and who by. */}
            {s.editedAt && (
              <div className="mt-2 text-[11px] text-[#5A6472]">
                <span className="font-semibold text-[#B45309]">Edited</span>
                {s.editedBy ? ` by ${s.editedBy}` : ""} · {fmtDateTime(s.editedAt)}
                {admin && (
                  <button
                    onClick={() => setChangesId(changesId === s.id ? null : s.id)}
                    className="ml-2 text-[#2563EB] font-semibold hover:underline"
                  >
                    {changesId === s.id ? "Hide changes" : "See what changed"}
                  </button>
                )}
                {admin && changesId === s.id && <SaleEditHistory saleId={s.id} />}
              </div>
            )}

            {admin && !s.returnedAt && editingId !== s.id && (
              <button
                onClick={() => setEditingId(s.id)}
                className="mt-2 w-full flex items-center justify-center gap-1.5 border border-[#DEE3E9] rounded-md py-2 text-[11px] font-bold uppercase tracking-wide text-[#5A6472] hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <Pencil size={13} /> Edit sale
              </button>
            )}
            {admin && editingId === s.id && (
              <SaleEditor
                sale={s}
                user={user}
                onClose={() => setEditingId(null)}
                onSaved={() => { setEditingId(null); onChanged?.(); load(); }}
              />
            )}

            {mayUndo(s) && (
              <button
                onClick={() => markReturned(s)}
                disabled={busyId === s.id}
                className="mt-2 w-full flex items-center justify-center gap-1.5 border border-[#DEE3E9] rounded-md py-2 text-[11px] font-bold uppercase tracking-wide text-[#5A6472] hover:border-[#7C5CD6] hover:text-[#7C5CD6] disabled:opacity-50"
              >
                {busyId === s.id
                  ? <><Loader2 size={13} className="animate-spin" /> Putting it back…</>
                  : <><RotateCcw size={13} /> Returned</>}
              </button>
            )}

            {/* Delete — admin only, and allowed on ANY sale, including one already marked
                returned. Asks once, in the row, because it cannot be put back from here. */}
            {admin && deletingId !== s.id && (
              <button
                onClick={() => setDeletingId(s.id)}
                className="mt-2 w-full flex items-center justify-center gap-1.5 border border-[#DEE3E9] rounded-md py-2 text-[11px] font-bold uppercase tracking-wide text-[#5A6472] hover:border-[#DC3B2E] hover:text-[#DC3B2E]"
              >
                <Trash2 size={13} /> Delete sale
              </button>
            )}
            {admin && deletingId === s.id && (
              <div className="mt-2 border border-[#DC3B2E66] bg-[#DC3B2E08] rounded-md p-3 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wide text-[#DC3B2E]">Delete this sale?</div>
                <div className="text-[12px] text-[#1B2430] leading-relaxed">
                  {s.name} × {s.qty} · KES {Number(s.total || 0).toLocaleString()} will leave the sales list
                  and the reports{s.returnedAt ? " (it was already marked as returned)" : ""}. A copy is kept
                  in the owner's records.
                  {!s.returnedAt && " Stock is not changed — press Returned first if the goods came back."}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setDeletingId(null)}
                    disabled={busyId === s.id}
                    className="flex-1 border border-[#DEE3E9] rounded-md py-2.5 text-sm font-semibold text-[#5A6472] disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => deleteRow(s)}
                    disabled={busyId === s.id}
                    className="flex-1 bg-[#DC3B2E] text-white rounded-md py-2.5 text-sm font-bold uppercase tracking-wide disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {busyId === s.id
                      ? <><Loader2 size={14} className="animate-spin" /> Deleting…</>
                      : <><Trash2 size={14} /> Delete sale</>}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

/* ======================= ADD A SALE BY HAND =======================
   Two things the normal "Record a sale" screen cannot do:
     1. sell a part that is not on the list (typed name, typed price);
     2. record a sale that happened on another day — last week, three months ago.
   The date chosen is the date the sale carries, so Reports, the cash book and the
   All Sales list show it on that day. Stock is left alone unless asked, because an
   old sale's stock was normally dealt with at the time. */
/* ======================= COLLECTION: "to be collected" =======================
   A sale is either HANDED OVER (the default, and every old sale) or TO BE COLLECTED.
   Who is collecting, their number, their ID and the day are all OPTIONAL — they are
   never asked for unless somebody opens the box, and they are not printed on
   receipts. See supabase/sale_collection_offline.sql. */
const EMPTY_COLLECTION = { status: "collected", open: false, name: "", phone: "", idNo: "", on: "" };

const todayYmd = () => {
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
};
const dayText = (ymd) => {
  const d = new Date(`${ymd}T12:00`);
  return isNaN(d) ? String(ymd) : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

/* What goes to the database. null = "an ordinary handed-over sale, nothing to say". */
function collectionPayload(c) {
  if (!c) return null;
  const name = c.name.trim(), phone = c.phone.trim(), idNo = c.idNo.trim();
  const has = name || phone || idNo || c.on;
  if (c.status === "collected" && !has) return null;
  return {
    fulfilment: c.status,
    collector_name: name, collector_phone: phone, collector_id_no: idNo,
    collect_on: c.status === "pending" ? (c.on || "") : "",
  };
}

function SaleCollectionFields({ value, onChange }) {
  const set = (patch) => onChange({ ...value, ...patch });
  const pending = value.status === "pending";
  const pill = (on) =>
    `flex-1 rounded-md py-2.5 font-semibold text-sm border ${on ? "bg-[#2563EB18] border-[#2563EB] text-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`;
  return (
    <div className="mb-3 space-y-2">
      <div className="text-xs font-semibold uppercase tracking-wide text-[#5A6472]">The goods</div>
      <div className="flex gap-2">
        <button type="button" onClick={() => set({ status: "collected" })} className={pill(!pending)}>Handed over</button>
        <button type="button" onClick={() => set({ status: "pending" })} className={pill(pending)}>To be collected</button>
      </div>
      {pending && (
        <div className="text-[11px] text-[#92400E]">
          Sold, but the customer has not taken it yet. It stays on the “To be collected” list until you mark it collected.
        </div>
      )}
      {!value.open ? (
        <button type="button" onClick={() => set({ open: true })} className="text-[12px] font-semibold text-[#2563EB]">
          + Add collector details (optional)
        </button>
      ) : (
        <div className="space-y-2 border border-[#DEE3E9] rounded-md p-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label={pending ? "Who will collect" : "Who collected"}>
              <input value={value.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Their phone">
              <input value={value.phone} onChange={(e) => set({ phone: e.target.value })} className={inputCls} inputMode="tel" />
            </Field>
          </div>
          <div className={pending ? "grid grid-cols-2 gap-3" : ""}>
            <Field label="ID number">
              <input value={value.idNo} onChange={(e) => set({ idNo: e.target.value })} className={inputCls} />
            </Field>
            {pending && (
              <Field label="Will collect on">
                <input type="date" value={value.on} onChange={(e) => set({ on: e.target.value })} className={inputCls} />
              </Field>
            )}
          </div>
          <button type="button" onClick={() => set({ open: false, name: "", phone: "", idNo: "", on: "" })}
            className="text-[12px] text-[#5A6472] underline">
            Remove these details
          </button>
        </div>
      )}
    </div>
  );
}

/* Open on a sale already saved: mark it collected, or fill in / correct who. Any
   staff member may do this — it moves no money and no stock. */
function CollectionEditor({ sale, user, onClose, onSaved, markCollected = false }) {
  const [status, setStatus] = useState(markCollected ? "collected" : sale.fulfilment);
  const [name, setName] = useState(sale.collectorName || "");
  const [phone, setPhone] = useState(sale.collectorPhone || "");
  const [idNo, setIdNo] = useState(sale.collectorIdNo || "");
  const [on, setOn] = useState(sale.collectOn || "");
  const [date, setDate] = useState(() => {
    if (sale.collectedAt) {
      const d = new Date(sale.collectedAt);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }
    return todayYmd();
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pending = status === "pending";

  const submit = async () => {
    setErr(""); setBusy(true);
    try {
      const patch = {
        fulfilment: status,
        collector_name: name.trim(), collector_phone: phone.trim(), collector_id_no: idNo.trim(),
        collect_on: pending ? on : (on || ""),
      };
      if (!pending) {
        patch.collected_at = date === todayYmd() ? new Date().toISOString() : new Date(`${date}T12:00`).toISOString();
      }
      await api.setSaleCollection(sale.id, patch, user || "");
      onSaved();
    } catch (e) {
      setErr(/nothing was changed/i.test(e.message || "") ? "Nothing has been changed." : (e.message || "Couldn't save that."));
    } finally {
      setBusy(false);
    }
  };
  const pill = (v) =>
    `flex-1 rounded-md py-2 font-semibold text-sm border ${status === v ? "bg-[#2563EB18] border-[#2563EB] text-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`;

  return (
    <div className="mt-2 border border-[#2563EB66] bg-[#2563EB08] rounded-md p-3 space-y-2.5">
      <div className="text-xs font-bold uppercase tracking-wide text-[#2563EB]">Collection</div>
      <div className="flex gap-2">
        <button onClick={() => setStatus("collected")} className={pill("collected")}>Collected</button>
        <button onClick={() => setStatus("pending")} className={pill("pending")}>Not collected yet</button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={pending ? "Who will collect" : "Who collected"}>
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Their phone">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} inputMode="tel" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="ID number">
          <input value={idNo} onChange={(e) => setIdNo(e.target.value)} className={inputCls} />
        </Field>
        {pending ? (
          <Field label="Will collect on">
            <input type="date" value={on} onChange={(e) => setOn(e.target.value)} className={inputCls} />
          </Field>
        ) : (
          <Field label="Collected on">
            <input type="date" value={date} max={todayYmd()} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </Field>
        )}
      </div>
      <div className="text-[11px] text-[#5A6472]">
        Every field is optional. This does not change the money or the stock.
      </div>
      {err && (
        <div className="text-[12px] text-[#DC3B2E] flex items-start gap-1.5">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {err}
        </div>
      )}
      <div className="flex gap-2">
        <button onClick={onClose} className="flex-1 border border-[#DEE3E9] rounded-md py-2.5 text-sm font-semibold text-[#5A6472]">Cancel</button>
        <button onClick={submit} disabled={busy}
          className="flex-1 bg-[#2563EB] text-[#F3F5F8] rounded-md py-2.5 text-sm font-bold uppercase tracking-wide disabled:opacity-50 flex items-center justify-center gap-2">
          {busy ? <><Loader2 size={14} className="animate-spin" /> Saving…</> : "Save"}
        </button>
      </div>
    </div>
  );
}

function ManualSaleForm({ items, categories, user, onDone }) {
  const pad = (n) => String(n).padStart(2, "0");
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

  const [query, setQuery] = useState("");
  const [part, setPart] = useState(null);          // a stock part, or null for a typed one
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState("");
  const [buyer, setBuyer] = useState("");
  const [phone, setPhone] = useState("");
  const [paid, setPaid] = useState(true);
  const [method, setMethod] = useState("Cash");
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState(nowTime());
  const [deduct, setDeduct] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(null);

  const [col, setCol] = useState(EMPTY_COLLECTION);
  const isToday = date === todayStr();
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || part) return [];
    return items.filter((i) => matchesQuery(i, categories.find((c) => c.key === i.cat), q)).slice(0, 6);
  }, [items, categories, query, part]);

  const choose = (it) => {
    setPart(it); setName(it.name || `${it.brand} ${it.model}`); setPrice(String(it.price ?? ""));
    setQuery(it.code);
  };
  const clearPart = () => { setPart(null); setName(""); setPrice(""); setQuery(""); };
  const useTyped = () => { setPart(null); setName(query.trim()); };

  // Stock is only touched for a part on the list, and by default only for a sale made today.
  useEffect(() => { setDeduct(isToday); }, [isToday, part]);

  const n = Math.max(1, Math.floor(Number(qty) || 1));
  const total = n * (Number(price) || 0);
  const future = date > todayStr();
  const ready = name.trim() && price !== "" && Number(price) >= 0 && date && !future && !busy;

  const submit = async () => {
    setErr(""); setBusy(true);
    try {
      const when = new Date(`${date}T${time || "12:00"}`);
      const r = await api.recordManualSale({
        when, code: part?.code || "", name, qty: n, unitPrice: Number(price),
        buyer, phone, paid, method, deduct: Boolean(part) && deduct,
        collection: collectionPayload(col),
      }, user);
      setDone({ name: name.trim(), n, total: r.total, date, queued: Boolean(r.queued), pending: col.status === "pending" });
      setPart(null); setName(""); setQty("1"); setPrice(""); setBuyer(""); setPhone(""); setQuery("");
      setCol(EMPTY_COLLECTION);
      onDone?.();
    } catch (e) {
      setErr(e.message || "Couldn't save that sale.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="text-xs text-[#5A6472] bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3 leading-relaxed">
        Use this for a part that is not on the list, or for a sale you forgot to record.
        Pick the real date and it will show on that date in All Sales and in the reports.
      </div>

      {done && (
        <div className="bg-[#E7F6F0] border border-[#15926A] text-[#0F6B4D] rounded-md p-3 text-sm flex items-start gap-2">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          <span>
            {done.queued ? "Saved on this phone (no signal) — it will send by itself: " : "Saved: "}
            {done.n} × {done.name} — KES {done.total.toLocaleString()} on {done.date}
            {done.pending ? " · to be collected" : ""}.
          </span>
        </div>
      )}

      <Field label="Part sold" hint="Search the list, or just type any part name">
        <div className="relative">
          <input
            value={query}
            onChange={(e) => { setQuery(e.target.value); if (part) { setPart(null); } setName(e.target.value); setDone(null); }}
            placeholder="Code, name, or vehicle…"
            className={inputCls}
          />
          {part && (
            <button onClick={clearPart} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#5A6472]" aria-label="Clear part">
              <X size={14} />
            </button>
          )}
        </div>
      </Field>

      {!part && query.trim() && (
        <div className="space-y-1.5">
          {matches.map((it) => (
            <button key={it.code} onClick={() => choose(it)}
              className="w-full text-left bg-white border border-[#DEE3E9] rounded-md px-3 py-2 hover:border-[#2563EB]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[#2563EB]">{it.code}</span>
                <span className="text-[11px] text-[#5A6472]">{it.qty} in stock · KES {Number(it.price).toLocaleString()}</span>
              </div>
              <div className="text-sm font-medium text-[#1B2430] truncate">{it.name || `${it.brand} ${it.model}`}</div>
            </button>
          ))}
          <button onClick={useTyped}
            className="w-full text-left border border-dashed border-[#2563EB] text-[#2563EB] rounded-md px-3 py-2 text-sm font-semibold">
            + Sell “{query.trim()}” as a part not on the list
          </button>
        </div>
      )}

      {(part || name.trim()) && (
        <>
          <Field label="Name on the sale">
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </Field>
          {!part && (
            <div className="text-[11px] text-[#B45309] -mt-1">
              Not on the list — recorded as a sale only; nothing is added to or taken from stock.
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="How many">
              <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} className={inputCls} inputMode="numeric" />
            </Field>
            <Field label="Price each (KES)">
              <input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} inputMode="decimal" />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Date sold">
              <input type="date" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Time">
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} />
            </Field>
          </div>
          {!isToday && (
            <div className="text-[11px] text-[#5A6472] -mt-1">
              This will appear in the reports on {date}, not today.
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Customer (optional)">
              <input value={buyer} onChange={(e) => setBuyer(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Phone (optional)">
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} inputMode="tel" />
            </Field>
          </div>

          <div className="flex gap-2">
            {[{ v: true, l: "Paid" }, { v: false, l: "Not paid" }].map((o) => (
              <button key={o.l} onClick={() => setPaid(o.v)}
                className={`flex-1 rounded-md py-2.5 font-semibold text-sm border ${paid === o.v ? "bg-[#2563EB18] border-[#2563EB] text-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`}>
                {o.l}
              </button>
            ))}
          </div>
          {paid && (
            <div className="flex gap-2">
              {["Cash", "M-PESA", "Bank"].map((m) => (
                <button key={m} onClick={() => setMethod(m)}
                  className={`flex-1 rounded-md py-2.5 font-semibold text-sm border ${method === m ? "bg-[#2563EB18] border-[#2563EB] text-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`}>
                  {m}
                </button>
              ))}
            </div>
          )}

          {part && (
            <label className="flex items-start gap-2 text-sm text-[#1B2430]">
              <input type="checkbox" checked={deduct} onChange={(e) => setDeduct(e.target.checked)} className="mt-1" />
              <span>
                Also take {n} off the stock count ({part.qty} in stock now)
                {!isToday && <span className="block text-[11px] text-[#5A6472]">Usually leave this off for an old sale — the stock was already dealt with then.</span>}
              </span>
            </label>
          )}

          <SaleCollectionFields value={col} onChange={setCol} />

          <div className="text-sm text-[#5A6472]">
            Total: <span className="text-[#2563EB] font-bold">KES {total.toLocaleString()}</span> ({n} × {(Number(price) || 0).toLocaleString()})
          </div>

          {err && (
            <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 text-sm flex items-start gap-2">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {err}
            </div>
          )}

          <button onClick={submit} disabled={!ready}
            className="w-full bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 disabled:opacity-50">
            {busy ? <><Loader2 size={16} className="animate-spin" /> Saving…</> : <><ShoppingCart size={18} /> Save sale</>}
          </button>
        </>
      )}
    </div>
  );
}

/* ======================= A PART THAT DOES NOT EXIST YET - ADD IT AND SELL IT =======================
   A customer is at the counter with a part that was never entered into the system. Type it
   in here and sell it in the same step.

   Two ways, chosen by the first switch:
     - KEEP IT ON THE STOCK LIST (the default): the part is created for real - code, section,
       price - and then sold through the normal sale, so the ledger, the receipts and the
       reports all see an ordinary part. "Left on the shelf after this sale" says how many
       are still there once this one has gone (usually none).
     - JUST SELL IT: recorded as a sale only; nothing is added to the stock list. */
function NewPartSaleForm({ items, categories, user, onDone }) {
  const sections = useMemo(() => categories.filter((c) => !c.unnamed), [categories]);
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("1");
  const [keep, setKeep] = useState(true);
  const [catKey, setCatKey] = useState("");
  const [onShelf, setOnShelf] = useState("0");
  const [buyer, setBuyer] = useState("");
  const [phone, setPhone] = useState("");
  const [paid, setPaid] = useState(true);
  const [method, setMethod] = useState("Cash");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(null);

  const n = Math.max(1, Math.floor(Number(qty) || 1));
  const extra = Math.max(0, Math.floor(Number(onShelf) || 0));
  const total = n * (Number(price) || 0);
  const ready = name.trim() && price !== "" && Number(price) >= 0 && (!keep || catKey) && !busy;

  const submit = async () => {
    setErr("");
    setBusy(true);
    let savedCode = "";
    try {
      const cleanName = name.trim();
      let r;
      if (keep) {
        const newItem = {
          cat: catKey, brand: brand.trim(), model: model.trim(), yearFrom: null, yearTo: null,
          condition: "", side: "", variant: "", name: cleanName, price: Number(price),
          qty: n + extra, min: "", location: "", supplier: "",
          notes: "Added from the Sales screen while it was being sold.", images: [], status: "Active",
        };
        const serial = await api.nextSerial();
        const base = generateCode(newItem, items).replace(/-\d+$/, "");
        const code = `${base}-${String(serial).padStart(4, "0")}`;
        await api.insertItem({ ...newItem, code }, user);
        savedCode = code;
        r = await api.sellItem({
          code, name: cleanName, qty: n, buyer, phone, paid, total, method: paid ? method : "Cash", deduct: true,
        }, user);
      } else {
        r = await api.recordManualSale({
          when: new Date(), code: "", name: cleanName, qty: n, unitPrice: Number(price),
          buyer, phone, paid, method: paid ? method : "Cash", deduct: false,
        }, user);
      }
      setDone({ name: cleanName, n, total, code: keep ? savedCode : "", queued: Boolean(r?.queued), left: extra });
      setName(""); setBrand(""); setModel(""); setPrice(""); setQty("1"); setOnShelf("0");
      setBuyer(""); setPhone(""); setPaid(true); setMethod("Cash");
      onDone?.();
    } catch (e) {
      /* The part may exist already when it is the SALE that failed. Said plainly, so the
         person does not add it a second time. */
      setErr(
        savedCode
          ? `${savedCode} was added to the stock list, but the sale did not go through (${e.message || "unknown error"}). Find it under Record a sale to sell it.`
          : e.message || "Couldn't save that."
      );
      if (savedCode) onDone?.();
    } finally {
      setBusy(false);
    }
  };

  const toggleBtn = (on, title, sub, value) => (
    <button
      onClick={() => setKeep(value)}
      className={`flex-1 rounded-md py-2.5 px-2 text-sm border text-left ${
        on ? "bg-[#2563EB18] border-[#2563EB] text-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"
      }`}
    >
      <div className="font-semibold">{title}</div>
      <div className="text-[11px] opacity-80">{sub}</div>
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="text-xs text-[#5A6472] bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3 leading-relaxed">
        For a part that is not on the system yet. Type it in, and it is added and sold in one go.
      </div>

      {done && (
        <div className="bg-[#E7F6F0] border border-[#15926A] text-[#0F6B4D] rounded-md p-3 text-sm flex items-start gap-2">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          <span>
            {done.queued ? "Saved on this phone (no signal) — it will send by itself: " : "Sold: "}
            {done.n} × {done.name} — KES {done.total.toLocaleString()}
            {done.code ? ` · added to the stock list as ${done.code}${done.left ? ` (${done.left} left on the shelf)` : ""}` : " · sale only, not added to stock"}.
          </span>
        </div>
      )}

      <Field label="Part name">
        <input value={name} onChange={(e) => { setName(e.target.value); setDone(null); }} placeholder="e.g. Front bumper — Toyota Axio 2014" className={inputCls} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="How many are you selling?">
          <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} className={inputCls} inputMode="numeric" />
        </Field>
        <Field label="Price each (KES)">
          <input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} inputMode="decimal" />
        </Field>
      </div>

      <Field label="Add it to the stock list?">
        <div className="flex gap-3">
          {toggleBtn(keep, "Yes, add it", "Keep it as a part", true)}
          {toggleBtn(!keep, "Just sell it", "Sale only", false)}
        </div>
      </Field>

      {keep && (
        <>
          <Field label="Which section does it belong in?">
            <select value={catKey} onChange={(e) => setCatKey(e.target.value)} className={inputCls}>
              <option value="">Choose a section…</option>
              {sections.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Car make (optional)">
              <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Toyota" className={inputCls} />
            </Field>
            <Field label="Model (optional)">
              <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="Axio" className={inputCls} />
            </Field>
          </div>
          <Field label="Left on the shelf after this sale" hint="Leave at 0 if this was the only one.">
            <input type="number" min="0" value={onShelf} onChange={(e) => setOnShelf(e.target.value)} className={inputCls} inputMode="numeric" />
          </Field>
        </>
      )}
      {!keep && (
        <div className="text-[11px] text-[#B45309] -mt-1">
          Recorded as a sale only — nothing is added to the stock list.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Customer (optional)">
          <input value={buyer} onChange={(e) => setBuyer(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Phone (optional)">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} inputMode="tel" />
        </Field>
      </div>

      <div className="flex gap-2">
        {[{ v: true, l: "Paid" }, { v: false, l: "Not paid" }].map((o) => (
          <button key={o.l} onClick={() => setPaid(o.v)}
            className={`flex-1 rounded-md py-2.5 font-semibold text-sm border ${paid === o.v ? "bg-[#2563EB18] border-[#2563EB] text-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`}>
            {o.l}
          </button>
        ))}
      </div>
      {paid && (
        <div className="flex gap-2">
          {["Cash", "M-PESA", "Bank"].map((m) => (
            <button key={m} onClick={() => setMethod(m)}
              className={`flex-1 rounded-md py-2.5 font-semibold text-sm border ${method === m ? "bg-[#2563EB18] border-[#2563EB] text-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`}>
              {m}
            </button>
          ))}
        </div>
      )}

      <div className="text-sm text-[#5A6472]">
        Total: <span className="text-[#2563EB] font-bold">KES {total.toLocaleString()}</span> ({n} × {(Number(price) || 0).toLocaleString()})
      </div>

      {err && (
        <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 text-sm flex items-start gap-2">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {err}
        </div>
      )}

      <button onClick={submit} disabled={!ready}
        className="w-full bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 disabled:opacity-50">
        {busy ? <><Loader2 size={16} className="animate-spin" /> Saving…</> : <><ShoppingCart size={18} /> {keep ? "Add part & sell it" : "Save sale"}</>}
      </button>
    </div>
  );
}

/* ======================= SALES ======================= */
/* ---------- SELL SEVERAL PARTS IN ONE SALE ----------
   One customer, one list: add the parts by searching, or write the list the way it
   is said ("headlight toyota premio left @ 8000", "bumper note x2 @ 6500") and let the
   shop find them. Every line keeps its own quantity and its own price, both can be
   changed before anything is recorded, and nothing is recorded until Sell all. Each
   line is saved as an ordinary sale of that part, so stock, the cash book, Undo
   and Edit sale all behave exactly as they do for a single sale. */
function MultiSaleForm({ items, categories, onSellMany }) {
  const [query, setQuery] = useState("");
  const [lines, setLines] = useState([]); // { key, code, qty, price }
  const [listText, setListText] = useState("");
  const [notFound, setNotFound] = useState([]);
  const [buyer, setBuyer] = useState("");
  const [phone, setPhone] = useState("");
  const [payment, setPayment] = useState("Paid");
  const [method, setMethod] = useState("Cash");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const byCode = useMemo(() => new Map(items.map((i) => [i.code, i])), [items]);
  const catOf = (i) => categories.find((c) => c.key === i.cat);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return items.filter((i) => matchesQuery(i, catOf(i), q)).slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, categories, query]);

  const addCode = (code, qty = 1, price = "") => {
    setResult(null);
    setLines((prev) => {
      const at = prev.findIndex((l) => l.code === code);
      if (at !== -1 && price === "") {
        return prev.map((l, i) => (i === at ? { ...l, qty: String((Number(l.qty) || 0) + qty) } : l));
      }
      return [...prev, { key: `${code}-${Date.now()}-${prev.length}`, code, qty: String(qty), price: String(price) }];
    });
  };
  const patchLine = (key, ch) => setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...ch } : l)));
  const dropLine = (key) => setLines((prev) => prev.filter((l) => l.key !== key));

  /* The written list: one part per line. Price after @ (or a last number of three
     digits or more), pieces as x2 / 2x / 2 pcs. The words left over are searched
     like the box above, and the best match is added - preferring one that is in
     stock. A line that finds nothing is listed so it is not silently lost. */
  const readList = () => {
    const miss = [];
    let added = 0;
    for (const raw of listText.split(/\n|;/).map((x) => x.trim()).filter(Boolean)) {
      let rest = raw.replace(/^\s*(?:\d{1,3}[.)]\s+|[-*•]\s+)/, "");
      let price = "";
      let qty = 1;
      let m = rest.match(/@\s*([\d,]+)/);
      if (m) { price = m[1].replace(/,/g, ""); rest = rest.replace(m[0], " "); }
      else {
        m = rest.match(/(?:^|\s)(?:ksh\.?|kes)?\s*([\d,]{3,})\s*(?:\/=|bob)?\s*$/i);
        if (m) { price = m[1].replace(/,/g, ""); rest = rest.slice(0, m.index); }
      }
      m = rest.match(/\bx\s*(\d+)\b|\b(\d+)\s*x\b|\b(\d+)\s*(?:pcs|pc|pieces)\b/i);
      if (m) { qty = Number(m[1] || m[2] || m[3]) || 1; rest = rest.replace(m[0], " "); }
      const q = rest.replace(/[,()]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
      if (!q) continue;
      const found = items.filter((i) => matchesQuery(i, catOf(i), q));
      const best = found.find((i) => i.qty > 0) || found[0];
      if (!best) { miss.push(raw); continue; }
      addCode(best.code, qty, price);
      added += 1;
    }
    setNotFound(miss);
    if (!miss.length) setListText("");
    if (added) setResult(null);
  };

  const rows = lines.map((l) => {
    const it = byCode.get(l.code);
    const qty = Math.max(0, Math.floor(Number(l.qty) || 0));
    const shelf = Number(it?.price) || 0;
    const typed = String(l.price).trim() === "" ? null : Number(l.price);
    const unit = typed !== null && isFinite(typed) && typed >= 0 ? typed : shelf;
    const stock = Number(it?.qty) || 0;
    const problem = !it ? "Part not found"
      : qty < 1 ? "Quantity must be at least 1"
      : qty > stock ? (stock === 0 ? "None in stock" : `Only ${stock} in stock`)
      : "";
    return { ...l, it, qty, unit, shelf, stock, problem, total: qty * unit };
  });
  const grand = rows.reduce((t, r) => t + r.total, 0);
  const pieces = rows.reduce((t, r) => t + r.qty, 0);
  const bad = rows.filter((r) => r.problem);

  const sellAll = async () => {
    if (!rows.length || bad.length || busy) return;
    setBusy(true);
    const r = await onSellMany(
      rows.map((x) => ({
        code: x.code, name: x.it?.name || undefined, qty: x.qty, buyer, phone,
        paid: payment === "Paid", total: x.total, method, deduct: true, sourceBranch: "",
        collection: null, when: null,
      }))
    );
    setBusy(false);
    if (r?.failed?.length) {
      // Keep only what did not go through, so pressing again cannot sell a line twice.
      const failedCodes = new Set(r.failed.map((f) => f.code));
      setLines((prev) => prev.filter((l) => failedCodes.has(l.code)));
      setResult({ ok: r.ok, failed: r.failed });
    } else {
      setLines([]); setBuyer(""); setPhone(""); setQuery(""); setNotFound([]);
      setResult({ ok: r?.ok || rows.length, failed: [] });
    }
  };

  return (
    <div>
      <div className="text-[#5A6472] text-xs mb-3 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3 leading-relaxed">
        One customer, several parts. Search and tap parts to add them, or write the list and press{" "}
        <span className="font-semibold text-[#1B2430]">Find these parts</span>. Each part keeps its own
        quantity and its own price — change either before you sell. A left and a right headlight are
        two different parts, so add the side that was sold.
      </div>

      <Field label="Find a part to add">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Code, name, side or vehicle…" className={inputCls} />
      </Field>
      {matches.length > 0 && (
        <div className="space-y-2 mb-3">
          {matches.map((i) => (
            <button
              key={i.code}
              onClick={() => { addCode(i.code); setQuery(""); }}
              className="w-full text-left bg-white border border-[#DEE3E9] rounded-md p-3 flex items-center gap-3 active:bg-[#EEF2F6]"
            >
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-[#1B2430] truncate">{i.name}</div>
                <div className="text-[11px] text-[#5A6472] truncate">
                  {[i.side && i.side !== "Not Applicable" ? i.side : "", i.yearFrom ? `${i.yearFrom}${i.yearTo && i.yearTo !== i.yearFrom ? "–" + i.yearTo : ""}` : "", i.color].filter(Boolean).join(" · ")}
                  {" "}<span className="font-mono">{i.code}</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-bold text-[#1B2430]">{Number(i.price || 0).toLocaleString()}</div>
                <div className={`text-[11px] ${i.qty > 0 ? "text-[#15926A]" : "text-[#DC3B2E]"}`}>{i.qty} in stock</div>
              </div>
              <Plus size={16} className="text-[#2563EB] shrink-0" />
            </button>
          ))}
        </div>
      )}

      <Field label="Or write the list">
        <textarea
          value={listText}
          onChange={(e) => setListText(e.target.value)}
          rows={4}
          placeholder={"headlight toyota premio left @ 8000\nrear bumper nissan note x2 @ 6500"}
          className={inputCls + " font-mono text-sm"}
        />
      </Field>
      <button
        onClick={readList}
        disabled={!listText.trim()}
        className="w-full mb-3 border border-[#2563EB] text-[#2563EB] font-bold uppercase tracking-wide rounded-md py-2.5 text-xs flex items-center justify-center gap-2 disabled:opacity-40"
      >
        <Wand2 size={15} /> Find these parts
      </button>
      {notFound.length > 0 && (
        <div className="mb-3 text-xs text-[#DC3B2E] bg-[#FBEAE8] border border-[#DC3B2E] rounded p-2">
          <div className="font-semibold mb-1">No part found for:</div>
          {notFound.map((x, i) => <div key={i} className="font-mono">{x}</div>)}
          <div className="mt-1 text-[#5A6472]">Left in the box above so you can fix the words and try again.</div>
        </div>
      )}

      {rows.length > 0 && (
        <div className="space-y-2 mb-3">
          <div className="text-xs font-bold uppercase tracking-wide text-[#5A6472]">This sale — {rows.length} line{rows.length !== 1 ? "s" : ""}, {pieces} piece{pieces !== 1 ? "s" : ""}</div>
          {rows.map((r) => (
            <div key={r.key} className={`bg-white border rounded-md p-3 ${r.problem ? "border-[#DC3B2E]" : "border-[#DEE3E9]"}`}>
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-[#1B2430]">{r.it?.name || r.code}</div>
                  <div className="text-[11px] text-[#5A6472]">
                    {r.it?.side && r.it.side !== "Not Applicable" ? <span className="font-bold text-[#1B2430]">{r.it.side} · </span> : null}
                    <span className="font-mono">{r.code}</span> · {r.stock} in stock · shelf price {r.shelf.toLocaleString()}
                  </div>
                </div>
                <button onClick={() => dropLine(r.key)} className="text-[#DC3B2E] p-1" aria-label="Remove this line"><X size={18} /></button>
              </div>
              <div className="flex gap-2 mt-2 items-end">
                <div className="w-20">
                  <label className="block text-[10px] font-bold uppercase tracking-wide text-[#5A6472] mb-1">Qty</label>
                  <input type="number" inputMode="numeric" min="1" value={lines.find((l) => l.key === r.key)?.qty ?? ""}
                    onChange={(e) => patchLine(r.key, { qty: e.target.value })} className={inputCls} />
                </div>
                <div className="flex-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wide text-[#5A6472] mb-1">Price each</label>
                  <input type="number" inputMode="decimal" min="0" value={lines.find((l) => l.key === r.key)?.price}
                    placeholder={String(r.shelf)} onChange={(e) => patchLine(r.key, { price: e.target.value })} className={inputCls} />
                </div>
                <div className="text-right w-24 pb-2">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-[#5A6472]">Line</div>
                  <div className="text-sm font-bold text-[#1B2430]">{r.total.toLocaleString()}</div>
                </div>
              </div>
              {r.problem && <div className="text-[11px] text-[#DC3B2E] mt-1.5 flex items-center gap-1"><AlertTriangle size={12} /> {r.problem}</div>}
            </div>
          ))}

          <div className="flex items-center justify-between bg-[#1B2430] text-[#F3F5F8] rounded-md px-4 py-3">
            <span className="text-xs font-bold uppercase tracking-wide">Total</span>
            <span className="text-lg font-bold">{grand.toLocaleString()}</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Buyer (optional)"><input value={buyer} onChange={(e) => setBuyer(e.target.value)} className={inputCls} /></Field>
            <Field label="Phone (optional)"><input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className={inputCls} /></Field>
            <Field label="Payment">
              <select value={payment} onChange={(e) => setPayment(e.target.value)} className={inputCls}>
                {PAYMENT.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </Field>
            <Field label="Paid by">
              <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
                {["Cash", "M-Pesa", "Bank"].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </Field>
          </div>

          <button
            onClick={sellAll}
            disabled={busy || bad.length > 0}
            className="w-full bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : <ShoppingCart size={18} />}
            {busy ? "Recording…" : `Sell all ${rows.length} line${rows.length !== 1 ? "s" : ""}`}
          </button>
          {bad.length > 0 && <div className="text-[11px] text-[#DC3B2E] text-center">Fix the red line{bad.length !== 1 ? "s" : ""} first.</div>}
        </div>
      )}

      {result && (
        <div className={`mt-3 text-xs rounded-md p-3 border ${result.failed.length ? "text-[#DC3B2E] bg-[#FBEAE8] border-[#DC3B2E]" : "text-[#15926A] bg-[#E6F6EF] border-[#15926A]"}`}>
          {result.ok > 0 && <div className="font-semibold">{result.ok} line{result.ok !== 1 ? "s" : ""} recorded.</div>}
          {result.failed.map((f) => <div key={f.code}>{f.code}: {f.error} — still on the list, nothing was recorded for it.</div>)}
        </div>
      )}
    </div>
  );
}

export function SellTab({ items, categories, onSell, onSellMany, onAddStock, initialCode = "",
                          user = "", admin = false, onChanged }) {
  /* Recording a sale and looking back at the ones already recorded are the same
     job at the same counter — "did that go through?" is asked ten seconds after
     the sale, not on a different screen in a different part of the menu. So they
     share this tab, and the switch disappears mid-sale (below) because while a
     customer is standing there the screen belongs to their part. */
  const [mode, setMode] = useState("sell");
  const [query, setQuery] = useState("");
  // A part long-pressed in Search arrives already chosen.
  const [picked, setPicked] = useState(
    () => (initialCode ? items.find((i) => i.code === initialCode) || null : null)
  );
  /* Always the live row, not the copy taken when it was tapped. The count can
     change under us — another phone sells one, or the count is corrected right
     here — and a stale copy would price and cap the sale against a number that
     is no longer true. */
  const selected = useMemo(
    /* A part taken from the main shop keeps its own row: its code is the MAIN shop's
       and could be the code of a different part on this shelf. */
    () => (picked ? (picked.fromMain ? picked : items.find((i) => i.code === picked.code) || picked) : null),
    [items, picked]
  );
  const setSelected = setPicked;
  /* Correcting a wrong count from this screen, without leaving the sale.
     A part the system says it holds none of but which is sitting on the shelf
     used to be a dead end here: the row greyed out with nothing to tap, so the
     sale went in the exercise book instead and the system fell further behind. */
  const [fixQty, setFixQty] = useState("");
  const [fixing, setFixing] = useState(false);
  const [qty, setQty] = useState("1");
  /* What it actually sold for, per piece. Parts get haggled over and sold at a
     discount or above the shelf price, and the sale was being recorded at the
     list price regardless — so the money in the drawer never matched the sales
     figure, and every profit number downstream was wrong. Blank means the
     shelf price, so the ordinary sale is still one less thing to type. */
  const [unitPrice, setUnitPrice] = useState("");
  const [buyer, setBuyer] = useState("");
  const [phone, setPhone] = useState("");
  const [payment, setPayment] = useState("Paid");
  /* Which pot the money went into. The cash book keeps Cash, M-Pesa and Bank
     apart so the drawer can be counted against the Cash column — without this
     every sale would land in Cash and the count would never agree. */
  const [method, setMethod] = useState("Cash");
  const [deduct, setDeduct] = useState(true);        // true = sold from THIS branch (reduce stock)
  /* A part that is at the main shop. The shops it can be taken from come from the
     database (supabase/stock_from_main.sql); empty means the option stays hidden. */
  const [group, setGroup] = useState([]);
  const [mainOpen, setMainOpen] = useState(false);
  const [mainQ, setMainQ] = useState("");
  const [mainRows, setMainRows] = useState([]);
  const [mainBusy, setMainBusy] = useState(false);
  const [mainErr, setMainErr] = useState("");
  useEffect(() => { api.fetchStockGroup().then(setGroup).catch(() => setGroup([])); }, []);
  const mainShop = group.find((g) => g.isMain) || null;
  const canUseMain = Boolean(mainShop && mainShop.id !== currentShopId() && group.some((g) => g.id === currentShopId()));
  useEffect(() => {
    if (!mainOpen || !canUseMain) return undefined;
    const q = sellWords(mainQ).join(" ");
    if (q.length < 2) { setMainRows([]); setMainErr(""); return undefined; }
    let live = true;
    setMainBusy(true);
    const t = setTimeout(() => {
      api.searchMainStock(q)
        .then((r) => { if (live) { setMainRows(r); setMainErr(""); } })
        .catch((e) => { if (live) { setMainRows([]); setMainErr(e.message || String(e)); } })
        .finally(() => live && setMainBusy(false));
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [mainOpen, mainQ, canUseMain]);
  const [sourceBranch, setSourceBranch] = useState("");// where it came from when not deducting
  const [col, setCol] = useState(EMPTY_COLLECTION);   // optional: to be collected, and by whom
  const [soldOn, setSoldOn] = useState("");           // blank = today; otherwise the day it really happened
  /* ---- THE M-PESA PROMPT ----
     Only this shop has a till on the system, so only this shop gets the button —
     see the note in src/lib/mpesa.js about what pushing Jaspare's prompt from
     another company's counter would actually do to their customer's money. */
  const canPrompt = mpesaEnabled(currentShopSlug());
  /* Kept apart from `phone` above. That one is the customer's number ON THE SALE,
     which is often a landline, a relative's, or blank; this is the handset that is
     going to be asked for a PIN in the next ten seconds. They are usually the same
     number and must not be assumed to be. */
  const [payPhone, setPayPhone] = useState("");
  const [prompt, setPrompt] = useState(null);   // the live one, or null
  const [promptBusy, setPromptBusy] = useState(false);
  const [promptErr, setPromptErr] = useState("");
  /* Re-renders the countdown. The prompt dies after about a minute whether or not
     anything is looking at it, and a screen frozen on "asking" is how a cashier
     ends up waiting on a prompt that expired before the queue formed. */
  const [now, setNow] = useState(0);
  const matches = useMemo(() => {
    /* Counter wording ("sell Toyota Fielder front left headlight") against the
       live stock list. The ordinary search runs first and is never made stricter;
       the counter-wording matcher only ADDS parts it would have missed, e.g. a
       headlight whose side is just "Left". It proposes: the cashier still picks the
       part and confirms price, quantity and payment. */
    const words = sellWords(query);
    const q = words.join(" ");
    if (!q) return [];
    return items
      .filter((i) => {
        const cat = categories.find((c) => c.key === i.cat);
        return matchesQuery(i, cat, q) || partFits(i, cat?.label || "", words);
      })
      .slice(0, 8);
  }, [items, categories, query]);

  // When deducting from this branch we cap at our stock; when the goods come
  // from another branch there is no local cap.
  /* Pieces already sold on THIS phone with no signal and not yet sent. The list on
     screen cannot know about them, so without taking them off a second customer
     could be sold the same one-off part. */
  useOfflineQueue(React);
  const queuedHere = selected && !selected.fromMain ? pendingQty(currentShopId(), selected.code) : 0;
  const avail = selected ? Math.max(0, selected.qty - queuedHere) : 0;
  const cap = deduct ? avail : Infinity;
  const n = selected ? Math.max(1, Math.min(Number(qty) || 1, cap)) : 0;
  const listPrice = selected ? Number(selected.price) || 0 : 0;
  /* A typed 0 is honoured — a part genuinely given away free is a real thing
     and pretending it sold at list price would put money in the cash book that
     never arrived. Only a BLANK box falls back to the shelf price. */
  const typedPrice = unitPrice.trim() === "" ? null : Number(unitPrice);
  const effectivePrice = typedPrice !== null && isFinite(typedPrice) && typedPrice >= 0 ? typedPrice : listPrice;
  const total = selected ? n * effectivePrice : 0;
  const priceChanged = selected && effectivePrice !== listPrice;
  /* Nothing to deduct and nothing said about where it came from: the sale would
     record against stock that isn't there. Correcting the count or marking it as
     another branch's goods both clear it. */
  const blocked = Boolean(selected && deduct && avail === 0);
  const reset = () => {
    setSelected(null); setQty("1"); setUnitPrice(""); setBuyer(""); setPhone(""); setQuery("");
    setDeduct(true); setSourceBranch(""); setMethod("Cash"); setCol(EMPTY_COLLECTION); setSoldOn("");
    /* The prompt goes with the sale it was for. A paid prompt left on screen for
       the NEXT customer is the one way this feature could hand out a part for
       nothing, so it is cleared here and nowhere else is allowed to keep it. */
    setPayPhone(""); setPrompt(null); setPromptErr(""); setPromptBusy(false);
  };

  /* WHILE A PROMPT IS ON SOMEBODY'S PHONE.

     Nobody at a counter is going to press Check while a customer is typing a PIN
     in front of them, so the screen asks on its own — every four seconds, and
     every second for the countdown. It asks Safaricom through the edge function
     rather than waiting to be told by the callback, because the callback URL is
     public and being told is not the same as knowing (see supabase/mpesa.sql).

     It stops asking a minute after the prompt expired. A till that keeps polling a
     dead prompt all afternoon is a till nobody trusts the spinner on. */
  useEffect(() => {
    if (!prompt || prompt.status !== "sent") return;
    let alive = true;
    let ticks = 0;
    const id = setInterval(async () => {
      if (!alive) return;
      ticks += 1;
      setNow(Date.now());
      if (Date.now() - (prompt.sentAt || 0) > PROMPT_LIFETIME_MS + 60000) return;
      if (ticks % 4) return;
      const r = await api.checkMpesaPrompt(prompt.checkoutRequestId);
      /* Only a real answer is written in. An `ok: false` here means the question
         could not be asked — the network, or a project waking up — and letting
         that overwrite the status would turn a connection problem into a failed
         payment on screen. */
      if (alive && r && r.ok && r.status) setPrompt((prev) => (prev ? { ...prev, ...r } : prev));
    }, 1000);
    return () => { alive = false; clearInterval(id); };
  }, [prompt?.checkoutRequestId, prompt?.status, prompt?.sentAt]);

  const sendPrompt = async () => {
    setPromptErr("");
    const ph = normalisePhone(payPhone);
    if (ph.error) { setPromptErr(ph.error); return; }
    const amt = checkAmount(total);
    if (amt.error) { setPromptErr(amt.error); return; }
    setPromptBusy(true);
    const r = await api.sendMpesaPrompt(
      {
        phone: ph.msisdn,
        amount: amt.amount,
        forCode: selected ? selected.code : "",
        forCustomer: buyer,
      },
      user
    );
    setPromptBusy(false);
    if (!r || !r.ok) { setPromptErr((r && r.error) || "The prompt was not sent."); return; }
    /* `saved: false` means the prompt IS on the customer's phone but the row did
       not save, so nothing will ever poll it. Said out loud rather than swallowed:
       money may be about to move with no record of why. */
    setPrompt({
      checkoutRequestId: r.checkoutRequestId,
      amount: r.amount,
      phone: r.phone,
      status: "sent",
      sentAt: Date.now(),
      saved: r.saved !== false,
    });
    setNow(Date.now());
  };

  const checkPrompt = async () => {
    if (!prompt) return;
    setPromptBusy(true);
    const r = await api.checkMpesaPrompt(prompt.checkoutRequestId);
    setPromptBusy(false);
    setNow(Date.now());
    if (!r || !r.ok) { setPromptErr((r && r.error) || "Could not check just now."); return; }
    setPromptErr("");
    setPrompt((prev) => (prev ? { ...prev, ...r } : prev));
  };

  /* A prompt that was sent and has not been paid. The sale can still go through —
     the customer may hand over cash after cancelling — but it must not go through
     QUIETLY, which is what the wording on the button below is for. */
  const promptOutstanding = Boolean(prompt) && !isPaid(prompt);

  return (
    <div className="bp-fade-up">
      <SectionTitle
        eyebrow={mode === "many" ? "Several parts, one customer" : mode === "history" ? "Every sale on record" : mode === "manual" ? "Part not on the list, or an earlier date" : mode === "newpart" ? "A part that is not on the system yet" : "Record a sale"}
        title="Sales"
      />

      {/* Only between sales. Mid-sale this would be a way to lose a half-typed
          sale by tapping the wrong thing. */}
      {!selected && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-4">
          {[
            { id: "sell", label: "Record a sale", icon: ShoppingCart },
            { id: "many", label: "Sell several", icon: Boxes },
            { id: "newpart", label: "New part", icon: PackagePlus },
            { id: "manual", label: "Add sale", icon: Plus },
            { id: "history", label: "All sales", icon: Clock },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`flex-1 rounded-md py-2.5 text-sm font-bold uppercase tracking-wide border flex items-center justify-center gap-2 ${
                mode === m.id
                  ? "bg-[#2563EB] border-[#2563EB] text-[#F3F5F8]"
                  : "border-[#DEE3E9] text-[#5A6472]"
              }`}
            >
              <m.icon size={15} /> {m.label}
            </button>
          ))}
        </div>
      )}

      {mode === "many" && !selected ? (
        <MultiSaleForm items={items} categories={categories} onSellMany={onSellMany} />
      ) : mode === "history" && !selected ? (
        <SalesHistory user={user} admin={admin} onChanged={onChanged} />
      ) : mode === "newpart" && !selected ? (
        <NewPartSaleForm items={items} categories={categories} user={user} onDone={onChanged} />
      ) : mode === "manual" && !selected ? (
        <ManualSaleForm items={items} categories={categories} user={user} onDone={onChanged} />
      ) : !selected ? (
        <>
          <div className="mb-3 rounded-lg border border-[#2563EB33] bg-[#2563EB08] p-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1B2430] mb-1"><Wand2 size={16} className="text-[#2563EB]" /> AI Quick Sale</div>
            <p className="text-[11px] text-[#5A6472]">Type the part name naturally — for example, “sell Toyota Fielder front left headlight”. The system identifies matching stock items; choose the correct one to review price, quantity and payment before recording the sale.</p>
          </div>
          <Field label="What part did the customer buy?">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. Toyota Fielder front left headlight" className={inputCls} autoFocus />
          </Field>
          <div className="space-y-2">
            {/* A part showing none in stock is still tappable. It may be on the
                shelf with the count wrong, or it may be coming from another
                branch — both are real sales, and refusing the tap meant the only
                way to record either was on paper. What to do about the zero is
                asked on the next screen, where the part is in front of us. */}
            {matches.map((it) => (
              <button key={it.code} onClick={() => setSelected(it)} className="w-full text-left">
                <ItemCard item={it} categories={categories} />
                {it.qty === 0 && (
                  <div className="text-[11px] text-[#B45309] pl-1 pt-0.5">
                    System says none left — tap if you have it, or it came from another branch.
                  </div>
                )}
              </button>
            ))}
            {/* The part is at the main shop, not on this shelf. */}
            {canUseMain && (
              <div className="rounded-md border border-[#DEE3E9] bg-[#FFFFFF]">
                <button onClick={() => setMainOpen((v) => !v)} className="w-full text-left px-3 py-2.5 text-sm font-semibold text-[#2563EB] flex items-center gap-2">
                  <Building2 size={16} /> Not on our shelf? Look in {mainShop.name}
                </button>
                {mainOpen && (
                  <div className="border-t border-[#DEE3E9] p-3 space-y-2">
                    <input value={mainQ} onChange={(e) => setMainQ(e.target.value)} placeholder="e.g. Fielder front left headlight" className={inputCls} />
                    {mainBusy && <div className="text-xs text-[#5A6472]">Looking…</div>}
                    {mainErr && <div className="text-xs text-[#DC3B2E]">{mainErr}</div>}
                    {!mainBusy && !mainErr && mainQ.trim().length >= 2 && mainRows.length === 0 && (
                      <div className="text-xs text-[#5A6472]">Nothing in stock at the main shop matches that.</div>
                    )}
                    {mainRows.map((it) => (
                      <button key={it.code} onClick={() => { setDeduct(true); setSourceBranch(""); setSelected({ ...it, fromMain: true }); }} className="w-full text-left">
                        <ItemCard item={it} categories={categories} />
                        <div className="text-[11px] font-semibold text-[#2563EB] pl-1 pt-0.5">{it.qty} at {mainShop.name} — tap to sell it from there</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {/* Not on the system at all: add it and sell it in one step. */}
            <button
              onClick={() => setMode("newpart")}
              className="w-full text-left border border-dashed border-[#2563EB] text-[#2563EB] rounded-md px-3 py-2.5 text-sm font-semibold flex items-center gap-2"
            >
              <PackagePlus size={16} />
              {query.trim() && matches.length === 0
                ? `Not found — add “${query.trim()}” as a new part and sell it`
                : "Part not on the system? Add it and sell it"}
            </button>
          </div>
          {/* Only while nothing is being sold. During a sale the screen belongs to
              the part in front of the customer; between sales this is the question
              somebody actually has — did that one ever land. */}
          {canPrompt && <MpesaLog />}
        </>
      ) : (
        <>
          <div className="mb-4">
            <ItemCard item={selected} categories={categories} />
          </div>
          {selected.fromMain ? (
            <div className="mb-4 rounded-md border border-[#2563EB] bg-[#2563EB12] p-3 text-[13px] text-[#1B2430]">
              <div className="font-bold text-[#2563EB]">From {mainShop?.name || "the main shop"}</div>
              <div className="mt-0.5 text-[12px] text-[#5A6472]">
                {selected.qty} there. Confirming moves the pieces here and records the sale at this shop in one step; the
                main shop’s count goes down and both ledgers show it.
              </div>
            </div>
          ) : (
          <Field label="Where do the goods come from?">
            <div className="flex gap-3">
              {[
                { on: true, title: "This branch", sub: "Deduct from our stock" },
                { on: false, title: "Another branch", sub: "Don't deduct here" },
              ].map((opt) => {
                const active = deduct === opt.on;
                return (
                  <button
                    key={String(opt.on)}
                    onClick={() => { setDeduct(opt.on); if (opt.on) setSourceBranch(""); }}
                    className={`flex-1 rounded-md py-2.5 px-2 text-sm border text-left ${
                      active ? "bg-[#2563EB18] border-[#2563EB] text-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"
                    }`}
                  >
                    <div className="font-semibold">{opt.title}</div>
                    <div className="text-[11px] opacity-80">{opt.sub}</div>
                  </button>
                );
              })}
            </div>
          </Field>
          )}
          {!deduct && (
            <Field label="Which branch supplied it? (optional)">
              <input value={sourceBranch} onChange={(e) => setSourceBranch(e.target.value)} placeholder="e.g. Main Shop" className={inputCls} />
            </Field>
          )}
          {/* The count says none, but the part is here. Put the real number in
              from this screen: sending the person to Add New Stock to fix it and
              back again to sell is two screens too many while a customer waits,
              and what happened instead was that the sale never got typed in. */}
          {selected.qty > 0 && avail === 0 && deduct && (
            <div className="mb-4 rounded-md border border-[#D4A72C] bg-[#D4A72C14] p-3 text-[13px] text-[#B45309]">
              All {selected.qty} of these are already sold on this phone and waiting to send. Nothing is left to sell.
            </div>
          )}
          {selected.qty === 0 && deduct && (
            <div className="mb-4 rounded-md border border-[#D4A72C] bg-[#D4A72C14] p-3">
              <div className="text-[13px] font-semibold text-[#B45309] mb-1">
                The system says there are none of these left.
              </div>
              <div className="text-[12px] text-[#5A6472] mb-2">
                If it is on the shelf the count is wrong — type how many are actually
                there and it is corrected before the sale. If it came from another
                branch, choose <b>Another branch</b> above instead.
              </div>
              {onAddStock ? (
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1"
                    value={fixQty}
                    onChange={(e) => setFixQty(e.target.value)}
                    placeholder="How many are on the shelf?"
                    className={inputCls + " flex-1"}
                  />
                  <button
                    onClick={async () => {
                      const n = Number(fixQty);
                      if (!(n > 0)) return;
                      setFixing(true);
                      try {
                        /* No optimistic bump: the count shown comes from `items`,
                           so it moves only when the write really landed. A save
                           that failed leaves the banner up, which is the truth. */
                        await onAddStock(selected.code, n);
                        setFixQty("");
                      } finally {
                        setFixing(false);
                      }
                    }}
                    disabled={fixing || !(Number(fixQty) > 0)}
                    className="px-4 rounded-md bg-[#B45309] text-[#F3F5F8] font-bold uppercase text-xs tracking-wide disabled:opacity-50"
                  >
                    {fixing ? "Saving…" : "Correct it"}
                  </button>
                </div>
              ) : (
                <div className="text-[12px] text-[#B45309]">
                  Ask someone who can add stock to correct the count, or record it as
                  supplied by another branch.
                </div>
              )}
            </div>
          )}
          <div className="flex gap-3">
            <div className="flex-1">
              <Field label={deduct && avail > 0 ? `Quantity sold (max ${avail})` : "Quantity sold"}>
                <input type="number" min="1" max={deduct && avail > 0 ? avail : undefined} value={qty} onChange={(e) => setQty(e.target.value)} className={inputCls} />
              </Field>
            </div>
            <div className="flex-1">
              <Field
                label="Price each (KES)"
                hint={
                  listPrice
                    ? `Shelf price is ${listPrice.toLocaleString()}. Change it if it sold for something else.`
                    : "This part has no price on the shelf — type what it sold for."
                }
              >
                <input
                  type="number"
                  min="0"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  placeholder={listPrice ? String(listPrice) : "0"}
                  className={inputCls}
                />
              </Field>
            </div>
          </div>
          {/* A changed price is worth saying out loud: it is what goes on the
              receipt and into the cash book, and a mistyped figure here is a
              figure nobody can reconcile later. */}
          {priceChanged && (
            <div className="text-xs mb-4 -mt-2 flex items-start gap-1.5 text-[#B45309]">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              <span>
                Selling at{" "}
                <span className="font-semibold">KES {effectivePrice.toLocaleString()}</span> each
                {listPrice ? (
                  <>
                    {" "}instead of the shelf price of {listPrice.toLocaleString()} —{" "}
                    {effectivePrice < listPrice
                      ? `${(listPrice - effectivePrice).toLocaleString()} less`
                      : `${(effectivePrice - listPrice).toLocaleString()} more`}
                    . The shelf price itself is unchanged.
                  </>
                ) : "."}
              </span>
            </div>
          )}
          <div className="flex gap-3">
            <div className="flex-1">
              <Field label="Customer name">
                <input value={buyer} onChange={(e) => setBuyer(e.target.value)} placeholder="e.g. James" className={inputCls} />
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Phone (optional)">
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07…" className={inputCls} />
              </Field>
            </div>
          </div>
          <Field label="Payment status">
            <div className="flex gap-3">
              {PAYMENT.map((p) => {
                const active = payment === p;
                const paid = p === "Paid";
                return (
                  <button
                    key={p}
                    onClick={() => setPayment(p)}
                    className={`flex-1 rounded-md py-2.5 font-semibold text-sm border ${
                      active
                        ? paid
                          ? "bg-[#15926A22] border-[#15926A] text-[#15926A]"
                          : "bg-[#DC3B2E22] border-[#DC3B2E] text-[#DC3B2E]"
                        : "border-[#DEE3E9] text-[#5A6472]"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </Field>
          {/* Only asked when the money actually came in. A pending sale has
              nothing to put in a pot yet — it reaches the cash book on the day
              it is paid, not today. */}
          {payment === "Paid" && (
            <Field label="How did they pay?">
              <div className="flex gap-3">
                {["Cash", "M-PESA", "Bank"].map((m) => {
                  const active = method === m;
                  return (
                    <button
                      key={m}
                      onClick={() => setMethod(m)}
                      className={`flex-1 rounded-md py-2.5 font-semibold text-sm border ${
                        active
                          ? "bg-[#2563EB18] border-[#2563EB] text-[#2563EB]"
                          : "border-[#DEE3E9] text-[#5A6472]"
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </Field>
          )}
          {/* ---------------- ASK THEIR PHONE FOR THE MONEY ----------------
              Only when the money is coming in, only when it is coming in by
              M-Pesa, and only at a counter whose own till is behind it. */}
          {payment === "Paid" && method === "M-PESA" && canPrompt && total > 0 && (
            <div className="mb-4 rounded-xl border border-[#DEE3E9] bg-[#F7F9FB] p-3">
              <div className="flex items-center gap-2 mb-2">
                <Smartphone size={15} className="text-[#15926A]" />
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#5A6472]">
                  Ask their phone for the money
                </span>
              </div>
              {!prompt ? (
                <>
                  <div className="flex gap-2">
                    <input
                      value={payPhone}
                      onChange={(e) => setPayPhone(e.target.value)}
                      placeholder="07xx xxx xxx"
                      inputMode="tel"
                      className={inputCls}
                    />
                    {/* Nine times in ten it is the number already typed against the
                        sale, and re-typing it with a customer waiting is how the
                        wrong person gets asked to pay. */}
                    {phone.trim() && phone.trim() !== payPhone && (
                      <button
                        onClick={() => setPayPhone(phone.trim())}
                        className="whitespace-nowrap px-3 rounded-md border border-[#DEE3E9] text-[12px] font-semibold text-[#2563EB]"
                      >
                        Use {phone.trim()}
                      </button>
                    )}
                  </div>
                  <button
                    onClick={sendPrompt}
                    disabled={promptBusy || !payPhone.trim()}
                    className="mt-2 w-full bg-[#15926A] text-white font-bold uppercase tracking-wide rounded-md py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {promptBusy ? <Loader2 size={16} className="animate-spin" /> : <Smartphone size={16} />}
                    {promptBusy
                      ? "Sending…"
                      : `Send a prompt for KES ${Math.round(total).toLocaleString()}`}
                  </button>
                  <p className="text-[11px] text-[#5A6472] mt-1.5 leading-relaxed">
                    Their phone asks for their M-Pesa PIN. Nothing is deducted from stock
                    until you confirm the sale below.
                  </p>
                </>
              ) : (
                (() => {
                  const st = promptStatus(prompt, now);
                  const bar = {
                    good: "border-[#15926A] bg-[#15926A12] text-[#0F6E50]",
                    warn: "border-[#B45309] bg-[#B4530912] text-[#8A4208]",
                    bad:  "border-[#DC3B2E] bg-[#DC3B2E12] text-[#8C1D13]",
                    wait: "border-[#2563EB] bg-[#2563EB12] text-[#1D4ED8]",
                  }[st.tone];
                  return (
                    <>
                      <div className={`rounded-md border px-3 py-2 ${bar}`}>
                        <div className="text-sm font-bold flex items-center gap-2">
                          {st.tone === "wait" && <Loader2 size={14} className="animate-spin" />}
                          {st.tone === "good" && <CheckCircle2 size={14} />}
                          {st.title}
                        </div>
                        <div className="text-[11px] mt-0.5 leading-relaxed">{st.detail}</div>
                        <div className="text-[10px] mt-1 opacity-80">
                          {prettyPhone(prompt.phone)}
                        </div>
                      </div>
                      {prompt.saved === false && (
                        <p className="text-[11px] text-[#8C1D13] mt-1.5 leading-relaxed">
                          The prompt was sent but this shop could not record it, so it will
                          not update on its own. Check the customer&apos;s M-Pesa message
                          before handing anything over.
                        </p>
                      )}
                      <div className="flex gap-2 mt-2">
                        <button
                          onClick={checkPrompt}
                          disabled={promptBusy}
                          className="flex-1 border border-[#DEE3E9] rounded-md py-2 text-sm font-semibold text-[#5A6472] disabled:opacity-50"
                        >
                          {promptBusy ? "Checking…" : "Check again"}
                        </button>
                        {/* Only once the last one is finished with. A second prompt on
                            top of a live one is refused by Safaricom anyway, and the
                            error it gives back reads like the shop's fault. */}
                        {st.done && !isPaid(prompt) && (
                          <button
                            onClick={() => { setPrompt(null); setPromptErr(""); }}
                            className="flex-1 bg-[#15926A] text-white rounded-md py-2 text-sm font-bold"
                          >
                            Send again
                          </button>
                        )}
                      </div>
                    </>
                  );
                })()
              )}
              {promptErr && (
                <p className="text-[11px] text-[#8C1D13] mt-2 leading-relaxed">{promptErr}</p>
              )}
            </div>
          )}
          <Field label="Date sold" hint="Leave as today, or pick the day it really happened">
            <input type="date" value={soldOn || todayYmd()} max={todayYmd()}
              onChange={(e) => setSoldOn(e.target.value)} className={inputCls} />
          </Field>
          <SaleCollectionFields value={col} onChange={setCol} />
          <div className="text-sm text-[#5A6472] mb-3">
            Total:{" "}
            <span className="text-[#2563EB] font-bold">KES {total.toLocaleString()}</span>{" "}
            ({n} × {effectivePrice.toLocaleString()})
            {!deduct && (
              <div className="mt-1 text-[12px] text-[#B45309]">
                Stock here will NOT change — recorded as supplied by {sourceBranch || "another branch"}.
              </div>
            )}
            {blocked && (
              <div className="mt-1 text-[12px] text-[#B45309]">
                Correct the count above, or mark it as supplied by another branch, before confirming.
              </div>
            )}
            {/* A prompt was sent and has not been paid. NOT a block — the customer
                may well be handing over notes instead, and refusing the sale would
                send that one to the exercise book. But it cannot be silent: this is
                the exact moment a part walks out against a payment that never
                arrived. */}
            {promptOutstanding && (
              <div className="mt-1 text-[12px] text-[#B45309]">
                M-Pesa has not confirmed that payment. Take the money another way, or
                press Check again, before letting the part go.
              </div>
            )}
          </div>
          <div className="flex gap-3">
            <button
              onClick={reset}
              className="flex-1 border border-[#DEE3E9] rounded-md py-3 font-semibold uppercase text-sm tracking-wide text-[#5A6472]"
            >
              Cancel
            </button>
            {/* Selling from a count of none would deduct nothing and leave the
                sale sitting against stock we never had. Either the count gets
                corrected above, or it is recorded as another branch's goods. */}
            <button
              onClick={() => {
                onSell({ code: selected.code, name: selected.name || undefined, qty: n, buyer, phone,
                         paid: payment === "Paid", total, method, deduct, sourceBranch,
                         fromMain: selected.fromMain ? { code: selected.code } : null,
                         collection: collectionPayload(col),
                         when: soldOn && soldOn !== todayYmd() ? new Date(`${soldOn}T12:00`) : null });
                reset();
              }}
              disabled={blocked}
              className="flex-1 bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ShoppingCart size={18} /> {promptOutstanding ? "Confirm unpaid" : "Confirm sale"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* WHAT WAS ASKED FOR, AND WHAT CAME BACK.

   A prompt that is answered thirty seconds after the cashier has moved on to the
   next customer is otherwise invisible: the sale screen has been reset and the
   money is in the till account with nothing on any screen tying it to a part. This
   is the answer to "did that one land", and it is the only place in the app that
   reads the table.

   IT IS NOT THE CASH BOOK AND MUST NEVER BECOME IT. A sale paid by M-Pesa is
   already in the M-Pesa column through the method on the sale — see the header of
   supabase/mpesa.sql. This list is the request and the answer; adding it to the
   day's takings would count every prompt-paid sale twice. */
function MpesaLog() {
  const [open, setOpen] = useState(false);
  /* null means "not asked yet", which is a different thing from an empty list and
     has to look different: one is a panel nobody has opened, the other is a shop
     that has sent no prompts. */
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true);
    try { setRows(await api.fetchMpesaPayments(20)); } finally { setBusy(false); }
  };
  /* Loaded on opening rather than on mounting. The till sits on this screen all
     day and most of that time nobody is asking. */
  useEffect(() => { if (open && rows === null) load(); }, [open]);

  const dot = { good: "#15926A", warn: "#B45309", bad: "#DC3B2E", wait: "#2563EB" };
  /* One reading of the clock for the whole list, so two rows sent in the same
     second cannot end up saying different things about how long ago that was. */
  const now = Date.now();

  return (
    <div className="mt-5 border-t border-[#DEE3E9] pt-3">
      <button
        onClick={() => setOpen((v) => !v)}
        className="text-[12px] font-semibold text-[#2563EB] flex items-center gap-1.5"
      >
        <Smartphone size={13} />
        M-Pesa prompts sent
        <ChevronRight size={12} className={`transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      {open && (
        <div className="mt-2.5">
          {rows === null ? (
            <p className="text-[11px] text-[#5A6472]">Looking…</p>
          ) : rows.length === 0 ? (
            <p className="text-[11px] text-[#5A6472] leading-relaxed">
              No prompts have been sent from this shop yet. If you expected some,
              supabase/mpesa.sql may not have been run.
            </p>
          ) : (
            <div className="space-y-1.5">
              {rows.map((r) => {
                /* sentAt from the row's own time, so a prompt sent this morning and
                   never answered reads as unanswered rather than as still ringing. */
                const st = promptStatus({ ...r, sentAt: r.ts }, now);
                return (
                  <div key={r.id} className="rounded-md border border-[#DEE3E9] bg-white px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-bold text-[#1B2430] flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: dot[st.tone] }} />
                        KES {r.amount.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-[#5A6472]">{agoText(r.ts, now)}</span>
                    </div>
                    <div className="text-[11px] text-[#5A6472] mt-0.5">
                      {prettyPhone(r.phone)}
                      {r.forCode ? ` · ${r.forCode}` : ""}
                      {r.forCustomer ? ` · ${r.forCustomer}` : ""}
                      {r.by ? ` · ${r.by}` : ""}
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: dot[st.tone] }}>
                      {st.title} {r.receipt ? r.receipt : ""}
                    </div>
                    {/* The two figures should agree. Where they do not, the shop is
                        shown both rather than the request being rewritten to match
                        the answer. */}
                    {r.paidAmount != null && r.paidAmount !== r.amount && (
                      <div className="text-[11px] text-[#8C1D13] mt-0.5">
                        Asked for KES {r.amount.toLocaleString()}, M-Pesa says KES {r.paidAmount.toLocaleString()}.
                      </div>
                    )}
                    {r.env !== "production" && (
                      <div className="text-[10px] text-[#B45309] mt-0.5">
                        Test mode — no real money moved.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <button
            onClick={load}
            disabled={busy}
            className="mt-2 text-[11px] font-semibold text-[#2563EB] disabled:opacity-50"
          >
            {busy ? "Checking…" : "Check again"}
          </button>
        </div>
      )}
    </div>
  );
}

/* ======================= NOTIFICATIONS ======================= */
/* The part codes behind a bulk summary. Collapsed by default - the whole
   point of the summary is that the feed isn't a wall of codes - but one tap
   away, because "which parts exactly?" is a fair question. */
function BatchCodes({ codes }) {
  const [open, setOpen] = useState(false);
  if (!codes || codes.length === 0) return null;
  return (
    <div className="mt-1.5">
      <button
        onClick={() => setOpen((v) => !v)}
        className="text-[11px] font-semibold text-[#2563EB] flex items-center gap-1"
      >
        {open ? "Hide the part codes" : `Show the ${codes.length} part codes`}
        <ChevronRight size={12} className={`transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      {open && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {codes.map((c) => (
            <span key={c} className="font-mono text-[10px] bg-[#EEF2F6] border border-[#DEE3E9] rounded px-1.5 py-0.5 text-[#5A6472]">
              {c}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* What a customer actually asked for. The feed row only carries a summary, so
   this is fetched on the first tap — one order at a time, rather than loading
   every order alongside every notification. Collapsed by default for the same
   reason BatchCodes is: the feed has to stay readable. */
/* Named `orderRef`, not `ref` — React keeps that word for itself and a
   component would never receive it. */
function EnquiryLines({ orderRef }) {
  const [open, setOpen] = useState(false);
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next || order || busy) return;
    setBusy(true);
    setErr("");
    try {
      const o = await api.fetchCustomerOrder(orderRef);
      /* An order can be missing if customer_enquiries.sql was never run on this
         database. Say so, rather than showing an empty list that reads as
         "they ordered nothing". */
      if (!o) setErr("The parts list for this order couldn't be found.");
      setOrder(o);
    } catch (e) {
      setErr(e.message || "Couldn't load what they asked for.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-2">
      <button onClick={toggle} className="text-[11px] font-semibold text-[#2563EB] flex items-center gap-1">
        {open ? "Hide what they asked for" : "Show what they asked for"}
        <ChevronRight size={12} className={`transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      {open && (
        <div className="mt-1.5 text-[11px]">
          {busy && <span className="text-[#5A6472]">Loading…</span>}
          {err && <span className="text-[#DC3B2E]">{err}</span>}
          {order && (
            <>
              <div className="space-y-1">
                {order.lines.map((l, i) => (
                  <div key={`${l.code}-${i}`} className="flex items-baseline justify-between gap-2 bg-[#FFFFFF] border border-[#DEE3E9] rounded px-2 py-1">
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] text-[#2563EB]">{l.code}</span>
                      <div className="text-[#1B2430]">{l.name}</div>
                    </div>
                    <div className="text-right shrink-0 text-[#5A6472]">
                      <div className="font-semibold text-[#1B2430]">× {l.qty}</div>
                      {/* They asked for four and the shelf had one: that is the
                          first thing to mention on the call. */}
                      {Number(l.requested) > Number(l.qty) && (
                        <div className="text-[#B45309]">asked for {l.requested}</div>
                      )}
                      <div>{Number(l.price) > 0 ? `KES ${Number(l.price).toLocaleString()}` : "no price set"}</div>
                    </div>
                  </div>
                ))}
              </div>
              {order.note && (
                <div className="mt-1.5 bg-[#EEF2F6] border border-[#DEE3E9] rounded px-2 py-1.5 text-[#5A6472]">
                  <span className="font-bold uppercase tracking-wide text-[10px] text-[#1B2430]">They wrote</span>
                  <div className="italic">"{order.note}"</div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* A customer's number as they typed it, in the form wa.me and tel: want.
   Local numbers arrive as 0724…; both links need 254724…. */
function intlPhone(phone) {
  let p = String(phone || "").replace(/[^\d]/g, "");
  if (p.startsWith("0")) p = "254" + p.slice(1);
  return p;
}

function NotifRow({ n, compact, onUndo }) {
  const typeMeta = {
    sale: { label: "Sold", cls: "bg-[#DC3B2E22] text-[#DC3B2E]" },
    /* An order from the public list. Deliberately a different colour from a
       sale: nothing has been sold and nothing has left the shelf — somebody
       still has to ring back. */
    enquiry: { label: "Customer order", cls: "bg-[#FFA53C22] text-[#B45309]" },
    stock: { label: "Stock added", cls: "bg-[#15926A22] text-[#15926A]" },
    new_item: { label: "New item", cls: "bg-[#2E86DE22] text-[#2E86DE]" },
    adjust: { label: "Adjusted", cls: "bg-[#2E86DE22] text-[#2E86DE]" },
    delete: { label: "Deleted", cls: "bg-[#6B748022] text-[#5A6472]" },
    login: { label: "Login", cls: "bg-[#7C5CD622] text-[#7C5CD6]" },
    return: { label: "Returned", cls: "bg-[#7C5CD622] text-[#7C5CD6]" },
  }[n.type] || { label: n.type, cls: "bg-[#6B748022] text-[#5A6472]" };

  // Login events have no part code/qty — render a simpler card.
  if (n.type === "login") {
    return (
      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">{n.name} signed in</span>
          <span className="text-[#5A6472] text-xs">{compact ? timeAgo(n.ts) : fmtDateTime(n.ts)}</span>
        </div>
        <span className={`inline-block mt-1.5 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded ${typeMeta.cls}`}>
          {typeMeta.label}
        </span>
      </div>
    );
  }

  // One entry standing for a whole bulk action. Shown as a single line so
  // the feed stays readable, with the part codes a tap away.
  const batch = Number(n.batchCount) > 1;

  return (
    <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs sm:text-sm text-[#2563EB]">
          {batch ? (
            <span className="inline-flex items-center gap-1 font-sans font-bold">
              <Layers size={13} /> {n.batchCount} parts together
            </span>
          ) : (
            n.code
          )}
        </span>
        <span className="text-[#5A6472] text-xs">{compact ? timeAgo(n.ts) : fmtDateTime(n.ts)}</span>
      </div>
      <p className="text-sm mt-1">
        {n.name}
        {n.qty ? <span className="text-[#5A6472]"> {batch ? `· ${n.qty} units in total` : `× ${n.qty}`}</span> : null}
      </p>
      {batch && <BatchCodes codes={n.batchCodes} /> }
      {n.type === "sale" && (
        <div className="flex items-center gap-2 mt-1.5 text-xs flex-wrap">
          <span className="text-[#5A6472]">Customer: {n.buyer}</span>
          {n.phone ? <span className="text-[#5A6472]">· {n.phone}</span> : null}
          {n.total ? <span className="text-[#2563EB]">· KES {Number(n.total).toLocaleString()}</span> : null}
          <span className={`px-2 py-0.5 rounded font-semibold ${n.paid ? "bg-[#15926A22] text-[#15926A]" : "bg-[#DC3B2E22] text-[#DC3B2E]"}`}>
            {n.paid ? "Paid" : "Pending"}
          </span>
        </div>
      )}
      {/* An order sent from the public list. The point of this block is the two
          buttons: the customer is very likely still holding their phone, and
          the whole arrangement is that somebody rings them straight back.
          Nothing has been sold and no stock has moved — the sale is still
          recorded on the Sell screen by whoever handles it. */}
      {n.type === "enquiry" && (
        <div className="mt-2 bg-[#FFA53C11] border border-[#FFA53C55] rounded px-2 py-2">
          <div className="text-xs flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-[#1B2430]">{n.buyer || "No name given"}</span>
            {n.phone ? <span className="text-[#5A6472]">· {n.phone}</span> : null}
            <span className="text-[#2563EB]">
              · {Number(n.total) > 0 ? `KES ${Number(n.total).toLocaleString()}` : "no prices on the list"}
            </span>
          </div>
          <div className="text-[11px] text-[#5A6472] mt-1">
            Sent from the online list. Nothing is paid and no stock has moved —
            call to confirm, then record the sale on Sell.
          </div>
          {n.code && <EnquiryLines orderRef={n.code} />}
          {n.phone && (
            <div className="flex gap-2 mt-2">
              <a
                href={`tel:+${intlPhone(n.phone)}`}
                className="flex-1 flex items-center justify-center gap-1.5 bg-[#2563EB] text-[#F3F5F8] rounded-md py-1.5 text-[11px] font-bold uppercase tracking-wide"
              >
                <Phone size={12} /> Call
              </a>
              <a
                href={`https://wa.me/${intlPhone(n.phone)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-1.5 bg-[#15926A] text-[#F3F5F8] rounded-md py-1.5 text-[11px] font-bold uppercase tracking-wide"
              >
                <MessageCircle size={12} /> WhatsApp
              </a>
            </div>
          )}
        </div>
      )}
      <div className="flex items-center justify-between mt-1.5">
        <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded ${typeMeta.cls}`}>
          {typeMeta.label}
        </span>
        <span className="text-[#5A6472] text-xs">by {n.by}</span>
      </div>
      {n.remaining !== undefined && n.remaining !== null && (
        <div className="text-xs text-[#5A6472] mt-1">Remaining stock: {n.remaining}</div>
      )}

      {/* A part taken off the books - where it went, and who moved it. */}
      {n.type === "delete" && n.disposal && (
        <div className="mt-2 text-[11px] bg-[#EEF2F6] border border-[#DEE3E9] rounded px-2 py-1.5 text-[#5A6472] leading-relaxed">
          <span className="font-bold uppercase tracking-wide text-[#1B2430]">
            {api.disposalLabel(n.disposal)}
          </span>
          {n.takenBy ? <span> — {n.takenBy}</span> : null}
          {n.logistics ? (
            <div>
              Carried by <span className="text-[#1B2430] font-semibold">{n.logistics}</span>
            </div>
          ) : null}
        </div>
      )}

      {/* A sale that was brought back. The sale itself stays on record. */}
      {n.returnedAt && (
        <div className="mt-2 text-[11px] font-semibold text-[#7C5CD6] bg-[#7C5CD611] border border-[#7C5CD644] rounded px-2 py-1">
          Returned {fmtDateTime(n.returnedAt)}
          {n.returnedBy ? ` by ${n.returnedBy}` : ""} — back in stock
        </div>
      )}

      {/* Undo: the part came back, so put it back. Admin-only, and only
          for a sale that hasn't already been undone. */}
      {onUndo && n.type === "sale" && !n.returnedAt && (
        <button
          onClick={() => onUndo(n)}
          className="mt-2 w-full flex items-center justify-center gap-1.5 border border-[#DEE3E9] rounded-md py-2 text-[11px] font-bold uppercase tracking-wide text-[#5A6472] hover:border-[#7C5CD6] hover:text-[#7C5CD6]"
        >
          <RotateCcw size={13} /> Undo — item was returned
        </button>
      )}
    </div>
  );
}

/* ======================= WHO DID WHAT =======================
   One person at a time: every sale, new item, edit, deletion and
   restock they've made. Admin-only — this is the accountability
   trail the head office reads. */

/* Ask before undoing, and let the admin say why. */
function UndoSaleSheet({ sale, onClose, onConfirm }) {
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      await onConfirm({ reason: reason.trim(), restock });
      onClose();
    } catch (e) {
      setErr(e.message || "Couldn't undo that sale.");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" onClick={onClose}>
      <div
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl p-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 mb-1 text-[#1B2430] font-bold">
          <RotateCcw size={17} className="text-[#7C5CD6]" /> Undo this sale
        </div>
        <p className="text-[#5A6472] text-xs leading-relaxed mb-4">
          The part goes back into stock today. The original sale of{" "}
          <span className="font-semibold text-[#1B2430]">{fmtDateTime(sale.ts)}</span>{" "}
          stays on record, marked as returned — nothing is erased.
        </p>

        <div className="bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3 mb-4 text-sm">
          <div className="font-mono text-xs text-[#2563EB]">{sale.code}</div>
          <div className="font-semibold">{sale.name} <span className="text-[#5A6472]">× {sale.qty}</span></div>
          {sale.buyer && <div className="text-xs text-[#5A6472] mt-0.5">Customer: {sale.buyer}</div>}
          <div className="text-xs text-[#5A6472]">Sold by {sale.by || sale.by_name}</div>
        </div>

        <Field label="Why is it coming back? (optional)">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Wrong part, customer returned it"
            className={inputCls}
            autoFocus
          />
        </Field>

        <button
          onClick={() => setRestock((v) => !v)}
          className="flex items-start gap-2 text-left w-full mb-4"
        >
          {restock ? <CheckSquare size={17} className="text-[#2563EB] mt-0.5 shrink-0" /> : <Square size={17} className="text-[#5A6472] mt-0.5 shrink-0" />}
          <span className="text-xs text-[#5A6472] leading-relaxed">
            <span className="font-semibold text-[#1B2430]">Put it back into our stock.</span>{" "}
            Untick only if the part was supplied by another branch, so it was
            never counted here in the first place.
          </span>
        </button>

        {err && (
          <div className="text-[#DC3B2E] text-sm mb-3 flex items-start gap-1.5">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {err}
          </div>
        )}

        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 border border-[#DEE3E9] rounded-md py-2.5 text-sm font-semibold text-[#5A6472]">
            Cancel
          </button>
          <button
            onClick={go}
            disabled={busy}
            className="flex-1 bg-[#7C5CD6] text-white rounded-md py-2.5 text-sm font-bold uppercase tracking-wide flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <RotateCcw size={15} />}
            Undo
          </button>
        </div>
      </div>
    </div>
  );
}

/* Everything one person has done. */
function PersonActivity({ person, onBack, onChanged }) {
  const [rows, setRows] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState("all");
  const [undoing, setUndoing] = useState(null);

  const load = async () => {
    setLoading(true);
    setErr("");
    try {
      const [acts, sls] = await Promise.all([
        api.fetchActivityBy(person),
        api.fetchSalesBy(person),
      ]);
      setRows(acts);
      setSales(sls);
    } catch (e) {
      setErr(e.message || "Couldn't load that person's activity.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [person]);

  /* Match a notification to its sale row so Undo knows which sale to
     reverse. Same part, within two minutes — they're written together. */
  const saleFor = (n) =>
    sales.find(
      (s) => s.code === n.code && !s.returned_at && Math.abs(new Date(s.ts).getTime() - n.ts) < 120000
    ) || null;

  const doUndo = async ({ reason, restock }) => {
    const sale = undoing;
    await api.undoSale(sale.id, person, reason, restock);
    await load();
    onChanged?.();
  };

  /* Counts PARTS, not feed entries: one bulk summary stands for its whole
     batch, so twenty parts added together must still report as twenty. */
  const counts = useMemo(() => {
    const c = { sale: 0, new_item: 0, adjust: 0, delete: 0, stock: 0, return: 0 };
    for (const r of rows) if (c[r.type] !== undefined) c[r.type] += api.notifWeight(r);
    return c;
  }, [rows]);

  const revenue = useMemo(
    () => sales.filter((s) => !s.returned_at).reduce((t, s) => t + Number(s.total || 0), 0),
    [sales]
  );

  const filtered = filter === "all" ? rows : rows.filter((r) => r.type === filter);

  const chips = [
    ["all", `All (${rows.reduce((s, r) => s + api.notifWeight(r), 0)})`],
    ["sale", `Sales (${counts.sale})`],
    ["new_item", `Items added (${counts.new_item})`],
    ["adjust", `Changes (${counts.adjust})`],
    ["delete", `Deleted (${counts.delete})`],
    ["stock", `Restocks (${counts.stock})`],
    ["return", `Returns (${counts.return})`],
  ];

  return (
    <div className="bp-fade-up">
      <button onClick={onBack} className="flex items-center gap-1.5 text-[#2563EB] text-sm font-semibold mb-3">
        <ArrowLeft size={15} /> Back to everyone
      </button>

      <SectionTitle eyebrow="Everything this person has done" title={person} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard icon={ShoppingCart} label="Sales" value={counts.sale} tone="green" />
        <StatCard icon={DollarSign} label="Revenue" value={`KES ${revenue.toLocaleString()}`} tone="gold" />
        <StatCard icon={Plus} label="Items Added" value={counts.new_item} tone="blue" />
        <StatCard icon={Trash2} label="Items Deleted" value={counts.delete} tone="red" />
      </div>

      <div className="flex gap-2 mb-4 overflow-x-auto">
        {chips.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap border ${
              filter === k ? "bg-[#2563EB] text-[#F3F5F8] border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && <div className="text-[#5A6472] text-sm py-8 text-center">Loading…</div>}
      {err && (
        <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 text-sm mb-3">{err}</div>
      )}
      {!loading && !err && filtered.length === 0 && (
        <div className="text-[#5A6472] text-sm py-8 text-center italic">Nothing recorded here.</div>
      )}

      <div className="space-y-2">
        {filtered.map((n) => {
          const sale = n.type === "sale" && !n.returnedAt ? saleFor(n) : null;
          return (
            <NotifRow
              key={n.id}
              n={n}
              onUndo={sale ? () => setUndoing({ ...sale, by: person }) : undefined}
            />
          );
        })}
      </div>

      {undoing && (
        <UndoSaleSheet
          sale={{ ...undoing, ts: new Date(undoing.ts).getTime() }}
          onClose={() => setUndoing(null)}
          onConfirm={doUndo}
        />
      )}
    </div>
  );
}

/* The list of people. Tap one to see everything they've done. */
export function StaffActivityTab({ onChanged }) {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [picked, setPicked] = useState(null);

  const load = async () => {
    setLoading(true);
    setErr("");
    try {
      setPeople(await api.fetchStaffActivity());
    } catch (e) {
      setErr(
        /function|does not exist|schema/i.test(e.message || "")
          ? "Run supabase/undo_and_activity.sql in the Supabase SQL editor to switch this on."
          : e.message || "Couldn't load the activity summary."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (picked) {
    return (
      <PersonActivity
        person={picked}
        onBack={() => { setPicked(null); load(); }}
        onChanged={onChanged}
      />
    );
  }

  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow="Admin only" title="Who Did What" />

      {loading && <div className="text-[#5A6472] text-sm py-8 text-center">Loading…</div>}
      {err && (
        <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 text-sm mb-3">{err}</div>
      )}
      {!loading && !err && people.length === 0 && (
        <div className="text-[#5A6472] text-sm py-8 text-center italic">
          Nobody has recorded any activity yet.
        </div>
      )}

      <div className="space-y-2">
        {people.map((p) => {
          let hue = 0;
          for (const ch of p.person || "") hue = (hue * 31 + ch.charCodeAt(0)) % 360;
          return (
            <button
              key={p.person}
              onClick={() => setPicked(p.person)}
              className="w-full text-left bg-white border border-[#DEE3E9] rounded-lg p-3.5 hover:border-[#2563EB] transition-colors"
            >
              <div className="flex items-center gap-3">
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0"
                  style={{ backgroundColor: `hsl(${hue} 55% 45%)` }}
                >
                  {(p.person || "?").charAt(0).toUpperCase()}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-[#1B2430] truncate">{p.person}</div>
                  <div className="text-[11px] text-[#5A6472]">
                    Last active {p.last_seen ? timeAgo(new Date(p.last_seen).getTime()) : "—"}
                  </div>
                </div>
                <ChevronRight size={17} className="text-[#5A6472] shrink-0" />
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mt-3">
                <MiniStat label="Sales" value={p.sales} />
                <MiniStat label="Revenue" value={`KES ${Number(p.revenue || 0).toLocaleString()}`} />
                <MiniStat label="Added" value={p.items_added} />
                <MiniStat label="Changed" value={p.items_edited} />
                <MiniStat label="Deleted" value={p.items_deleted} tone={Number(p.items_deleted) > 0 ? "red" : undefined} />
              </div>
              {Number(p.returns) > 0 && (
                <div className="text-[11px] text-[#7C5CD6] font-semibold mt-2">
                  {p.returns} {Number(p.returns) === 1 ? "return" : "returns"} undone
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MiniStat({ label, value, tone }) {
  return (
    <div className="bg-[#EEF2F6] rounded-md px-2 py-1.5">
      <div className="text-[9px] font-bold uppercase tracking-wide text-[#5A6472]">{label}</div>
      <div className={`text-sm font-bold truncate ${tone === "red" ? "text-[#DC3B2E]" : "text-[#1B2430]"}`}>
        {value ?? 0}
      </div>
    </div>
  );
}

export function NotifyTab({ notifications, admin = false, onChanged }) {
  // "everyone" = the running feed; "people" = one person at a time.
  const [view, setView] = useState("everyone");
  const [filter, setFilter] = useState("all");
  /* The feed is the shop's day in one long list, and by afternoon it is too
     long to read. A search box and a row of names turn it into "what happened
     to that Harrier bumper" and "what did James and Mary do today" without
     anybody scrolling past two hundred rows to find out. Empty = everybody. */
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState([]);
  const tabs = [
    ["all", "All"],
    ["sale", "Sales"],
    /* Second, not last: an order from the public list is somebody waiting for a
       phone call, and it goes stale faster than anything else in this feed. */
    ["enquiry", "Customer orders"],
    ["stock", "Restocks"],
    ["new_item", "New items"],
    ["return", "Returns"],
  ];

  /* Names taken from the whole feed, not the filtered one, so ticking a name
     never removes the others from the row — a filter you can't undo without
     remembering what was there is a trap. */
  const peoplePills = useMemo(() => {
    const map = {};
    for (const n of notifications) {
      const who = n.by || "Unknown";
      map[who] = (map[who] || 0) + 1;
    }
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([person, count]) => ({ key: person, label: person, count }));
  }, [notifications]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notifications.filter((n) => {
      if (filter !== "all" && n.type !== filter) return false;
      if (people.length && !people.includes(n.by || "Unknown")) return false;
      if (!q) return true;
      // Everything written on the row, so one box finds a code, a part name, a
      // customer or a phone number without knowing which field it lives in.
      return [n.code, n.name, n.by, n.buyer, n.phone, n.takenBy, n.logistics]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [notifications, filter, people, query]);

  const filtering = Boolean(query.trim() || people.length || filter !== "all");

  if (view === "people") {
    return (
      <div className="bp-fade-up">
        <button
          onClick={() => setView("everyone")}
          className="flex items-center gap-1.5 text-[#2563EB] text-sm font-semibold mb-3"
        >
          <ArrowLeft size={15} /> Back to all activity
        </button>
        <StaffActivityTab onChanged={onChanged} />
      </div>
    );
  }

  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow={`Sent to ${SHOP_INFO.main.name}`} title="Notifications" />

      {/* Drill into one person's record. Admin-only. */}
      {admin && (
        <button
          onClick={() => setView("people")}
          className="w-full flex items-center gap-3 bg-white border border-[#DEE3E9] rounded-lg p-3.5 mb-4 hover:border-[#2563EB] transition-colors text-left"
        >
          <span className="w-9 h-9 rounded-md bg-[#7C5CD622] text-[#7C5CD6] flex items-center justify-center shrink-0">
            <UserCheck size={17} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-semibold text-sm text-[#1B2430]">Who did what</span>
            <span className="block text-[11px] text-[#5A6472]">
              Pick a person to see their sales, items and changes
            </span>
          </span>
          <ChevronRight size={17} className="text-[#5A6472] shrink-0" />
        </button>
      )}

      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Search the feed — part, code, customer, phone…"
        />
        <div className="mt-3 space-y-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-[#5A6472] mb-1.5">What happened</div>
            <Pills options={tabs.map(([k, label]) => ({ key: k, label }))} value={filter} onChange={setFilter} size="xs" />
          </div>
          {peoplePills.length > 1 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#5A6472] mb-1.5">
                Who — tick as many as you like
              </div>
              <Pills options={peoplePills} value={people} onChange={setPeople} multi size="xs" />
            </div>
          )}
        </div>
        {filtering && (
          <div className="mt-3 flex items-center justify-between gap-2 flex-wrap border-t border-[#DEE3E9] pt-3">
            <span className="text-[11px] text-[#5A6472]">
              Showing <span className="font-bold text-[#1B2430]">{filtered.length}</span> of{" "}
              {notifications.length}
            </span>
            <button
              onClick={() => { setQuery(""); setPeople([]); setFilter("all"); }}
              className="text-[11px] font-bold uppercase tracking-wide text-[#DC3B2E]"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>
      {filtered.length === 0 && (
        <div className="text-[#5A6472] text-sm py-8 text-center">
          {filtering ? "Nothing matches these filters." : "No activity recorded yet."}
        </div>
      )}
      <div className="space-y-2">
        {filtered.map((n) => (
          <NotifRow key={n.id} n={n} />
        ))}
      </div>
    </div>
  );
}

/* ======================= CUSTOMER ORDERS =======================
   What came off the public parts list. Not a sale — a customer has chosen parts
   themselves and left a name and a number, and somebody has to ring them.

   Two things this screen is for, and it is really only for these two:
     1. Ring them back. The number is one tap, on the row.
     2. Turn what they chose into the document they need — a quotation if they
        asked the price, a receipt if they are coming with the money — without
        typing their list a second time. That is the same reason a quotation can
        become a receipt: retyping a list of parts is where the money slips.

   Nothing here moves stock. The sale is still recorded on Sell by whoever
   actually hands the parts over. */

const ORDER_STATES = [
  { key: "new", label: "To call", cls: "bg-[#FFA53C22] text-[#B45309]" },
  { key: "called", label: "Called", cls: "bg-[#2563EB22] text-[#2563EB]" },
  { key: "done", label: "Done", cls: "bg-[#15926A22] text-[#15926A]" },
  { key: "cancelled", label: "Cancelled", cls: "bg-[#6B748022] text-[#5A6472]" },
];
const orderState = (s) => ORDER_STATES.find((x) => x.key === s) || ORDER_STATES[0];

function OrderCard({ order, busy, onStatus, onQuote, onReceipt }) {
  const [openLines, setOpenLines] = useState(false);
  const st = orderState(order.status);
  const intl = intlPhone(order.phone);
  /* Where the shelf cannot cover what was asked for. The first thing to say on
     the call, so it is on the card and not hidden behind the parts list. */
  const short = (order.lines || []).filter((l) => Number(l.requested) > Number(l.qty));

  return (
    <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs text-[#2563EB]">{order.ref}</span>
        <span className="text-[#5A6472] text-xs">{timeAgo(order.ts)}</span>
      </div>
      <div className="mt-1 flex items-baseline gap-2 flex-wrap">
        <span className="font-semibold text-sm">{order.customer || "No name given"}</span>
        <span className="text-xs text-[#5A6472]">{order.phone}</span>
      </div>
      <div className="text-xs text-[#5A6472] mt-0.5">
        {order.lines.length} {order.lines.length === 1 ? "part" : "parts"} · {order.pieces} {order.pieces === 1 ? "piece" : "pieces"}
        {" · "}
        {order.total > 0
          ? <span className="text-[#2563EB] font-semibold">KES {order.total.toLocaleString()}</span>
          : <span>no prices on the list — quote at the counter</span>}
      </div>

      {short.length > 0 && (
        <div className="mt-1.5 text-[11px] text-[#B45309]">
          Asked for more than the shelf has: {short.map((l) => `${l.name || l.code} (${l.requested} wanted, ${l.qty} here)`).join("; ")}
        </div>
      )}

      {order.note && (
        <div className="mt-1.5 text-[11px] bg-[#EEF2F6] border border-[#DEE3E9] rounded px-2 py-1.5 text-[#5A6472]">
          <span className="font-bold uppercase tracking-wide text-[10px] text-[#1B2430]">They wrote</span>
          <div className="italic">"{order.note}"</div>
        </div>
      )}

      <button onClick={() => setOpenLines((v) => !v)} className="mt-2 text-[11px] font-semibold text-[#2563EB] flex items-center gap-1">
        {openLines ? "Hide the parts" : "Show the parts"}
        <ChevronRight size={12} className={`transition-transform ${openLines ? "rotate-90" : ""}`} />
      </button>
      {openLines && (
        <div className="mt-1.5 space-y-1">
          {order.lines.map((l, i) => (
            <div key={`${l.code}-${i}`} className="flex items-baseline justify-between gap-2 text-[11px] border border-[#DEE3E9] rounded px-2 py-1">
              <div className="min-w-0">
                <span className="font-mono text-[10px] text-[#2563EB]">{l.code}</span>
                <div>{l.name}</div>
              </div>
              <div className="text-right shrink-0 text-[#5A6472]">
                <div className="font-semibold text-[#1B2430]">× {l.qty}</div>
                {Number(l.requested) > Number(l.qty) && <div className="text-[#B45309]">asked for {l.requested}</div>}
                <div>{Number(l.price) > 0 ? `KES ${Number(l.price).toLocaleString()}` : "no price set"}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ---- ring them ---- */}
      {order.phone && (
        <div className="flex gap-2 mt-2.5">
          <a href={`tel:+${intl}`} className="flex-1 flex items-center justify-center gap-1.5 bg-[#2563EB] text-[#F3F5F8] rounded-md py-2 text-[11px] font-bold uppercase tracking-wide">
            <Phone size={12} /> Call
          </a>
          <a href={`https://wa.me/${intl}`} target="_blank" rel="noopener noreferrer" className="flex-1 flex items-center justify-center gap-1.5 bg-[#15926A] text-[#F3F5F8] rounded-md py-2 text-[11px] font-bold uppercase tracking-wide">
            <MessageCircle size={12} /> WhatsApp
          </a>
        </div>
      )}

      {/* ---- and turn it into the document they need ---- */}
      <div className="flex gap-2 mt-2">
        <button onClick={() => onQuote(order)} className="flex-1 flex items-center justify-center gap-1.5 border border-[#DEE3E9] rounded-md py-2 text-[11px] font-bold uppercase tracking-wide text-[#5A6472] hover:border-[#2563EB] hover:text-[#2563EB]">
          <FileText size={12} /> Quotation
        </button>
        <button onClick={() => onReceipt(order)} className="flex-1 flex items-center justify-center gap-1.5 border border-[#DEE3E9] rounded-md py-2 text-[11px] font-bold uppercase tracking-wide text-[#5A6472] hover:border-[#2563EB] hover:text-[#2563EB]">
          <Receipt size={12} /> Receipt
        </button>
      </div>

      {/* ---- where it has got to ---- */}
      <div className="flex items-center gap-1.5 mt-2.5 flex-wrap">
        <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded ${st.cls}`}>{st.label}</span>
        {order.handledBy && <span className="text-[10px] text-[#5A6472]">by {order.handledBy}</span>}
        <span className="ml-auto flex gap-1">
          {ORDER_STATES.filter((s) => s.key !== order.status).map((s) => (
            <button
              key={s.key}
              disabled={busy}
              onClick={() => onStatus(order, s.key)}
              className="text-[10px] font-semibold px-2 py-1 rounded border border-[#DEE3E9] text-[#5A6472] hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-40"
            >
              {s.label}
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}

export function CustomerOrdersTab({ user, onQuote, onReceipt }) {
  const [orders, setOrders] = useState(null);   // null = not loaded yet
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState("new");  // the ones nobody has rung yet
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState("");

  const load = () => api.fetchCustomerOrders(200).then((rows) => { setOrders(rows); setErr(""); })
    .catch((e) => {
      setOrders([]);
      /* Almost always one thing: the migration hasn't been run. Say which file,
         because the alternative is somebody deciding the feature is broken. */
      setErr(/relation|does not exist|schema/i.test(e.message || "")
        ? "The customer orders table isn't there yet — run supabase/customer_enquiries.sql in Supabase → SQL Editor."
        : e.message || "Couldn't load the orders.");
    });

  useEffect(() => {
    load();
    /* An order sent while somebody is looking at this screen appears without a
       refresh. The whole arrangement is that the shop rings back while the
       customer is still holding their phone. */
    try {
      return api.subscribeCustomerOrders(() => load());
    } catch {
      return undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setStatus = async (order, status) => {
    setBusy(order.id);
    try {
      await api.setCustomerOrderStatus(order.id, status, user);
      setOrders((list) => (list || []).map((o) => (o.id === order.id ? { ...o, status, handledBy: user } : o)));
    } catch (e) {
      setErr(e.message || "Couldn't save that.");
    } finally {
      setBusy("");
    }
  };

  const link = publicLink({ origin: window.location.origin, publicHost: import.meta.env.VITE_PUBLIC_HOST || "" });
  const share = () => {
    const msg = `${SHOP_INFO.branch.name} — see what we have in stock and send us what you need:\n${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("Link copied.");
    } catch {
      setCopied("Couldn't copy — hold the link to select it.");
    }
    setTimeout(() => setCopied(""), 2500);
  };

  const counts = useMemo(() => {
    const map = {};
    for (const o of orders || []) map[o.status] = (map[o.status] || 0) + 1;
    return map;
  }, [orders]);

  const shown = useMemo(
    () => (orders || []).filter((o) => filter === "all" || o.status === filter),
    [orders, filter]
  );

  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow="From the public parts list" title="Customer Orders" />

      {/* ---- the link that makes this screen fill up ---- */}
      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3 mb-4">
        <div className="text-xs text-[#5A6472]">
          Customers open this link with no account, see what is on the shelf and send what they need.
          Nothing is paid there and no stock moves — it arrives here, and in Notifications, for a call back.
        </div>
        <div className="font-mono text-[11px] text-[#2563EB] mt-2 break-all">{link}</div>
        <div className="flex gap-2 mt-2">
          <button onClick={share} className="flex items-center gap-1.5 bg-[#15926A] text-[#F3F5F8] rounded-md px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide">
            <MessageCircle size={12} /> Send on WhatsApp
          </button>
          <button onClick={copy} className="flex items-center gap-1.5 border border-[#DEE3E9] rounded-md px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[#5A6472]">
            <FileText size={12} /> Copy the link
          </button>
        </div>
        {copied && <div className="text-[11px] text-[#15926A] mt-1.5">{copied}</div>}
      </div>

      {err && (
        <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 text-sm mb-3">{err}</div>
      )}

      <div className="mb-3">
        <Pills
          size="xs"
          value={filter}
          onChange={setFilter}
          options={[
            /* Every count is shown, including a nought — an empty "To call" is
               the state somebody is aiming for, and worth being able to see. */
            ...ORDER_STATES.map((s) => ({ key: s.key, label: s.label, count: counts[s.key] || 0 })),
            { key: "all", label: "All" },
          ]}
        />
      </div>

      {orders === null ? (
        <div className="flex items-center gap-2 text-[#5A6472] text-sm py-8 justify-center">
          <Loader2 size={15} className="animate-spin" /> Loading orders…
        </div>
      ) : shown.length === 0 ? (
        <div className="text-center py-8 px-4">
          <ShoppingCart size={28} className="mx-auto text-[#2563EB] mb-2" />
          <div className="font-semibold text-sm">
            {(orders || []).length === 0 ? "No customer orders yet" : `Nothing marked "${orderState(filter).label}"`}
          </div>
          <div className="text-xs text-[#5A6472] mt-1">
            {(orders || []).length === 0
              ? "Send the link above to a customer, or put it on the shop's WhatsApp status."
              : "Try another filter."}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {shown.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              busy={busy === o.id}
              onStatus={setStatus}
              onQuote={onQuote}
              onReceipt={onReceipt}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ======================= REPORTS ======================= */
export function ReportsTab({
  items, notifications, categories, admin = false, onChanged, onNav,
  salesRegister = [], registerReady = false, initialTarget = null,
}) {
  /* The assistant can send somebody here already pointed at the window it just
     answered about — "generate a report for last month" arrives as
     {range:"lastMonth"}, "sales on 18 august" as a custom range, "who owes us"
     as {pay:"pending"}. Read once, into the initial state, so the screen opens
     showing the right figures instead of flashing today's and then changing. */
  const [range, setRange] = useState(initialTarget?.range || "today");
  const [custom, setCustom] = useState({
    from: initialTarget?.from || "",
    to: initialTarget?.to || "",
  });
  // Drill-down: the individual sales behind the totals.
  const [showSales, setShowSales] = useState(false);
  const [showGone, setShowGone] = useState(false);
  const [byPerson, setByPerson] = useState(null);
  /* Filters over the sales in the chosen period. The totals above follow them,
     which is the point: "what did James and Mary sell this week" and "what is
     still unpaid" were questions the screen couldn't answer, so people added the
     figures up on paper from the feed and got them wrong. Empty = everybody. */
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState(initialTarget?.people || []);
  const [payFilter, setPayFilter] = useState(initialTarget?.pay || "all");

  /* One instant for the whole screen, so the totals, the trend and the printed
     page are all measured against the same moment — recomputing per useMemo can
     straddle midnight and make them disagree with each other.

     Keyed on the date rather than held forever: a phone left open on this screen
     overnight would otherwise still call yesterday "Today". */
  const dayStamp = new Date().toDateString();
  const now = useMemo(() => new Date(), [dayStamp]);
  const period = useMemo(() => rpt.periodRange(range, now, custom), [range, now, custom]);
  const prevPeriod = useMemo(() => rpt.previousRange(range, period, now), [range, period, now]);

  /* The money comes from the sales register, not the activity feed.

     The feed is capped at 200 rows so it loads fast. That's right for "what
     happened today" and quietly wrong for "what did we take this year": past a
     couple of weeks of trading, a month and a year read the same figures off
     the same handful of days, with nothing on screen to say so. The register is
     the full record. If it can't be read we fall back to the feed and say so,
     rather than showing a screen of zeros as though nothing had been sold. */
  const source = registerReady ? salesRegister : notifications.filter((n) => n.type === "sale");
  const inWindow = (list, w) => list.filter((s) => s.ts >= w.from && s.ts < w.to && !s.returnedAt);
  const allSales = useMemo(() => inWindow(source, period), [source, period]);
  const prevSales = useMemo(() => inWindow(source, prevPeriod), [source, prevPeriod]);

  /* Who sold anything in this period, for the pills. Built from the unfiltered
     list so picking one person never makes the others disappear from the row -
     a filter you can't undo without knowing what was there is a trap. */
  const peoplePills = useMemo(() => {
    const map = {};
    for (const n of allSales) {
      const who = n.by || "Unknown";
      map[who] = (map[who] || 0) + 1;
    }
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([person, count]) => ({ key: person, label: person, count }));
  }, [allSales]);

  /* The same filter applied to both windows, so a comparison of "James this
     month vs James last month" compares like with like. Comparing a filtered
     figure against an unfiltered one would read as a collapse in sales. */
  const applyFilters = (list) => {
    const q = query.trim().toLowerCase();
    return list.filter((n) => {
      if (people.length && !people.includes(n.by || "Unknown")) return false;
      if (payFilter === "paid" && !n.paid) return false;
      if (payFilter === "pending" && n.paid) return false;
      if (!q) return true;
      /* Everything written on the sale, so one box answers "that Harrier
         bumper", "James", "0722…" and a part code without the person having to
         know which field the word lives in. */
      return [n.code, n.name, n.by, n.buyer, n.phone]
        .filter(Boolean).join(" ").toLowerCase().includes(q);
    });
  };
  const sales = useMemo(() => applyFilters(allSales), [allSales, query, people, payFilter]);
  const before = useMemo(() => applyFilters(prevSales), [prevSales, query, people, payFilter]);

  const filtering = Boolean(query.trim() || people.length || payFilter !== "all");
  const t = useMemo(() => rpt.totals(sales), [sales]);
  const tBefore = useMemo(() => rpt.totals(before), [before]);
  const { units: unitsSold, revenue, paidRevenue, pending } = t;

  /* What the shop earned, by the owner's own rule — three times the VAT inside
     a sale. Revenue on its own gets read as earnings, which is how a good month
     of turnover turns into a bad month of profit without anyone noticing. Same
     arithmetic the financial statements use, so the two screens agree, and
     labelled an estimate everywhere because the shop doesn't record what it
     paid for each part. */
  const profit = useMemo(() => estimatedProfit(revenue), [revenue]);
  const profitBefore = useMemo(() => estimatedProfit(tBefore.revenue), [tBefore.revenue]);

  const topSelling = useMemo(() => rpt.topSelling(sales, items), [sales, items]);
  const weeklySales = useMemo(() => rpt.weeklyBuckets(sales, period), [sales, period]);
  const topVehicles = useMemo(() => rpt.topVehicles(sales, items), [sales, items]);
  const sections = useMemo(() => rpt.bySection(sales, categories), [sales, categories]);
  const grain = rpt.trendGrain(period);
  const trendPoints = useMemo(() => rpt.trend(sales, period, grain), [sales, period, grain]);
  // The day that carried the period, and how many days did nothing at all.
  const best = useMemo(
    () => trendPoints.reduce((b, p) => (b && b.value >= p.value ? b : p), null),
    [trendPoints]
  );
  const quietDays = useMemo(() => trendPoints.filter((p) => p.value === 0).length, [trendPoints]);

  /* Stock counts, deliberately NOT touched by the sales filters above: "how
     many bumpers are on the shelf" doesn't change because you asked what James
     sold. */
  const lowStock = items.filter(isLowStock);
  const outOfStock = lowStock.filter((i) => Number(i.qty) === 0).length;
  const inventoryValue = items.reduce((s, i) => s + Number(i.qty) * Number(i.price), 0);

  // Who sold what, over the chosen range.
  const sellers = useMemo(() => rpt.sellers(sales), [sales]);

  /* Stock taken off the books in this period, grouped by where it went.
     This is the answer to "the part is gone, who has it?" - and it is the
     one report the head office asks for when a count comes up short.

     This one does read the feed: removals are only ever written there. It is
     capped at 200 rows, so on a long period it can be short — the panel says
     so rather than letting a quiet gap read as "nothing went missing". */
  const removed = useMemo(
    () => notifications.filter((n) => n.type === "delete" && n.ts >= period.from && n.ts < period.to),
    [notifications, period]
  );
  const removedGroups = useMemo(() => {
    const map = {};
    for (const n of removed) {
      const key = n.disposal || "unrecorded";
      map[key] = map[key] || { key, rows: [], units: 0, parts: 0 };
      map[key].rows.push(n);
      map[key].units += Number(n.qty || 0);
      // A bulk removal is one row but several parts - count the parts.
      map[key].parts += api.notifWeight(n);
    }
    return Object.values(map).sort((a, b) => b.parts - a.parts);
  }, [removed]);

  /* Real calendar periods. "Monthly" used to mean the last rolling 30 days,
     which on the 20th covered half of one month and half of another — a figure
     the owner could not check against the books, so it never got used. */
  const ranges = [
    { key: "today", label: "Today" },
    { key: "yesterday", label: "Yesterday" },
    { key: "week7", label: "Last 7 days" },
    { key: "month", label: "This month" },
    { key: "lastMonth", label: "Last month" },
    { key: "year", label: "This year" },
    { key: "custom", label: "Pick dates" },
  ];
  const rangeLabel = period.label;
  // ISO yyyy-mm-dd for the date inputs' max, so nobody reports on next week.
  const todayISO = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString().slice(0, 10);

  /* The sales report on paper, exactly as filtered on screen. The filters are
     printed in the header on purpose: a page of figures with no statement of
     what it covers gets filed, found next month, and read as the whole month's
     takings. */
  const printSales = () => {
    const today = new Date().toLocaleDateString("en-KE", { day: "2-digit", month: "long", year: "numeric" });
    const who = people.length ? people.join(", ") : "Everybody";
    const pay = payFilter === "paid" ? "Paid only" : payFilter === "pending" ? "Pending only" : "Paid and pending";
    const rows = sales
      .slice()
      .sort((a, b) => b.ts - a.ts)
      .map(
        (n, idx) => `<tr>
          <td class="c">${idx + 1}</td>
          <td>${escapeHtml(fmtDateTime(n.ts))}</td>
          <td class="mono">${escapeHtml(n.code || "")}</td>
          <td>${escapeHtml(n.name || "")}</td>
          <td class="c">${Number(n.qty || 0)}</td>
          <td>${escapeHtml(n.buyer || "—")}</td>
          <td>${escapeHtml(n.phone || "")}</td>
          <td>${escapeHtml(n.by || "")}</td>
          <td class="r">${Number(n.total || 0).toLocaleString()}</td>
          <td class="c ${n.paid ? "ok" : "due"}">${n.paid ? "Paid" : "Pending"}</td>
        </tr>`
      )
      .join("");
    const perPerson = sellers
      .map(
        (s) => `<tr>
          <td>${escapeHtml(s.person)}</td>
          <td class="c">${s.count}</td>
          <td class="c">${s.units}</td>
          <td class="r">${s.revenue.toLocaleString()}</td>
          <td class="r ${s.pending ? "due" : ""}">${s.pending ? s.pending.toLocaleString() : "—"}</td>
        </tr>`
      )
      .join("");
    const perSection = sections
      .map(
        (s) => `<tr>
          <td>${escapeHtml(s.label)}</td>
          <td class="c">${s.count}</td>
          <td class="c">${s.units}</td>
          <td class="r">${s.revenue.toLocaleString()}</td>
          <td class="r">${revenue > 0 ? Math.round((s.revenue / revenue) * 100) : 0}%</td>
        </tr>`
      )
      .join("");
    // "vs the period before" in words, or nothing at all when there is nothing
    // to compare against — a printed "+100%" against a zero misleads.
    const vs = (nowV, beforeV) => {
      const c = rpt.change(nowV, beforeV);
      if (!c) return "";
      if (c.first) return ` <span class="up">(new)</span>`;
      const cls = c.pct >= 0 ? "up" : "down";
      return ` <span class="${cls}">(${c.pct >= 0 ? "+" : ""}${Math.round(c.pct)}% vs before)</span>`;
    };
    /* Two views the screen has no room for but a manager reading the paper wants:
       which parts earned the most, and how the takings fell day by day. Both come
       straight from the sales already filtered above, so they always add up to the
       same revenue as the headline. */
    const partMap = new Map();
    for (const n of sales) {
      const key = String(n.name || n.code || "—").trim();
      const e = partMap.get(key) || { name: key, units: 0, revenue: 0 };
      e.units += Number(n.qty || 0);
      e.revenue += Number(n.total || 0);
      partMap.set(key, e);
    }
    const topParts = [...partMap.values()].sort((a, b) => b.revenue - a.revenue || b.units - a.units).slice(0, 10);
    const dayMap = new Map();
    for (const n of sales) {
      const key = new Date(n.ts).toLocaleDateString("en-CA");
      const e = dayMap.get(key) || { day: key, count: 0, revenue: 0, pending: 0 };
      e.count += 1;
      e.revenue += Number(n.total || 0);
      if (!n.paid) e.pending += Number(n.total || 0);
      dayMap.set(key, e);
    }
    const byDay = [...dayMap.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
    const avgSale = sales.length ? Math.round(revenue / sales.length) : 0;
    const collectedPct = revenue > 0 ? Math.round((paidRevenue / revenue) * 100) : 0;
    const perTopParts = topParts
      .map((x, i) => `<tr><td class="c">${i + 1}</td><td>${escapeHtml(x.name)}</td><td class="c">${x.units}</td><td class="r">${x.revenue.toLocaleString()}</td><td class="r">${revenue > 0 ? Math.round((x.revenue / revenue) * 100) : 0}%</td></tr>`)
      .join("");
    const perDay = byDay
      .map((x) => `<tr><td>${escapeHtml(shortDate(x.day + "T12:00:00"))}</td><td class="c">${x.count}</td><td class="r">${x.revenue.toLocaleString()}</td><td class="r ${x.pending ? "due" : ""}">${x.pending ? x.pending.toLocaleString() : "—"}</td></tr>`)
      .join("");
    const html = `<!doctype html><html><head><meta charset="utf-8">
<title>Sales Report</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color:#1B2430; margin:0; padding:28px; }
  .wrap { max-width: 980px; margin:0 auto; }
  .head { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:3px solid ${shopAccent()}; padding-bottom:12px; margin-bottom:10px; }
  .brand { font-size:22px; font-weight:800; text-transform:uppercase; letter-spacing:1px; }
  .sub { color:#5A6472; font-size:11px; letter-spacing:2px; text-transform:uppercase; font-weight:700; }
  .doc { text-align:right; }
  .doc .t { font-size:16px; font-weight:800; color:${shopAccent()}; text-transform:uppercase; letter-spacing:1px; }
  .doc .m { color:#5A6472; font-size:12px; margin-top:3px; }
  .scope { font-size:12px; color:#5A6472; margin-bottom:4px; }
  .scope b { color:#1B2430; }
  .tot { display:flex; gap:10px; margin:14px 0 4px; flex-wrap:wrap; }
  .tot div { border:1px solid #DEE3E9; border-radius:5px; padding:8px 12px; min-width:130px; }
  .tot .k { font-size:10px; text-transform:uppercase; letter-spacing:.5px; color:#5A6472; font-weight:700; }
  .tot .v { font-size:15px; font-weight:800; margin-top:2px; }
  h3 { font-size:12px; text-transform:uppercase; letter-spacing:1px; margin:20px 0 0; color:#5A6472; }
  table { width:100%; border-collapse:collapse; margin-top:6px; font-size:11.5px; }
  th { background:#EEF2F6; text-align:left; padding:6px 7px; font-size:10px; text-transform:uppercase; letter-spacing:.5px; color:#5A6472; border-bottom:1px solid #DEE3E9; }
  td { padding:5px 7px; border-bottom:1px solid #EEF2F6; }
  th.c, td.c { text-align:center; } th.r, td.r { text-align:right; }
  td.mono { font-family: ui-monospace, monospace; color:${shopAccent()}; white-space:nowrap; }
  td.ok { color:#15926A; font-weight:700; } td.due { color:#DC3B2E; font-weight:700; }
  .up { color:#15926A; font-size:10px; font-weight:700; } .down { color:#DC3B2E; font-size:10px; font-weight:700; }
  .note { font-size:10px; color:#5A6472; font-style:italic; margin-top:3px; }
  .cols { display:flex; gap:18px; align-items:flex-start; }
  .cols > div { flex:1; min-width:0; }
  tfoot td { font-weight:800; border-top:2px solid #1B2430; }
  .empty { color:#5A6472; padding:40px; text-align:center; }
  .foot { margin-top:24px; color:#5A6472; font-size:11px; border-top:1px solid #DEE3E9; padding-top:10px; }
  tr { break-inside: avoid; }
  @media print { body { padding:0; } .wrap { max-width:none; } th { -webkit-print-color-adjust:exact; print-color-adjust:exact; } }
  ${docCss(shopAccent())}
</style></head>
<body><div class="wrap">
  <div class="head">
    <div><div class="sub">${escapeHtml(SHOP_INFO.eyebrow)}</div><div class="brand">${escapeHtml(SHOP_INFO.branch.name)}</div>
      <div style="color:#5A6472;font-size:11px;margin-top:3px">${[SHOP_INFO.branch.location, SHOP_INFO.branch.phone ? "Tel: " + SHOP_INFO.branch.phone : "", SHOP_INFO.branch.email].filter(Boolean).map(escapeHtml).join(" · ")}</div></div>
    <div class="doc"><div class="t">Sales Report</div><div class="m">${today}</div><div class="m">${sales.length} sale(s)</div></div>
  </div>
  <div class="scope">Period: <b>${escapeHtml(rangeLabel)}</b> · Sold by: <b>${escapeHtml(who)}</b> · <b>${escapeHtml(pay)}</b>${query.trim() ? ` · matching <b>“${escapeHtml(query.trim())}”</b>` : ""}</div>
  <div class="tot">
    <div><div class="k">Units sold</div><div class="v">${unitsSold}${vs(unitsSold, tBefore.units)}</div></div>
    <div><div class="k">Revenue</div><div class="v">KES ${revenue.toLocaleString()}${vs(revenue, tBefore.revenue)}</div></div>
    <div><div class="k">Paid</div><div class="v" style="color:#15926A">KES ${paidRevenue.toLocaleString()}</div></div>
    <div><div class="k">Pending</div><div class="v" style="color:#DC3B2E">KES ${pending.toLocaleString()}</div></div>
    <div><div class="k">Sales made</div><div class="v">${sales.length}</div></div>
    <div><div class="k">Average sale</div><div class="v">KES ${avgSale.toLocaleString()}</div></div>
    <div><div class="k">Collected</div><div class="v">${collectedPct}%</div></div>
    ${admin ? `<div><div class="k">Profit (estimate)</div><div class="v">KES ${Math.round(profit).toLocaleString()}${vs(profit, profitBefore)}</div></div>` : ""}
  </div>
  <div class="note">“vs before” compares this period with the one of the same length immediately before it${admin ? `. Profit is an estimate — ${PROFIT_VAT_MULTIPLE}× the VAT inside a sale, the shop's own rule — because what each part cost is not recorded` : ""}.</div>
  <div class="cols">
    ${sellers.length > 1 ? `<div><h3>By person</h3><table><thead><tr><th>Person</th><th class="c">Sales</th><th class="c">Pcs</th><th class="r">Revenue</th><th class="r">Unpaid</th></tr></thead><tbody>${perPerson}</tbody></table></div>` : ""}
    ${sections.length > 1 ? `<div><h3>By section</h3><table><thead><tr><th>Section</th><th class="c">Sales</th><th class="c">Pcs</th><th class="r">Revenue</th><th class="r">Share</th></tr></thead><tbody>${perSection}</tbody></table></div>` : ""}
  </div>
  ${(topParts.length > 1 || byDay.length > 1) ? `<div class="cols">
    ${topParts.length > 1 ? `<div><h3>Top selling parts</h3><table><thead><tr><th class="c">#</th><th>Part</th><th class="c">Pcs</th><th class="r">Revenue</th><th class="r">Share</th></tr></thead><tbody>${perTopParts}</tbody></table></div>` : ""}
    ${byDay.length > 1 ? `<div><h3>By day</h3><table><thead><tr><th>Day</th><th class="c">Sales</th><th class="r">Revenue</th><th class="r">Unpaid</th></tr></thead><tbody>${perDay}</tbody></table></div>` : ""}
  </div>` : ""}
  <h3>Every sale</h3>
  ${sales.length
      ? `<table><thead><tr>
      <th class="c">#</th><th>When</th><th>Code</th><th>Part</th><th class="c">Qty</th>
      <th>Customer</th><th>Phone</th><th>Sold by</th><th class="r">Total (KES)</th><th class="c">Status</th>
    </tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td colspan="8">Total</td><td class="r">${revenue.toLocaleString()}</td><td></td></tr></tfoot></table>`
      : `<div class="empty">No sales match this filter.</div>`}
  <div class="words"><b>Revenue in words</b>${escapeHtml(amountInWords(revenue))}</div>
  <table class="sig3"><tr>
    <td><div class="line"></div>Prepared by</td>
    <td><div class="line"></div>Checked by</td>
    <td><div class="line"></div>Date</td>
  </tr></table>
  <div class="foot">Generated from ${escapeHtml(SHOP_INFO.branch.name)} on ${today}. Pending totals are money not yet received. Undone sales are excluded — the goods came back.</div>
</div>
<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body></html>`;
    openDocument(html);
  };

  // One person's full record, opened from the seller list.
  if (byPerson) {
    return (
      <PersonActivity person={byPerson} onBack={() => setByPerson(null)} onChanged={onChanged} />
    );
  }

  return (
    <div className="bp-fade-up">
      <SectionTitle
        eyebrow="Business summary"
        title="Reports"
        right={
          <button
            onClick={printSales}
            disabled={sales.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#2563EB] text-[#F3F5F8] text-xs font-bold uppercase tracking-wide disabled:opacity-50"
            title="Print this report exactly as filtered"
          >
            <Printer size={14} /> Print report
          </button>
        }
      />

      <div className="mb-3">
        <Pills options={ranges} value={range} onChange={setRange} />
        <div className="text-[11px] text-[#5A6472] mt-1.5">
          Showing <span className="font-semibold text-[#1B2430]">{period.label}</span>
        </div>
      </div>

      {/* Any two dates. The pills cover what gets asked for daily; this covers
          "the week of the Nakuru job" and the odd stretch the books need. */}
      {range === "custom" && (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-3 mb-4 flex items-end gap-3 flex-wrap">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wide text-[#5A6472] mb-1">From</label>
            <input
              type="date"
              value={custom.from}
              max={todayISO}
              onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))}
              className={inputCls + " w-auto"}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wide text-[#5A6472] mb-1">To</label>
            <input
              type="date"
              value={custom.to}
              max={todayISO}
              onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))}
              className={inputCls + " w-auto"}
            />
          </div>
          <span className="text-[11px] text-[#5A6472] pb-2.5">
            {custom.from
              ? "Both days are counted, start and end."
              : "Pick a start date. Leave the end blank for “up to today”."}
          </span>
        </div>
      )}

      {/* The register is where the money lives. If it can't be read, the screen
          says the figures are short rather than passing off ten days of feed as
          a year's trading. */}
      {!registerReady && (
        <div className="bg-[#FFF7E6] border border-[#E0A40055] rounded-lg p-3 mb-4 text-[11px] text-[#5A6472] leading-relaxed">
          <span className="font-bold uppercase tracking-wide text-[#1B2430]">Figures may be short.</span>{" "}
          The sales register could not be read, so these totals come from the activity feed, which
          only keeps the most recent 200 entries. Today and this week are right; a month or a year
          may be missing older sales.
        </div>
      )}

      {/* Filters. Everything below — the totals, the trend, the charts, the
          by-person list and the printed page — follows them, so the numbers
          always belong to what the pills say and never to a wider period. */}
      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Search sales — part, code, customer, phone, who sold it…"
        />
        <div className="mt-3 space-y-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-[#5A6472] mb-1.5">Money</div>
            <Pills
              options={[
                { key: "all", label: "All" },
                { key: "paid", label: "Paid" },
                { key: "pending", label: "Pending" },
              ]}
              value={payFilter}
              onChange={setPayFilter}
              size="xs"
            />
          </div>
          {peoplePills.length > 1 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#5A6472] mb-1.5">
                Sold by — tick as many as you like
              </div>
              <Pills options={peoplePills} value={people} onChange={setPeople} multi size="xs" />
            </div>
          )}
        </div>
        {filtering && (
          <div className="mt-3 flex items-center justify-between gap-2 flex-wrap border-t border-[#DEE3E9] pt-3">
            <span className="text-[11px] text-[#5A6472]">
              Showing <span className="font-bold text-[#1B2430]">{sales.length}</span> of {allSales.length} sale
              {allSales.length !== 1 ? "s" : ""} — every total below counts only these.
            </span>
            <button
              onClick={() => { setQuery(""); setPeople([]); setPayFilter("all"); }}
              className="text-[11px] font-bold uppercase tracking-wide text-[#DC3B2E]"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* The totals, each against the same-length period before it. A figure on
          its own says nothing — "KES 84,000" is only good or bad next to last
          week — and it was the one thing the owner had to work out on paper. */}
      <div className={`grid grid-cols-2 gap-3 mb-4 ${admin ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
        <StatCard icon={ShoppingCart} label="Units Sold" value={unitsSold} tone="green"
          sub={<Delta now={unitsSold} before={tBefore.units} />} />
        <StatCard icon={DollarSign} label="Revenue" value={`KES ${revenue.toLocaleString()}`} tone="gold"
          sub={<Delta now={revenue} before={tBefore.revenue} />} />
        <StatCard icon={Check} label="Paid" value={`KES ${paidRevenue.toLocaleString()}`} tone="green"
          sub={<Delta now={paidRevenue} before={tBefore.paidRevenue} />} />
        <StatCard icon={AlertTriangle} label="Pending" value={`KES ${pending.toLocaleString()}`} tone="red"
          sub={
            pending > 0
              ? `${sales.filter((s) => !s.paid).length} unpaid sale${sales.filter((s) => !s.paid).length !== 1 ? "s" : ""}`
              : "Everything collected"
          } />
        {/* Admin only, to match the financial statements: turnover is everyone's
            business, what the shop earns is the owner's. */}
        {admin && (
          <StatCard icon={TrendingUp} label="Profit (est.)" value={`KES ${Math.round(profit).toLocaleString()}`} tone="purple"
            sub={<Delta now={profit} before={profitBefore} />} />
        )}
      </div>
      {admin && (
        <p className="text-[11px] text-[#5A6472] -mt-2 mb-4">
          Profit is an <span className="font-semibold text-[#1B2430]">estimate</span> — {PROFIT_VAT_MULTIPLE}× the
          VAT inside a sale, the shop's own rule — because what each part cost is not recorded. Same
          figure the financial statements use.
        </p>
      )}

      <SalesCandles sales={applyFilters(source.filter((s) => !s.returnedAt))} />

      {/* Which days carried the period. A flat total hides that Tuesday was
          dead and Saturday was everything. */}
      {trendPoints.length > 1 && (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
            <div className="text-sm font-bold uppercase tracking-wide">
              Sales {grain === "month" ? "by month" : "by day"}
            </div>
            <span className="text-[11px] text-[#5A6472]">
              {best && best.value > 0 ? (
                <>Best: <span className="font-semibold text-[#1B2430]">{rpt.fmtDay(best.ts)}</span> — {best.value} pcs</>
              ) : null}
            </span>
          </div>
          <TrendChart points={trendPoints} />
          {quietDays > 0 && (
            <div className="text-[11px] text-[#5A6472] mt-1">
              {quietDays} {grain === "month" ? "month" : "day"}{quietDays !== 1 ? "s" : ""} with no sales at all.
            </div>
          )}
        </div>
      )}

      {(range === "month" || range === "lastMonth") && weeklySales.length > 0 && (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
            <div className="text-sm font-bold uppercase tracking-wide">Weekly sales comparison</div>
            <span className="text-[11px] text-[#5A6472]">Monday–Sunday · live from the sales register</span>
          </div>
          <div className="space-y-3">
            {weeklySales.map((w) => {
              const max = Math.max(1, ...weeklySales.map((x) => x.revenue));
              const bestWeek = w.revenue > 0 && w.revenue === Math.max(...weeklySales.map((x) => x.revenue));
              return (
                <div key={w.key}>
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <div className="min-w-0">
                      <span className="font-bold text-[#1B2430]">{w.label}</span>
                      <span className="text-[#5A6472] ml-2">{w.dateLabel}</span>
                      {bestWeek && <span className="ml-2 text-[#15926A] font-bold">Highest</span>}
                    </div>
                    <span className="font-bold tabular-nums shrink-0">KES {w.revenue.toLocaleString()}</span>
                  </div>
                  <div className="h-3 rounded bg-[#EEF2F6] overflow-hidden">
                    <div className={`h-full rounded ${bestWeek ? "bg-[#15926A]" : "bg-[#2563EB]"}`} style={{ width: `${(w.revenue / max) * 100}%` }} />
                  </div>
                  <div className="text-[10px] text-[#5A6472] mt-1">{w.units} pieces · {w.count} sale records</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Vehicle demand: structured vehicle fields first, sale-name fallback second. */}
      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
        <div className="text-sm font-bold uppercase tracking-wide mb-3">Most-sold vehicle models</div>
        {topVehicles.length === 0 ? (
          <p className="text-xs text-[#5A6472]">Vehicle model details are not available on these sales yet. Add the vehicle make and model to inventory records to improve this report.</p>
        ) : (
          <div className="space-y-2">
            {topVehicles.map((v, index) => (
              <div key={v.label} className="flex items-center gap-2 text-xs">
                <span className="w-5 text-[#5A6472] font-bold">{index + 1}.</span>
                <span className="flex-1 min-w-0 font-semibold text-[#1B2430] truncate">{v.label}</span>
                <span className="text-[#5A6472] shrink-0">{v.units} pcs</span>
                <span className="font-bold tabular-nums shrink-0">KES {v.revenue.toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* The individual sales behind those totals. */}
      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
        <button
          onClick={() => setShowSales((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
            <Receipt size={15} className="text-[#2563EB]" /> Individual Sales ({sales.length})
          </div>
          <ChevronRight
            size={16}
            className={`text-[#5A6472] shrink-0 transition-transform ${showSales ? "rotate-90" : ""}`}
          />
        </button>

        {!showSales && (
          <div className="text-[11px] text-[#5A6472] mt-2">
            Tap to see every sale in this period, one by one.
          </div>
        )}

        {showSales && (
          <div className="mt-3">
            {sales.length === 0 ? (
              <div className="text-[#5A6472] text-sm italic">
                {filtering
                  ? "No sales match these filters. Clear them above to see the whole period."
                  : "No sales in this period."}
              </div>
            ) : (
              <>
                {/* Who sold what. Admins can tap through to a person. */}
                {sellers.length > 0 && (
                  <div className="mb-4">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-[#5A6472] mb-2">
                      By person
                    </div>
                    <div className="space-y-1.5">
                      {sellers.map((s) => {
                        const inner = (
                          <>
                            <span className="flex-1 min-w-0 text-sm font-semibold text-[#1B2430] truncate">
                              {s.person}
                            </span>
                            <span className="text-xs text-[#5A6472] shrink-0">
                              {s.count} {s.count === 1 ? "sale" : "sales"} · {s.units} pcs
                            </span>
                            <span className="text-sm font-bold text-[#15926A] shrink-0">
                              KES {s.revenue.toLocaleString()}
                            </span>
                            {admin && <ChevronRight size={15} className="text-[#5A6472] shrink-0" />}
                          </>
                        );
                        return admin ? (
                          <button
                            key={s.person}
                            onClick={() => setByPerson(s.person)}
                            className="w-full flex items-center gap-2 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-2.5 text-left hover:border-[#2563EB] transition-colors"
                          >
                            {inner}
                          </button>
                        ) : (
                          <div
                            key={s.person}
                            className="flex items-center gap-2 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-2.5"
                          >
                            {inner}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="text-[10px] font-bold uppercase tracking-wide text-[#5A6472] mb-2">
                  Every sale
                </div>
                <div className="space-y-2">
                  {sales.map((n) => (
                    <NotifRow key={n.id} n={n} />
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Stock that left the books — where it went and who took it. */}
      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
        <button
          onClick={() => setShowGone((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
            <Trash2 size={15} className="text-[#5A6472]" /> Where Stock Went (
            {removed.reduce((s, n) => s + api.notifWeight(n), 0)})
          </div>
          <ChevronRight
            size={16}
            className={`text-[#5A6472] shrink-0 transition-transform ${showGone ? "rotate-90" : ""}`}
          />
        </button>

        {!showGone && (
          <div className="text-[11px] text-[#5A6472] mt-2">
            Every part taken off the books in this period — sold, given on credit, moved to another
            shop — with who took it and who carried it.
          </div>
        )}

        {showGone && (
          <div className="mt-3">
            {removed.length === 0 ? (
              <div className="text-[#5A6472] text-sm italic">
                No stock was taken off the books in this period.
              </div>
            ) : (
              <div className="space-y-4">
                {removedGroups.map((g) => (
                  <div key={g.key}>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-[#5A6472]">
                        {g.key === "unrecorded" ? "Not recorded" : api.disposalLabel(g.key)}
                      </span>
                      <span className="text-[11px] text-[#5A6472]">
                        {g.parts} part{g.parts !== 1 ? "s" : ""}
                        {g.units ? ` · ${g.units} pcs` : ""}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {g.rows.map((n) => (
                        <div
                          key={n.id}
                          className="bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-mono text-[#2563EB]">{n.code}</span>
                            <span className="text-[#5A6472]">{fmtDateTime(n.ts)}</span>
                          </div>
                          {n.name && <div className="text-[#1B2430] mt-0.5 truncate">{n.name}</div>}
                          {Number(n.batchCount) > 1 && <BatchCodes codes={n.batchCodes} />}
                          <div className="text-[#5A6472] mt-0.5 flex flex-wrap gap-x-3">
                            {n.takenBy ? (
                              <span>
                                Taken by <span className="text-[#1B2430] font-semibold">{n.takenBy}</span>
                              </span>
                            ) : null}
                            {n.logistics ? <span>Carried by {n.logistics}</span> : null}
                            <span>Removed by {n.by}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {removedGroups.some((g) => g.key === "unrecorded") && (
                  <div className="text-[11px] text-[#5A6472] italic">
                    “Not recorded” means the part was removed before the shop started asking where
                    stock goes. New removals always carry a reason.
                  </div>
                )}
                {/* Removals are only ever written to the activity feed, which
                    keeps the most recent 200 entries. On a long period this list
                    can be short, and a quiet gap must not read as "nothing went
                    missing". */}
                {notifications.length >= 200 && (grain === "month" || range === "month" || range === "lastMonth") && (
                  <div className="text-[11px] text-[#5A6472] italic">
                    This list comes from the activity feed, which keeps the most recent 200 entries —
                    over a long period, older removals may not appear.
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Which sections earn. `categories` was already being passed into this
          screen and never used, so "do bumpers or lights make more money" — the
          question that decides what to buy next — had no answer anywhere.

          Read off the part code's own prefix, not the stock list, so a part that
          has since sold out and been removed still counts towards its section.
          That is exactly the part a report about the past is asking about. */}
      {sections.length > 1 && (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
          <div className="text-sm font-bold uppercase tracking-wide mb-3">Where The Money Came From</div>
          <div className="space-y-2">
            {sections.map((s) => (
              <div key={s.key} className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                <span className="text-sm text-[#1B2430] flex-1 min-w-0 truncate">{s.label}</span>
                <span className="text-[11px] text-[#5A6472] shrink-0 tabular-nums">{s.units} pcs</span>
                <span className="text-sm font-bold text-[#1B2430] shrink-0 tabular-nums w-24 text-right">
                  {s.revenue.toLocaleString()}
                </span>
                <span className="text-[11px] text-[#5A6472] shrink-0 tabular-nums w-9 text-right">
                  {revenue > 0 ? Math.round((s.revenue / revenue) * 100) : 0}%
                </span>
              </div>
            ))}
          </div>
          <div className="text-[11px] text-[#5A6472] mt-2">
            Revenue in KES, and each section's share of the takings.
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4">
          <div className="text-sm font-bold uppercase tracking-wide mb-3">Top Selling Parts</div>
          {/* Labelled with the part's name. These bars used to be captioned with
              the code — FBM-TOY-PRE-16-0042 — which nobody reads as a front
              bumper, so the one chart meant to say what is selling said nothing. */}
          {topSelling.length === 0 ? (
            <div className="text-[#5A6472] text-sm italic">No sales in this period.</div>
          ) : (
            <div className="space-y-2.5">
              {topSelling.map((p) => {
                const max = topSelling[0].units || 1;
                return (
                  <div key={p.code}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs text-[#1B2430] font-medium flex-1 min-w-0 truncate" title={p.label}>
                        {p.label}
                      </span>
                      <span className="text-xs font-bold text-[#1B2430] shrink-0 tabular-nums">{p.units} pcs</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex-1 h-3 bg-[#EEF2F6] rounded overflow-hidden">
                        <div className="h-full rounded bg-[#2563EB]" style={{ width: `${(p.units / max) * 100}%` }} />
                      </div>
                      <span className="text-[10px] text-[#5A6472] shrink-0 tabular-nums">
                        KES {p.revenue.toLocaleString()}
                      </span>
                    </div>
                    {/* The code still earns its place — it's what you search by
                        to find the part on the shelf — just not as the label. */}
                    <div className="font-mono text-[10px] text-[#5A6472] truncate">{p.code}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4">
          <div className="text-sm font-bold uppercase tracking-wide mb-3">Inventory Summary</div>
          <div className="space-y-2 text-sm">
            {/* Named the way the dashboard names them — one part can be many
                pieces, and two figures that never match need to say why. */}
            <Row label="Different parts" value={items.length} />
            <Row label="Pieces on the shelf" value={items.reduce((s, i) => s + Number(i.qty), 0)} />
            <Row label="Inventory value" value={`KES ${inventoryValue.toLocaleString()}`} />
            <Row label="Finished or running low" value={lowStock.length} tone={lowStock.length ? "red" : undefined} />
          </div>
        </div>
      </div>

      {/* The reorder list itself lives on Low Stock Alert, not here. It was in
          both places, and the copy on this screen was the poorer one — no
          search, no sections, nothing to print — so whoever found it first went
          shopping off a list they couldn't narrow down. This says the number and
          points at the screen that can actually do something about it. */}
      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4">
        <div className="text-sm font-bold uppercase tracking-wide mb-2 flex items-center gap-2">
          <AlertTriangle size={15} className="text-[#DC3B2E]" /> Low Stock
        </div>
        {lowStock.length === 0 ? (
          <div className="text-[#5A6472] text-sm italic">
            Nothing is finished, and nothing has reached a reorder level you set.
          </div>
        ) : (
          <>
            <p className="text-sm text-[#1B2430]">
              <span className="font-bold text-[#DC3B2E]">{outOfStock}</span> part
              {outOfStock !== 1 ? "s" : ""} finished
              {lowStock.length > outOfStock ? (
                <>
                  , <span className="font-bold text-[#DC3B2E]">{lowStock.length - outOfStock}</span>{" "}
                  at the reorder level set on {lowStock.length - outOfStock === 1 ? "it" : "them"}
                </>
              ) : null}
              .
            </p>
            <p className="text-[11px] text-[#5A6472] mt-1">
              The full reorder list — searchable, filtered by section, and printable to carry to the
              market — is on <span className="font-semibold text-[#1B2430]">Low Stock Alert</span>.
            </p>
            {onNav && (
              <button
                onClick={() => onNav("lowstock")}
                className="mt-3 flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#DC3B2E] text-[#F3F5F8] text-xs font-bold uppercase tracking-wide"
              >
                <AlertTriangle size={14} /> Open Low Stock Alert
              </button>
            )}
          </>
        )}
      </div>

      {/* ---------- RECENT ACTIVITY ----------
          This used to sit at the bottom of the Dashboard. It belongs here: the
          Dashboard is the shop's figures at a glance and this is a record of who
          did what, which is a report. It also stops the home screen being the
          only place an admin could glance at the last few movements while the
          screen for reading records had none of them.

          Admin-only, the same as it was, and the same rows the Notifications
          screen shows — this is the top of that list, not a second version of
          it. */}
      {admin && (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mt-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
              <Bell size={15} className="text-[#2563EB]" /> Recent Activity
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wide text-[#7C5CD6] bg-[#7C5CD622] rounded px-1.5 py-0.5">
                Admin only
              </span>
              {onNav && (
                <button onClick={() => onNav("notify")} className="text-xs text-[#2563EB] font-semibold">
                  View all
                </button>
              )}
            </div>
          </div>
          {/* Deliberately NOT narrowed to the period above. The figures on this
              screen answer "what did we take in July"; this answers "what has
              just happened", and a feed that emptied itself whenever somebody
              looked at last month would be read as nothing having happened. */}
          <p className="text-[11px] text-[#5A6472] -mt-2 mb-2.5">
            The last {Math.min(8, notifications.length) || 8} things that happened in the shop, whatever
            period is chosen above.
          </p>
          {notifications.length === 0 ? (
            <div className="text-[#5A6472] text-sm italic">No activity yet.</div>
          ) : (
            <div className="space-y-2">
              {notifications.slice(0, 8).map((n) => (
                <NotifRow key={n.id} n={n} compact />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
/* "↑ 38% vs last month" under a total.

   Says nothing at all when there is nothing to compare against, rather than
   printing "+100%" against a period that had no sales — a percentage off a
   zero is arithmetic, not information, and the owner would act on it. */
function Delta({ now, before }) {
  const c = rpt.change(now, before);
  if (!c) return null;
  if (c.first) return <span className="text-[#15926A] font-semibold">first sales in this period</span>;
  const up = c.pct >= 0;
  return (
    <span className={up ? "text-[#15926A] font-semibold" : "text-[#DC3B2E] font-semibold"}>
      {up ? "↑" : "↓"} {Math.abs(Math.round(c.pct))}%{" "}
      <span className="text-[#5A6472] font-normal">vs before</span>
    </span>
  );
}

function Row({ label, value, tone }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[#5A6472]">{label}</span>
      <span className={`font-semibold ${tone === "red" ? "text-[#DC3B2E]" : tone === "blue" ? "text-[#2563EB]" : "text-[#1B2430]"}`}>{value}</span>
    </div>
  );
}

/* ======================= SETTINGS ======================= */
/* THE NUMBERS STAFF RING.
   `wa` = full intl number, digits only (no + or leading 0), used for both tel: and
   wa.me links. `display` is what staff see.

   This is the fallback, not the list. The real one is read from public.branches and
   public.shops by useDirectory() below, so a number that changes is an edit rather
   than a deploy. It is kept for the database that has not had supabase/multishop/
   run yet, where it is the only list there is.

   The third entry is gone. It said "Super Fix Auto", which is not that business's
   name — Sure Fit Auto Spares Ltd is, and it now comes from the shops table where it
   can be spelled correctly and corrected if it isn't. A wrong name sitting next to
   a right phone number is the kind of thing staff read aloud on a call. */
const SHOPS = [
  { name: "Jaspare Auto — Main Shop", tag: "Head office", location: "Main shop", wa: "254729695400", display: "0724 450 852 · +254 729 695 400" },
  { name: "Jeyden Auto Spares", tag: "Branch", location: "South B", wa: "254798718321", display: "+254 798 718 321" },
];

/* The list, from the database when there is one. Falls back to SHOPS rather than to
   nothing: an empty Shops & Contacts card reads as "there is nobody to call". */
function useDirectory() {
  const [rows, setRows] = useState(
    () => (currentShopSlug() === "jaspare-auto" || !currentShopSlug() ? SHOPS : [])
  );
  useEffect(() => {
    let alive = true;
    api.fetchDirectory()
      .then((d) => { if (alive && d) setRows(d); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return rows;
}

/* Light or dark screen. The choice belongs to the device, not the account —
   the same person's phone can be dark while the shop counter laptop stays
   bright — so it's saved in this browser and takes effect immediately. */
const THEME_ICONS = { light: Sun, dark: Moon, system: Smartphone };

export function AppearanceCard() {
  const [choice, setChoice, mode] = useTheme();
  return (
    <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
      <div className="text-sm font-bold uppercase tracking-wide mb-1">Screen Look</div>
      <p className="text-xs text-[#5A6472] mb-3">
        Currently showing the <span className="font-semibold text-[#1B2430]">{mode === "dark" ? "dark" : "light"}</span> screen.
        This is saved on this device only.
      </p>
      <div className="grid grid-cols-3 gap-2">
        {THEME_CHOICES.map((t) => {
          const Icon = THEME_ICONS[t.key];
          const on = choice === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setChoice(t.key)}
              aria-pressed={on}
              className={`flex flex-col items-center gap-1.5 rounded-lg border p-3 transition-colors ${
                on
                  ? "border-[#2563EB] bg-[#2563EB22] text-[#2563EB]"
                  : "border-[#DEE3E9] text-[#5A6472] hover:border-[#2563EB]"
              }`}
            >
              <Icon size={20} />
              <span className="text-xs font-bold uppercase tracking-wide text-center leading-tight">{t.label}</span>
              {on && <Check size={13} />}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-[#5A6472] mt-2.5">
        {THEME_CHOICES.find((t) => t.key === choice)?.hint}
      </p>
    </div>
  );
}

/* THE SHOP'S OWN COLOUR, as a setting.

   Sure Fit was handed burnt orange because a shop that looks identical to the shop next
   door is a shop whose receipts get mixed up with the other's. But the owner picked it
   from a list of words, having never seen it on a screen, and "I do not like it" is not
   a thing anybody should have to send me a message about. So it is a setting, in the
   same place and the same shape as light-or-dark, because it is the same kind of
   decision: it changes how the system looks and nothing about what it holds.

   ONLY SHOPS ON THE LIST IN src/lib/shopSkin.js SEE THIS CARD. Jaspare does not: its
   blue is the colour the business has always used, twenty-odd people are working in it
   today, and a control that lets any one of them repaint everybody else's screen is a
   control nobody asked for. The card returns null rather than being hidden by the
   caller, so a shop being added to that list is one line and not two.

   WHAT A TAP ACTUALLY DOES. It writes one attribute onto <html> and the stylesheet does
   the rest — see the long note in src/index.css. That is why there is no "applying..."
   and no reload: every screen in the app is already reading the colour through the same
   handful of custom properties, so all of them change in the same frame.

   applyTheme() afterwards is not a leftover. The phone's status bar is painted from a
   <meta> tag rather than from CSS, so it is the one piece of the system the stylesheet
   cannot reach, and without this line the notch stays the old colour until the next
   reload — which looks like the setting half-worked. */
export function ShopColourCard() {
  const slug = currentShopSlug();
  const [skin, setSkin] = useState(() => skinFor(slug));

  /* Subscribed rather than trusted, so this card is right even if the colour is
     changed from somewhere else later. Same shape theme.js uses. */
  useEffect(() => onSkinChange(setSkin), []);

  if (!canChooseSkin(slug)) return null;

  const pick = (key) => {
    chooseSkin(slug, key);
    applyTheme(getTheme());
  };

  return (
    <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
      <div className="flex items-center gap-2 mb-1">
        <Palette size={16} className="text-[#2563EB]" />
        <div className="text-sm font-bold uppercase tracking-wide">Shop Colour</div>
      </div>
      <p className="text-xs text-[#5A6472] mb-3">
        The colour this shop's system wears —{" "}
        <span className="font-semibold text-[#1B2430]">{skinByKey(skin).label}</span> at the
        moment. Saved on this device only, like the light and dark screens, and it does not
        change anything that is printed on a receipt except the colour of the lines.
      </p>
      {/* Four across rather than three: seven items sit as 4 + 3 with one gap, where
          three across leaves a row of one looking like a mistake. */}
      <div className="grid grid-cols-4 gap-2">
        {SKINS.map((s) => {
          const on = skin === s.key;
          return (
            <button
              key={s.key}
              onClick={() => pick(s.key)}
              aria-pressed={on}
              title={s.hint}
              className={`flex flex-col items-center gap-1.5 rounded-lg border p-2.5 transition-colors ${
                on
                  ? "border-[#2563EB] bg-[#2563EB22] text-[#2563EB]"
                  : "border-[#DEE3E9] text-[#5A6472] hover:border-[#2563EB]"
              }`}
            >
              {/* The swatch is drawn from the table itself, not from a class name: it
                  has to show the colour it OFFERS, and the class names in this app all
                  read the colour currently in force. A row of seven identical circles
                  would be a colour picker that shows one colour. */}
              <span
                className="w-6 h-6 rounded-full border border-[#00000018] shrink-0"
                style={{ background: `linear-gradient(135deg, ${s.accent} 0%, ${s.to} 100%)` }}
                aria-hidden="true"
              />
              <span className="text-[10px] font-bold uppercase tracking-wide text-center leading-tight">
                {s.label}
              </span>
              {on && <Check size={12} />}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-[#5A6472] mt-2.5">{skinByKey(skin).hint}</p>
    </div>
  );
}

// Optional biometric app-lock. Auto-hides the enable button on devices with no
// biometric (e.g. desktop computers) — it's never compulsory.
function BiometricCard({ email }) {
  const [supported, setSupported] = useState(null); // null = still checking
  const [enabled, setEnabled] = useState(isLockEnabled());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => { isBiometricSupported().then(setSupported); }, []);

  const turnOn = async () => {
    setMsg(""); setBusy(true);
    try {
      await enableLock(email || "staff");
      setEnabled(true);
      setMsg("Biometric unlock is on for this device.");
    } catch {
      setMsg("Couldn't set up biometric — you can try again anytime.");
    } finally { setBusy(false); }
  };
  const turnOff = () => {
    disableLock();
    setEnabled(false);
    setMsg("Biometric unlock turned off.");
  };

  return (
    <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
      <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide mb-3">
        <Fingerprint size={16} className="text-[#2563EB]" /> Biometric Unlock
      </div>

      {supported === null && (
        <p className="text-xs text-[#5A6472]">Checking this device…</p>
      )}

      {supported === false && (
        <p className="text-xs text-[#5A6472] leading-relaxed">
          This device has no fingerprint or Face ID, so biometric unlock isn't available here.
          It's optional — set it up on a phone that supports it. You can still sign in normally.
        </p>
      )}

      {supported === true && (
        <>
          <p className="text-xs text-[#5A6472] leading-relaxed mb-3">
            Optional. When on, this device asks for your fingerprint / Face ID each time the app
            is opened. It only locks this device — everyone chooses their own.
          </p>
          {enabled ? (
            <button onClick={turnOff} className="w-full border border-[#DC3B2E] text-[#DC3B2E] font-semibold rounded-md py-2.5 text-sm">
              Turn off biometric unlock
            </button>
          ) : (
            <button onClick={turnOn} disabled={busy} className="w-full bg-[#2563EB] text-white font-semibold rounded-md py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-60">
              <Fingerprint size={16} /> {busy ? "Setting up…" : "Turn on biometric unlock"}
            </button>
          )}
          {msg && <p className="text-xs text-[#15926A] mt-2">{msg}</p>}
        </>
      )}
    </div>
  );
}

/* ======================= STAFF FEED (group chat + the assistant) =======================

   Two chats behind two pills, because they are the same act: you have a question
   and you type it. One is answered by whoever is holding a phone, the other by
   the system itself — and which of the two knows the answer isn't something you
   should have to decide before you start typing.

   Team is the default. The assistant is the newer thing, but the feed's own job
   is the reason somebody opens this screen, and an unread message from the shop
   floor must never be behind a tab.

   The assistant sits here rather than on the home screen because this is the
   screen for asking. The home screen is for reading figures. */
export function StaffFeedTab({
  userId,
  user,
  admin,
  screen = null,
  /* Everything below this line belongs to the assistant pane, and is handed
      straight to CommandBox. salesReady matters: an unreadable sales register
      and an empty one look identical, and it must say it cannot see rather than
      answer "nothing sold today". */
  items = [],
  categories = [],
  sales = [],
  salesReady = true,
  canEdit = false,
  canDelete = false,
  onChanged,
  onGo,
}) {
  const [pane, setPane] = useState("team"); // team | updates | ask
  return (
    <div className="bp-fade-up flex flex-col" style={{ height: "calc(100vh - 8.5rem)" }}>
      <SectionTitle
        eyebrow={screen?.eyebrow || "Everyone, across all shops"}
        title={screen?.name || "Staff Feed"}
      />

      {/* Two pills, not a menu. Which chat you are in has to be readable at a
          glance, and switching has to cost one tap — anything deeper and the
          assistant goes unused. */}
      <div className="flex gap-1.5 mb-3 shrink-0 overflow-x-auto">
        {[
          { key: "team", label: "Team", icon: MessageCircle },
          { key: "updates", label: "Updates", icon: Users },
          { key: "ask", label: "Ask the system", icon: Wand2 },
        ].map((p) => (
          <button
            key={p.key}
            onClick={() => setPane(p.key)}
            className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide rounded-full px-3 py-1.5 active:scale-[0.98] ${
              pane === p.key
                ? "bg-[#2563EB] text-[#F3F5F8]"
                : "bg-[#F3F5F8] border border-[#DEE3E9] text-[#5A6472]"
            }`}
          >
            <p.icon size={13} /> {p.label}
          </button>
        ))}
      </div>

      {pane === "updates" ? (
        <UpdatesPane userId={userId} user={user} admin={admin} />
      ) : pane === "ask" ? (
        <CommandBox
          fill
          items={items}
          categories={categories}
          sales={sales}
          salesReady={salesReady}
          user={user}
          admin={admin}
          canEdit={canEdit}
          canDelete={canDelete}
          onChanged={onChanged}
          onGo={onGo}
        />
      ) : (
        <WorkChat userId={userId} user={user} admin={admin} />
      )}
    </div>
  );
}

/* Company phone directory — admin-typed, grouped by department, cloud-synced.
   Everyone can see and tap the numbers; only an admin can add or remove them. */
function StaffDirectoryCard({ admin }) {
  if (!admin) return null;
  return <StaffDirectoryCardInner admin={admin} />;
}

function StaffDirectoryCardInner({ admin }) {
  const [contacts, setContacts] = useState(null); // null = loading
  const [showAdd, setShowAdd] = useState(false);
  const [dept, setDept] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  /* The table this reads may never have been created — see src/SetupNotice.jsx.
     Held apart from `err`, because "one file has not been pasted yet" is not the
     same thing as "something went wrong". */
  const [setup, setSetup] = useState(null);
  const [lastErr, setLastErr] = useState(null);

  const load = async () => {
    try { setContacts(await api.fetchStaffContacts()); setErr(""); setSetup(null); }
    catch (e) {
      const s = setupFor(e, "staff_contacts");
      setLastErr(e);
      setSetup(s);
      setErr(s ? "" : e.message || "Couldn't load the directory.");
      setContacts([]);
    }
  };
  useEffect(() => {
    // The directory is admin-only, so don't fetch it for regular staff.
    if (!admin) { setContacts([]); return; }
    load();
    const unsub = api.subscribeStaffContacts ? api.subscribeStaffContacts(load) : null;
    return () => { if (unsub) unsub(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admin]);

  const add = async () => {
    if (!name.trim() || !phone.trim()) { setErr("Enter at least a name and a phone number."); return; }
    setBusy(true); setErr("");
    try {
      await api.addStaffContact({ dept, name, role, phone });
      setDept(""); setName(""); setRole(""); setPhone(""); setShowAdd(false);
      load();
    } catch (e) { setErr(e.message || "Couldn't save. Only an admin can add contacts."); }
    finally { setBusy(false); }
  };

  const remove = async (id) => {
    const ok = await askConfirm({
      title: "Remove this contact?",
      message: "They are taken out of the staff directory.",
      confirmLabel: "Remove",
      danger: true,
    });
    if (!ok) return;
    try { await api.deleteStaffContact(id); load(); }
    catch (e) { setErr(e.message || "Couldn't remove."); }
  };

  // Group the flat list by department for display.
  const groups = useMemo(() => {
    const m = {};
    for (const c of contacts || []) (m[c.dept] = m[c.dept] || []).push(c);
    return Object.entries(m); // [ [dept, contacts[]], ... ]
  }, [contacts]);

  return (
    <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
      <div className="flex items-center justify-between mb-3">
        <div className="text-sm font-bold uppercase tracking-wide">Staff Directory</div>
        {admin && !setup && (
          <button
            onClick={() => { setShowAdd((v) => !v); setErr(""); }}
            className="flex items-center gap-1 text-xs font-semibold text-[#2563EB] bg-[#2563EB22] rounded-md px-2.5 py-1.5 hover:bg-[#2563EB] hover:text-white transition-colors"
          >
            <Plus size={14} /> {showAdd ? "Close" : "Add contact"}
          </button>
        )}
      </div>

      {err && (
        <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-2.5 text-xs mb-3 flex items-start gap-2">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {err}
        </div>
      )}

      {/* No form and no empty list while the table is missing — a contact typed
          into a form that cannot save is a contact somebody thinks is saved. */}
      {setup ? <SetupNotice step={setup} admin={admin} error={lastErr} /> : (
      <>
      {admin && showAdd && (
        <div className="bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3 mb-3 space-y-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name *" className={inputCls} />
          <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role (e.g. Store Supervisor)" className={inputCls} />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone * (e.g. 0712 345 678)" className={inputCls} />
          <input value={dept} onChange={(e) => setDept(e.target.value)} placeholder="Department (e.g. Store) — defaults to General" className={inputCls} />
          <button
            onClick={add}
            disabled={busy}
            className="w-full bg-[#2563EB] text-white font-semibold rounded-md py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Check size={15} /> {busy ? "Saving…" : "Add to directory"}
          </button>
        </div>
      )}

      {contacts === null ? (
        <div className="text-[#5A6472] text-sm">Loading directory…</div>
      ) : contacts.length === 0 ? (
        <div className="text-[#5A6472] text-sm italic">
          {admin ? "No contacts yet — tap “Add contact” to type in staff numbers." : "No contacts added yet."}
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map(([groupDept, people]) => (
            <div key={groupDept}>
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#2563EB] mb-2">{groupDept}</div>
              <div className="space-y-2">
                {people.map((p) => (
                  <div key={p.id} className="bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm truncate">{p.name}</div>
                        {p.role && <div className="text-xs text-[#5A6472]">{p.role}</div>}
                      </div>
                      {admin && (
                        <button onClick={() => remove(p.id)} className="p-1.5 rounded text-[#5A6472] hover:text-[#DC3B2E]" title="Remove contact">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="flex-1 text-xs font-mono text-[#1B2430]">{p.phone}</span>
                      <a href={`tel:+${p.wa}`} className="p-1.5 rounded-md bg-[#2563EB22] text-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-colors" title={`Call ${p.name}`}>
                        <Phone size={14} />
                      </a>
                      <a href={`https://wa.me/${p.wa}`} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-md bg-[#15926A22] text-[#15926A] hover:bg-[#15926A] hover:text-white transition-colors" title={`WhatsApp ${p.name}`}>
                        <MessageCircle size={14} />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------
   New-phone code — the switch, and the phones already trusted.

   A password on its own means anybody holding it can open the shop's stock and
   takings from any phone anywhere. Switched on, this asks for a 6-digit emailed
   code the first time an account is used on a phone it has not been used on
   before. Ten minutes, five wrong tries, and — chosen deliberately — no
   override, because an override is the first thing somebody who has taken a
   password goes looking for.

   That last part is why this screen is mostly a warning. On this shop, most
   accounts were created from a name, so their address was invented and has no
   inbox behind it: no code can ever arrive. Switching the policy on for
   everybody would lock those people out at the counter, permanently. So:

     - only an account whose address has PROVED it can receive a code is ever
       challenged. The rest carry on with a password, because the alternative is
       not "safer", it is "nobody gets in, ever";
     - the switch cannot be turned on until a code has actually been received on
       this phone and typed back. The database refuses otherwise, so a hopeful
       tap cannot lock the admin out of their own shop;
     - the numbers are on screen before the switch, not after.
--------------------------------------------------------- */
/* ---- SIGN IN WITH A CODE INSTEAD OF A PASSWORD ----

   Not a second lock on top of the password — a second door beside it. At the
   login screen, once an email is typed, "Email me a code" appears next to Log In,
   and a 6-digit code signs the person in with no password at all.

   Why it is worth having: the password is the part that actually goes missing.
   It gets forgotten over a weekend, written on a note by the till, or told to
   somebody who later leaves. A code lives for ten minutes in one inbox.

   Why it ships off: the button is a promise that an email will arrive. Until the
   shop has watched one arrive, that promise is a person standing at the counter
   tapping a button and getting nothing — so the switch is behind a real code
   landing on the admin's own address. */

/* ---------------------------------------------------------
   YOUR OWN ADDRESS — the loose end behind all three cards below.

   Most accounts here were made from a name, so their address is one the app
   invented (see toLoginEmail): josphat.kamau@bypassshop.co, with no inbox
   anywhere behind it. That is why every card under this one has a line saying
   it cannot be used on this account, and why the new-phone code deliberately
   skips such accounts rather than locking them out.

   Only the person themselves can fix it, so this is where it is fixed. It sits
   ABOVE the three cards it unblocks, because reading "you need a real address"
   three times and finding nowhere to put one is the current experience.

   The change is not made here. Supabase emails a confirmation link to the new
   address and the change happens when that link is opened — which is exactly
   right: an address can never be set to one the person cannot actually read. */
function MyEmailCard({ email }) {
  const invented = isInventedEmail(email);
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // {ok, text}

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const to = await changeMyEmail(next);
      setMsg({
        ok: true,
        text: `A confirmation link has been sent to ${to}. Open it from that inbox and the change is done. Nothing changes until you do.`,
      });
      setNext("");
      setOpen(false);
    } catch (e) {
      setMsg({ ok: false, text: e.message || "Couldn't change the address." });
    } finally { setBusy(false); }
  };

  return (
    <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
      <div className="flex items-center gap-2 mb-3">
        <Mail size={15} className="text-[#2563EB]" />
        <div className="text-sm font-bold uppercase tracking-wide">Your Email Address</div>
        {invented ? (
          <span className="ml-auto text-[10px] font-bold uppercase tracking-wide bg-[#FBEAE8] text-[#DC3B2E] rounded px-1.5 py-0.5">
            Can't receive mail
          </span>
        ) : (
          <span className="ml-auto text-[10px] font-bold uppercase tracking-wide bg-[#E6F6EF] text-[#15926A] rounded px-1.5 py-0.5">
            Real address
          </span>
        )}
      </div>

      <div className="font-mono text-sm text-[#1B2430] bg-[#EEF2F6] border border-[#DEE3E9] rounded-md px-3 py-2 break-all">
        {email || "—"}
      </div>

      {invented ? (
        /* Said in full, once, because every consequence of it is invisible until
           the day it matters — and on that day the person is locked out. */
        <div className="mt-3 text-xs text-[#7A5A00] bg-[#FFF7E6] border border-[#E0A100] rounded-md p-3 leading-relaxed">
          <span className="font-bold">Nothing can be sent to this address.</span> It
          was made up from your name when the account was created, and there is no
          inbox behind it. So today:
          <ul className="list-disc list-inside mt-1.5 space-y-0.5">
            <li>If you forget your password, it cannot be reset.</li>
            <li>You cannot be emailed a code to sign in with.</li>
            <li>Your account cannot be protected on a new phone.</li>
          </ul>
          <span className="block mt-1.5">
            Put a real address on it — your own Gmail is fine — and all three start
            working.
          </span>
        </div>
      ) : (
        <p className="mt-2 text-xs text-[#5A6472] leading-relaxed">
          Mail can reach this address, so your password can be reset, you can be
          sent a code to sign in with, and your account can be protected on a new
          phone.
        </p>
      )}

      {msg && (
        <div
          className={`mt-3 rounded-md p-2.5 text-xs flex items-start gap-2 ${
            msg.ok
              ? "bg-[#E6F6EF] border border-[#15926A] text-[#15926A]"
              : "bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E]"
          }`}
        >
          {msg.ok ? <Check size={13} className="mt-0.5 shrink-0" /> : <AlertTriangle size={13} className="mt-0.5 shrink-0" />}
          <span className="leading-relaxed">{msg.text}</span>
        </div>
      )}

      {open ? (
        <div className="mt-3 space-y-2">
          <Field label="A real email address you can open">
            <input
              value={next}
              onChange={(e) => setNext(e.target.value)}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@gmail.com"
              className={inputCls}
            />
          </Field>
          {/* The one consequence somebody would otherwise discover at the login
              screen tomorrow morning. */}
          <p className="text-[11px] text-[#7A5A00] bg-[#FFF7E6] border border-[#E0A100] rounded-md p-2.5 leading-relaxed">
            <span className="font-bold">From then on you sign in with this address,
            not your name.</span> Your password does not change.
          </p>
          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={busy || !next.trim()}
              className="flex-1 bg-[#2563EB] text-white font-semibold rounded-md py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Mail size={15} />}
              {busy ? "Sending…" : "Send the confirmation link"}
            </button>
            <button
              onClick={() => { setOpen(false); setMsg(null); }}
              className="border border-[#DEE3E9] rounded-md px-3 text-sm font-semibold text-[#5A6472] hover:bg-[#EEF2F6]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => { setOpen(true); setMsg(null); }}
          className={`mt-3 w-full rounded-md py-2.5 text-sm font-semibold flex items-center justify-center gap-2 ${
            invented
              ? "bg-[#2563EB] text-white"
              : "border border-[#DEE3E9] text-[#5A6472] hover:bg-[#EEF2F6]"
          }`}
        >
          <Mail size={15} /> {invented ? "Put a real address on this account" : "Change it"}
        </button>
      )}
    </div>
  );
}

function OtpLoginCard({ email, user, admin }) {
  const [on, setOn] = useState(null);      // null = still reading
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);    // {ok, text}
  const [testing, setTesting] = useState(false);
  const [code, setCode] = useState("");
  const [proved, setProved] = useState(false);

  const load = async () => setOn(await otpLoginAvailable());
  useEffect(() => { load(); }, []);

  const sendTest = async () => {
    setMsg(null);
    if (!String(email || "").includes("@") || /@bypassshop\.co$/i.test(String(email))) {
      setMsg({
        ok: false,
        text: "This account's address was invented from a name, so nothing can be sent to it. Sign in with a real email address to test this.",
      });
      return;
    }
    setBusy(true);
    try {
      const res = await startOtpLogin(email, user || "");
      if (res.setup) {
        /* The sender is not configured. Say what to do about it, because this is
           the one wall between the shop and having the feature at all. */
        setMsg({ ok: false, text: res.error || "Codes can't be emailed yet." });
        return;
      }
      setTesting(true);
      setCode("");
      setMsg({ ok: true, text: `Code sent to ${email}. It works for 10 minutes.` });
    } catch (e) {
      setMsg({ ok: false, text: e.message || "The code could not be sent." });
    } finally {
      setBusy(false);
    }
  };

  /* Checked, not swapped for a session. The admin is already signed in — the only
     question being asked is whether the email arrived, and typing the code back
     is the answer. It also records the address as reachable, which is what the
     switch below is waiting for. */
  const confirmTest = async () => {
    setMsg(null);
    if (code.trim().length !== 6) { setMsg({ ok: false, text: "The code is 6 digits." }); return; }
    setBusy(true);
    try {
      const ok = await checkEmailCode(email, code);
      if (!ok) {
        setMsg({ ok: false, text: "That code is wrong or has expired. Send a new one." });
        return;
      }
      setTesting(false);
      setCode("");
      setProved(true);
      setMsg({ ok: true, text: "The email arrived and the code was right. You can switch this on." });
    } catch (e) {
      setMsg({ ok: false, text: e.message || "The code could not be checked." });
    } finally {
      setBusy(false);
    }
  };

  const flip = async (next) => {
    setMsg(null);
    setBusy(true);
    try {
      await setOtpLogin(next, email, user || "");
      setMsg({
        ok: true,
        text: next
          ? "On. Anyone with a real email address can now sign in with a code instead of their password."
          : "Off. The login screen asks for a password only.",
      });
      await load();
    } catch (e) {
      // The database raises the real reason in words, and it is the useful part.
      setMsg({ ok: false, text: e.message || "The switch could not be changed." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
      <div className="text-sm font-bold uppercase tracking-wide mb-1 flex items-center gap-2">
        <Mail size={15} className="text-[#2563EB]" /> Log In With A Code
        <span
          className={`ml-auto text-[10px] font-bold uppercase rounded px-1.5 py-0.5 ${
            on ? "bg-[#15926A22] text-[#15926A]" : "bg-[#EEF2F6] text-[#5A6472]"
          }`}
        >
          {on === null ? "…" : on ? "On" : "Off"}
        </span>
      </div>
      <p className="text-xs text-[#5A6472] mb-3 leading-relaxed">
        Switched on, the login screen offers a choice once an email is typed:
        use your password, or be emailed a 6-digit code that signs you in on its
        own. Everybody gets the choice, admin included. The code works once and
        dies after ten minutes.
      </p>

      {!admin ? (
        <p className="text-[11px] text-[#5A6472] leading-relaxed flex items-start gap-1.5">
          <Lock size={13} className="mt-0.5 shrink-0" />
          Only an admin can switch this on or off for the shop.
        </p>
      ) : (
        <div className="border-t border-[#DEE3E9] pt-3">
          {/* ---- prove an email actually arrives ---- */}
          {!testing ? (
            <button
              onClick={sendTest}
              disabled={busy}
              className="w-full border border-[#2563EB] text-[#2563EB] text-xs font-bold uppercase tracking-wide rounded-md py-2.5 mb-2 hover:bg-[#2563EB] hover:text-white transition-colors disabled:opacity-50"
            >
              {busy ? "Sending…" : proved || on ? "Send myself another test code" : "Send myself a test code"}
            </button>
          ) : (
            <div className="bg-[#F8FAFC] border border-[#DEE3E9] rounded-md p-3 mb-2">
              <Field label={`The 6 digits sent to ${email}`}>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="123456"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  className={inputCls + " text-center text-lg font-mono tracking-[0.4em]"}
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => { setTesting(false); setCode(""); setMsg(null); }}
                  className="border border-[#DEE3E9] rounded-md py-2.5 text-xs font-bold uppercase tracking-wide text-[#5A6472]"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmTest}
                  disabled={busy || code.length !== 6}
                  className="bg-[#2563EB] text-white rounded-md py-2.5 text-xs font-bold uppercase tracking-wide disabled:opacity-50"
                >
                  {busy ? "Checking…" : "Confirm"}
                </button>
              </div>
            </div>
          )}

          {msg && (
            <div className={`text-xs mb-2 flex items-start gap-1.5 leading-relaxed ${msg.ok ? "text-[#15926A]" : "text-[#DC3B2E]"}`}>
              {msg.ok ? <Check size={13} className="mt-0.5 shrink-0" /> : <AlertTriangle size={13} className="mt-0.5 shrink-0" />}
              {msg.text}
            </div>
          )}

          <button
            onClick={() => flip(!on)}
            disabled={busy || on === null}
            className={`w-full text-white text-sm font-bold uppercase tracking-wide rounded-md py-2.5 disabled:opacity-50 ${
              on ? "bg-[#DC3B2E]" : "bg-[#15926A]"
            }`}
          >
            {on ? "Switch it off" : "Switch it on for the shop"}
          </button>

          {!on && (
            <p className="text-[11px] text-[#5A6472] mt-2 leading-relaxed flex items-start gap-1.5">
              <AlertTriangle size={13} className="text-[#B45309] mt-0.5 shrink-0" />
              Send yourself a test code first and type it back. Turning this on
              before an email has actually arrived puts a button on the login
              screen that does nothing — which is worse than not offering it,
              because the person tapping it thinks they are waiting.
            </p>
          )}

          {/* Unlike the new-phone code, this one is safe to switch on freely: it
              ADDS a way in. Nobody loses the password they already use, so
              nothing here can shut the counter. Worth saying, because the card
              above warns hard about exactly that. */}
          <p className="text-[11px] text-[#5A6472] mt-2 leading-relaxed">
            This never locks anybody out — the password keeps working either way.
            It only offers a second way in for whoever has a real email address.
          </p>
        </div>
      )}
    </div>
  );
}

function DeviceOtpCard({ email, user, admin }) {
  const [status, setStatus] = useState(null);
  const [devices, setDevices] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);   // {ok, text}
  const [testing, setTesting] = useState(false);
  const [code, setCode] = useState("");
  const now = Date.now();

  const device = getDeviceId();
  /* A role login shares an address with everyone else using that role, and the
     address is invented. It can be proved and trusted like any other, but it is
     worth saying that the phone gets trusted for the role, not for the person. */
  const thisTrusted = devices.some((d) => d.device_id === device);

  const load = async () => {
    try {
      const [s, d] = await Promise.all([
        deviceOtpStatus().catch(() => null),
        myDevices().catch(() => []),
      ]);
      if (s) setStatus(s);
      setDevices(d || []);
    } catch {
      /* leave the card showing what it already had rather than blanking it */
    }
  };

  useEffect(() => { load(); }, []);

  /* Send a code to my own address and type it back. This is the only way the
     first address and the first phone get onto the lists, so it is the gate the
     switch sits behind. */
  const sendTest = async () => {
    setMsg(null);
    if (!String(email || "").includes("@")) {
      setMsg({ ok: false, text: "This account has no email address to send to." });
      return;
    }
    setBusy(true);
    try {
      const res = await sendLoginCode(email, user || "");
      if (res.setup) {
        setMsg({
          ok: false,
          text:
            (res.error || "Codes can't be emailed yet.") +
            " Until a code can actually arrive, leave this switched off — turning it on would lock the shop out.",
        });
        return;
      }
      setTesting(true);
      setCode("");
      setMsg({ ok: true, text: `Code sent to ${email}. It works for 10 minutes.` });
    } catch (e) {
      setMsg({ ok: false, text: e.message || "The code could not be sent." });
    } finally {
      setBusy(false);
    }
  };

  const confirmTest = async () => {
    setMsg(null);
    if (code.trim().length !== 6) { setMsg({ ok: false, text: "The code is 6 digits." }); return; }
    setBusy(true);
    try {
      const ok = await verifyLoginCode(email, code, device, thisDeviceLabel());
      if (!ok) {
        setMsg({ ok: false, text: "That code is wrong or has expired. Send a new one." });
        return;
      }
      setTesting(false);
      setCode("");
      setMsg({
        ok: true,
        text: "Code received and this phone is now trusted. You can switch the policy on.",
      });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: e.message || "The code could not be checked." });
    } finally {
      setBusy(false);
    }
  };

  const flip = async (on) => {
    setMsg(null);
    setBusy(true);
    try {
      await setDeviceOtp(on, email, device, user || "");
      setMsg({
        ok: true,
        text: on
          ? "On. An account whose address has been proved now needs a code on a phone it hasn't been used on."
          : "Off. A password alone opens the shop from any phone again.",
      });
      await load();
    } catch (e) {
      // The database raises the real reason, in words, and it matters — it is
      // the difference between "not set up yet" and "this would lock you out".
      setMsg({ ok: false, text: e.message || "The switch could not be changed." });
    } finally {
      setBusy(false);
    }
  };

  const drop = async (id) => {
    setBusy(true);
    try {
      await forgetDevice(id);
      await load();
      setMsg({
        ok: true,
        text: id === device
          ? "This phone was removed. You'll need a code the next time you sign in on it."
          : "That phone was removed. It needs a code next time.",
      });
    } catch (e) {
      setMsg({ ok: false, text: e.message || "That phone could not be removed." });
    } finally {
      setBusy(false);
    }
  };

  const on = !!status?.enabled;
  const protectedCount = Number(status?.protected) || 0;
  const noInbox = Number(status?.no_inbox) || 0;
  const accounts = Number(status?.accounts) || 0;

  return (
    <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
      <div className="text-sm font-bold uppercase tracking-wide mb-1 flex items-center gap-2">
        <Smartphone size={15} className="text-[#2563EB]" /> Code On A New Phone
        <span
          className={`ml-auto text-[10px] font-bold uppercase rounded px-1.5 py-0.5 ${
            on ? "bg-[#15926A22] text-[#15926A]" : "bg-[#EEF2F6] text-[#5A6472]"
          }`}
        >
          {on ? "On" : "Off"}
        </span>
      </div>
      <p className="text-xs text-[#5A6472] mb-3 leading-relaxed">
        A password on its own opens this shop from any phone in the world. Switched
        on, the first use of an account on a phone it hasn&apos;t been used on needs a
        6-digit code emailed to that account. Ten minutes, five wrong tries, and
        no way past it.
      </p>

      {/* ---- the phones on my own account ---- */}
      <div className="mb-3">
        <div className="text-[11px] font-bold uppercase tracking-wide text-[#5A6472] mb-1.5">
          Phones this account is trusted on
        </div>
        {devices.length === 0 ? (
          <div className="text-xs text-[#5A6472] bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-2.5 leading-relaxed">
            None yet. Nothing is wrong — no phone has ever needed a code, because
            the policy has never been on.
          </div>
        ) : (
          <div className="space-y-1.5">
            {devices.map((d) => (
              <div
                key={d.device_id}
                className="flex items-center gap-2.5 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-2.5"
              >
                <Smartphone size={14} className="text-[#5A6472] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold truncate">
                    {d.label || "Unknown phone"}
                    {d.device_id === device && (
                      <span className="ml-1.5 text-[10px] font-bold uppercase text-[#2563EB]">This one</span>
                    )}
                  </div>
                  <div className="text-[10px] text-[#5A6472]">
                    Last used {agoText(d.last_seen, now) || "—"}
                  </div>
                </div>
                <button
                  onClick={() => drop(d.device_id)}
                  disabled={busy}
                  className="text-[10px] font-bold uppercase text-[#DC3B2E] hover:underline shrink-0 disabled:opacity-50"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {!admin ? (
        <p className="text-[11px] text-[#5A6472] leading-relaxed flex items-start gap-1.5">
          <Lock size={13} className="mt-0.5 shrink-0" />
          Only an admin can switch this on or off for the shop. You can still
          remove a phone above if one of them isn&apos;t yours any more.
        </p>
      ) : (
        <>
          {/* ---- the blast radius, before the switch and not after ---- */}
          <div className="border-t border-[#DEE3E9] pt-3">
            <div className="grid grid-cols-3 gap-2 mb-3">
              {[
                { n: accounts, label: "Accounts", tone: "text-[#1B2430]" },
                { n: protectedCount, label: "Can get a code", tone: "text-[#15926A]" },
                { n: noInbox, label: "No inbox ever", tone: "text-[#B45309]" },
              ].map((b) => (
                <div key={b.label} className="bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-2 text-center">
                  <div className={`text-lg font-extrabold leading-none ${b.tone}`}>{b.n}</div>
                  <div className="text-[10px] text-[#5A6472] mt-1 leading-tight">{b.label}</div>
                </div>
              ))}
            </div>

            {/* The thing an admin must read before touching the switch. It sits
                on this screen rather than in a manual nobody opens, because the
                consequence of getting it wrong is staff locked out mid-shift. */}
            {noInbox > 0 && (
              <div className="bg-[#FEF6E7] border border-[#E0A93B] rounded-md p-2.5 text-[11px] text-[#6B5417] leading-relaxed mb-3">
                <span className="font-bold">{noInbox} of {accounts} accounts can never receive a code.</span>{" "}
                They were created from a name, so the address on them
                (<span className="font-mono">…@bypassshop.co</span>) has no inbox
                behind it. Those accounts are left alone by this policy and keep
                working on a password — locking them out would not make the shop
                safer, it would just shut the counter. To bring one under the
                policy, that person signs in and proves a real email address.
              </div>
            )}

            {/* ---- prove a code actually arrives ---- */}
            {!testing ? (
              <button
                onClick={sendTest}
                disabled={busy}
                className="w-full border border-[#2563EB] text-[#2563EB] text-xs font-bold uppercase tracking-wide rounded-md py-2.5 mb-2 hover:bg-[#2563EB] hover:text-white transition-colors disabled:opacity-50"
              >
                {busy ? "Sending…" : thisTrusted ? "Send myself another test code" : "Send myself a test code"}
              </button>
            ) : (
              <div className="bg-[#F8FAFC] border border-[#DEE3E9] rounded-md p-3 mb-2">
                <Field label={`The 6 digits sent to ${email}`}>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    className={inputCls + " text-center text-lg font-mono tracking-[0.4em]"}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => { setTesting(false); setCode(""); setMsg(null); }}
                    className="border border-[#DEE3E9] rounded-md py-2.5 text-xs font-bold uppercase tracking-wide text-[#5A6472]"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmTest}
                    disabled={busy || code.length !== 6}
                    className="bg-[#2563EB] text-white rounded-md py-2.5 text-xs font-bold uppercase tracking-wide disabled:opacity-50"
                  >
                    {busy ? "Checking…" : "Confirm"}
                  </button>
                </div>
              </div>
            )}

            {msg && (
              <div className={`text-xs mb-2 flex items-start gap-1.5 leading-relaxed ${msg.ok ? "text-[#15926A]" : "text-[#DC3B2E]"}`}>
                {msg.ok ? <Check size={13} className="mt-0.5 shrink-0" /> : <AlertTriangle size={13} className="mt-0.5 shrink-0" />}
                {msg.text}
              </div>
            )}

            {/* ---- the switch ---- */}
            <button
              onClick={() => flip(!on)}
              disabled={busy || (!on && !thisTrusted)}
              className={`w-full text-white text-sm font-bold uppercase tracking-wide rounded-md py-2.5 disabled:opacity-50 ${
                on ? "bg-[#DC3B2E]" : "bg-[#15926A]"
              }`}
            >
              {on ? "Switch it off" : "Switch it on for the shop"}
            </button>

            {!on && !thisTrusted && (
              <p className="text-[11px] text-[#5A6472] mt-2 leading-relaxed flex items-start gap-1.5">
                <AlertTriangle size={13} className="text-[#B45309] mt-0.5 shrink-0" />
                Send yourself a test code first. Until a code has actually arrived
                on this phone, switching this on would lock you out of your own
                shop the moment you signed out — and there is nobody to let you
                back in.
              </p>
            )}
            {on && (
              <p className="text-[11px] text-[#5A6472] mt-2 leading-relaxed">
                Applies to the {protectedCount} account{protectedCount === 1 ? "" : "s"} that
                can receive a code. As more staff prove a real address, more of the
                shop is covered on its own — nothing has to be switched again.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------
   WHO CAN BE SENT A CODE  (admin only)

   The card above this one says "19 of 24 accounts can never receive a code".
   A number is not something anybody can act on. This says which.

   It reads public.staff_reachability() — admin-only and read-only inside the
   database, so a staff phone gets no rows at all rather than a hidden button.
   And there is nothing to press on a row, on purpose: an admin CANNOT put a real
   address on somebody else's login from here, and shouldn't be able to. An
   address is a way in; whoever can set yours can take your account. So the one
   thing this offers is the sentence to send that person, because the fix is
   theirs to do — Settings → My Email Address, on their own phone.
--------------------------------------------------------- */
function ReachabilityCard({ admin }) {
  const [rows, setRows] = useState(null);      // null = not loaded yet
  const [setup, setSetup] = useState(null);
  const [lastErr, setLastErr] = useState(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!admin) return;
    let alive = true;
    (async () => {
      try {
        const r = await staffReachability();
        if (alive) { setRows(r); setSetup(null); }
      } catch (e) {
        if (!alive) return;
        // A missing function here is "the setup file hasn't been pasted", not a
        // fault — and it must not be shown as a red error on the admin's own
        // Settings screen the way it was.
        setLastErr(e);
        setSetup(setupFor(e, "staff_reachability"));
        setRows([]);
      }
    })();
    return () => { alive = false; };
  }, [admin]);

  if (!admin) return null;

  if (setup) {
    return (
      <div className="mb-4">
        <SetupNotice step={setup} admin={admin} error={lastErr} />
      </div>
    );
  }

  const stuck = (rows || []).filter((r) => !r.reachable);
  const fine = (rows || []).filter((r) => r.reachable);
  const shown = open ? [...stuck, ...fine] : stuck.slice(0, 6);

  const ADVICE =
    "Your login on the shop system uses an address we made up, so no email can " +
    "reach it. That means your password can't be reset and you can't be emailed " +
    "a code. Please open the app, go to Settings, and under \"My Email Address\" " +
    "put in your real one (a Gmail is fine). You'll get a link on that address — " +
    "open it, and from then on you sign in with the address instead of your name. " +
    "Your password does not change.";

  const copyAdvice = () => {
    try {
      navigator.clipboard.writeText(ADVICE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* nothing to do — the words are on the screen to read out */ }
  };

  return (
    <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
      <div className="text-sm font-bold uppercase tracking-wide mb-1 flex items-center gap-2">
        <Mail size={15} className="text-[#2563EB]" /> Who Can Be Sent A Code
        {rows && (
          <span className="ml-auto text-[10px] font-bold uppercase rounded px-1.5 py-0.5 bg-[#EEF2F6] text-[#5A6472]">
            {fine.length}/{rows.length} reachable
          </span>
        )}
      </div>
      <p className="text-xs text-[#5A6472] mb-3 leading-relaxed">
        Every account on this shop, and whether an email could actually arrive at
        it. Nothing here can be changed from this screen — an address is a way
        into an account, so only the person themselves can set their own.
      </p>

      {rows === null ? (
        <div className="text-xs text-[#5A6472] flex items-center gap-2">
          <Loader2 size={13} className="animate-spin" /> Reading the accounts…
        </div>
      ) : rows.length === 0 ? (
        <div className="text-xs text-[#5A6472] bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-2.5">
          No accounts came back.
        </div>
      ) : (
        <>
          {stuck.length === 0 ? (
            <div className="text-xs text-[#15926A] bg-[#15926A11] border border-[#15926A55] rounded-md p-2.5 leading-relaxed flex items-start gap-1.5">
              <CheckCircle2 size={13} className="mt-0.5 shrink-0" />
              Every account has an address a code can reach. The new-phone code can
              be switched on above and it will cover the whole shop.
            </div>
          ) : (
            <div className="bg-[#FEF6E7] border border-[#E0A93B] rounded-md p-2.5 text-[11px] text-[#6B5417] leading-relaxed mb-3">
              <span className="font-bold">
                {stuck.length} account{stuck.length === 1 ? "" : "s"} cannot be sent
                anything.
              </span>{" "}
              Their address ends <span className="font-mono">@bypassshop.co</span>,
              which has never had an inbox. Until that changes, those people cannot
              reset a forgotten password and cannot be protected on a new phone.
              They still sign in normally on a password — the policy above leaves
              them alone rather than shutting them out.
            </div>
          )}

          <div className="space-y-1.5">
            {shown.map((r) => (
              <div
                key={r.id}
                className="flex items-start gap-2.5 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-2.5"
              >
                {r.reachable
                  ? <UserCheck size={14} className="text-[#15926A] shrink-0 mt-0.5" />
                  : <UserX size={14} className="text-[#B45309] shrink-0 mt-0.5" />}
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold truncate">{r.name || "—"}</div>
                  <div className="text-[10px] text-[#5A6472] font-mono truncate">
                    {r.email || "no address at all"}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  {r.reachable ? (
                    <span
                      className={`text-[9px] font-bold uppercase rounded px-1.5 py-0.5 ${
                        r.proved
                          ? "bg-[#15926A22] text-[#15926A]"
                          : "bg-[#EEF2F6] text-[#5A6472] border border-[#DEE3E9]"
                      }`}
                    >
                      {/* "Real" and "proved" are different facts. A gmail address
                          can receive a code; only actually typing one back proves
                          the person reads that inbox, and the switch above needs
                          the second, not the first. */}
                      {r.proved ? "Code proved" : "Not tried yet"}
                    </span>
                  ) : (
                    <span className="text-[9px] font-bold uppercase rounded px-1.5 py-0.5 bg-[#E0A93B33] text-[#B45309]">
                      No inbox
                    </span>
                  )}
                  {Number(r.devices) > 0 && (
                    <span className="text-[9px] text-[#5A6472]">
                      {r.devices} phone{Number(r.devices) === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {(stuck.length > 6 || fine.length > 0) && (
            <button
              onClick={() => setOpen((v) => !v)}
              className="mt-2 w-full text-[11px] font-bold uppercase tracking-wide text-[#2563EB] flex items-center justify-center gap-1 py-1.5"
            >
              {open
                ? "Show fewer"
                : `Show all ${rows.length} accounts`}
              <ChevronDown size={12} className={open ? "rotate-180" : ""} />
            </button>
          )}

          {stuck.length > 0 && (
            <div className="border-t border-[#DEE3E9] mt-3 pt-3">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#5A6472] mb-1.5">
                What to send them
              </div>
              <p className="text-[11px] text-[#5A6472] leading-relaxed bg-[#F8FAFC] border border-[#DEE3E9] rounded-md p-2.5">
                {ADVICE}
              </p>
              <button
                onClick={copyAdvice}
                className="mt-2 w-full border border-[#2563EB] text-[#2563EB] text-xs font-bold uppercase tracking-wide rounded-md py-2 hover:bg-[#2563EB] hover:text-white transition-colors flex items-center justify-center gap-1.5"
              >
                {copied ? <Check size={13} /> : <MessageCircle size={13} />}
                {copied ? "Copied" : "Copy this message"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* Role Passwords — the admin's control panel for the 4 shared logins.
   Each role starts on "<role>123"; the admin can set anything else here.
   The change runs on a throwaway Supabase client, so the admin stays
   signed in as themselves. */
function RolePasswordsCard({ admin }) {
  const [openKey, setOpenKey] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // {ok, text}

  if (!admin) return null;

  const open = (key) => {
    setOpenKey(openKey === key ? "" : key);
    setCurrent(""); setNext(""); setConfirm(""); setMsg(null);
  };

  const save = async (role) => {
    setMsg(null);
    if (!current) { setMsg({ ok: false, text: "Enter the current password for this role." }); return; }
    if (next.length < 6) { setMsg({ ok: false, text: "The new password must be at least 6 characters." }); return; }
    if (next !== confirm) { setMsg({ ok: false, text: "The two new passwords don't match." }); return; }
    setBusy(true);
    try {
      await changeRolePassword(role, current, next);
      setMsg({ ok: true, text: `${role.label} password changed. Tell the team the new one.` });
      setCurrent(""); setNext(""); setConfirm("");
    } catch (e) {
      setMsg({ ok: false, text: e.message || "Could not change the password." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
      <div className="text-sm font-bold uppercase tracking-wide mb-1 flex items-center gap-2">
        <Lock size={15} className="text-[#2563EB]" /> Role Passwords
      </div>
      <p className="text-xs text-[#5A6472] mb-3 leading-relaxed">
        This shop's shared logins. Anyone who knows a role password can log in with
        it and then types their own name, so work is still stamped to the person.
        If someone forgets a password, reset it here.
      </p>

      <div className="space-y-2">
        {rolesFor(currentShopSlug()).map((r) => {
          const isOpen = openKey === r.key;
          return (
            <div key={r.key} className="border border-[#DEE3E9] rounded-md overflow-hidden">
              <button
                onClick={() => open(r.key)}
                className="w-full flex items-center gap-3 p-3 text-left hover:bg-[#EEF2F6] transition-colors"
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: r.color }} />
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-sm">{r.label}</span>
                  <span className="block text-[11px] text-[#5A6472]">
                    {/* One sentence from lib/roleAccounts.js rather than "Default: x"
                        built here, because for a login whose password the owner chose
                        there is no x — and printing an empty space after "Default:"
                        reads as a blank password. */}
                    {rolePasswordHint(r.key)}
                  </span>
                </span>
                <ChevronRight size={16} className={`text-[#5A6472] shrink-0 transition-transform ${isOpen ? "rotate-90" : ""}`} />
              </button>

              {isOpen && (
                <div className="border-t border-[#DEE3E9] p-3 bg-[#F8FAFC]">
                  <Field label={`Current ${r.label} password`}>
                    <input
                      type="password"
                      value={current}
                      onChange={(e) => setCurrent(e.target.value)}
                      placeholder={defaultRolePassword(r.key) || "••••••••"}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="New password (6+ characters)">
                    <input
                      type="password"
                      value={next}
                      onChange={(e) => setNext(e.target.value)}
                      placeholder="••••••••"
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Type the new password again">
                    <input
                      type="password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      placeholder="••••••••"
                      className={inputCls}
                    />
                  </Field>

                  {msg && (
                    <div className={`text-xs mb-3 flex items-start gap-1.5 ${msg.ok ? "text-[#15926A]" : "text-[#DC3B2E]"}`}>
                      {msg.ok ? <Check size={13} className="mt-0.5 shrink-0" /> : <AlertTriangle size={13} className="mt-0.5 shrink-0" />}
                      {msg.text}
                    </div>
                  )}

                  <button
                    onClick={() => save(r)}
                    disabled={busy}
                    className="w-full text-white text-sm font-bold uppercase tracking-wide rounded-md py-2.5 disabled:opacity-50"
                    style={{ backgroundColor: r.color }}
                  >
                    {busy ? "Changing…" : `Change ${r.label} password`}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-[#5A6472] mt-3 flex items-start gap-1.5">
        <AlertTriangle size={13} className="text-[#B45309] mt-0.5 shrink-0" />
        A role password is shared by everyone using that role — change it whenever
        someone leaves the shop.
      </p>
    </div>
  );
}

/* ---- Categories, including the ones the shop adds itself ----
   The built-in thirteen never covered everything: boot lights, hinges, bulbs,
   headlight computers. A part with nowhere to go was getting filed under
   something it isn't, which then hid it from whoever went looking.

   Then the opposite problem arrived. Twenty-six built-in sections plus
   everything three shops added is a list nobody scrolls to the bottom of, so
   sections got created in a hurry and half of them were mistakes — one shop had
   nine whose names are unfinished sentences typed into the wrong box. Two things
   fix that and both are here now: a section can sit INSIDE another one, so the
   list is short at the top, and a section can be REMOVED when it holds nothing.

   Two levels only, and the reason is the counter. Somebody holding a bumper in
   one hand does not open three levels of menu with the other. */
function CategoriesCard({ categories, admin, user, onChanged }) {
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  // Whether the person has typed a code themselves. Until they do, it follows
  // the name they're typing — but it must stop the moment they take it over.
  const [keyEdited, setKeyEdited] = useState(false);
  const [shelf, setShelf] = useState("");
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [inside, setInside] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  /* Which parents are open, which row has its controls showing, and which one
     has been asked to confirm a removal. Nothing is expanded to begin with —
     the short list is the point of the whole thing. */
  const [openKeys, setOpenKeys] = useState(() => new Set());
  const [acting, setActing] = useState("");
  const [confirming, setConfirming] = useState("");
  const [rowBusy, setRowBusy] = useState("");
  const [rowErr, setRowErr] = useState("");

  const taken = categories.map((c) => c.key);
  const autoKey = suggestCategoryKey(label, taken);
  const finalKey = (keyEdited ? key : autoKey).toUpperCase();
  const clash = finalKey.length === 3 && taken.includes(finalKey);
  const nameClash = categories.some(
    (c) => c.label.trim().toLowerCase() === label.trim().toLowerCase()
  );

  const open = (parentKey = "") => {
    setAdding(true);
    setLabel(""); setKey(""); setKeyEdited(false);
    setShelf(suggestShelf(categories));
    setColor(CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length]);
    setInside(parentKey);
    setErr(""); setOk("");
  };

  const save = async () => {
    if (!label.trim()) { setErr("Give the section a name."); return; }
    if (finalKey.length !== 3) { setErr("The code must be exactly 3 letters."); return; }
    if (clash) { setErr(`The code ${finalKey} is already used by another section.`); return; }
    setBusy(true); setErr("");
    try {
      await api.addPartCategory(
        { key: finalKey, label: label.trim(), shelf: shelf.trim(), color, parent: inside || null },
        user
      );
      const home = inside ? ` inside ${byKey.get(inside)?.label || inside}` : "";
      setOk(`${label.trim()} added${home} — parts filed here will be coded ${finalKey}-…`);
      if (inside) setOpenKeys((prev) => new Set(prev).add(inside));
      setAdding(false);
      onChanged?.();
    } catch (e) {
      setErr(e.message || String(e));
    } finally {
      setBusy(false);
    }
  };

  /* ---- the tree ----
     A section that already holds others cannot itself be put inside one, which is
     the two-level rule, and it is checked here as well as in the database so the
     screen never offers a move it would then refuse. */
  const byKey = new Map(categories.map((c) => [c.key, c]));
  const tree = categoryTree(categories);
  const parents = topLevel(categories);
  const canMove = (c) => childrenOf(categories, c.key).length === 0;
  const targetsFor = (c) => parents.filter((p) => p.key !== c.key);

  const toggle = (k) =>
    setOpenKeys((prev) => {
      const next = new Set(prev);
      next.has(k) ? next.delete(k) : next.add(k);
      return next;
    });

  const move = async (c, to) => {
    setRowBusy(c.key); setRowErr(""); setOk("");
    try {
      await api.setCategoryParent(c, to || null, user);
      setOk(
        to
          ? `${c.label} is now inside ${byKey.get(to)?.label || to}.`
          : `${c.label} is back at the top of the list.`
      );
      if (to) setOpenKeys((prev) => new Set(prev).add(to));
      setActing("");
      onChanged?.();
    } catch (e) {
      // The database's own sentence, unchanged: it knows exactly which rule was hit.
      setRowErr(e.message || String(e));
    } finally {
      setRowBusy("");
    }
  };

  /* Removing one. The two refusals — it holds other sections, or real stock is
     still filed under it — come back from the database as a sentence naming what
     is in the way, and that sentence is shown as it is. "It cannot be deleted"
     would send somebody through the whole catalogue looking for the reason. */
  const remove = async (c) => {
    setRowBusy(c.key); setRowErr(""); setOk("");
    try {
      const msg = await api.deletePartCategory(c.key);
      setOk(msg);
      setConfirming(""); setActing("");
      onChanged?.();
    } catch (e) {
      setRowErr(e.message || String(e));
      setConfirming("");
    } finally {
      setRowBusy("");
    }
  };

  const custom = categories.filter((c) => c.custom);
  const inCount = categories.filter((c) => c.parent).length;

  return (
    <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="text-sm font-bold uppercase tracking-wide">Categories</div>
        {admin && !adding && (
          <button
            onClick={() => open("")}
            className="text-xs font-bold uppercase tracking-wide text-[#2563EB] border border-[#DEE3E9] rounded-md px-3 py-1.5 flex items-center gap-1.5 hover:border-[#2563EB]"
          >
            <Plus size={13} /> Add a category
          </button>
        )}
      </div>

      {ok && (
        <div className="text-xs bg-[#E6F6EF] border border-[#15926A] text-[#15926A] rounded-md p-2.5 mb-3 flex items-start gap-1.5">
          <Check size={13} className="mt-0.5 shrink-0" /> {ok}
        </div>
      )}

      {adding && (
        <div className="border border-[#DEE3E9] rounded-md p-3 mb-3 bg-[#EEF2F6]">
          <p className="text-xs text-[#5A6472] mb-3 leading-relaxed">
            Anything the shop stocks that doesn’t fit the sections above — boot lights,
            hinges, bulbs, headlight computers. It behaves like any other section
            afterwards: it shows up everywhere a category is chosen, and gets its own
            code prefix and shelf.
          </p>

          <Field label="What is it called?">
            <input
              value={label}
              onChange={(e) => { setLabel(e.target.value); setErr(""); }}
              placeholder="Boot Lights"
              className={inputCls}
              autoFocus
            />
          </Field>
          {nameClash && (
            <p className="text-xs text-[#DC3B2E] -mt-2 mb-3">
              There is already a section called that.
            </p>
          )}

          <div className="flex gap-3">
            <div className="flex-1">
              <Field
                label="Code prefix"
                hint="3 letters, stamped on every code this section issues. It cannot be changed later."
              >
                <input
                  value={keyEdited ? key : autoKey}
                  onChange={(e) => {
                    setKeyEdited(true);
                    setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3));
                    setErr("");
                  }}
                  placeholder="BTL"
                  maxLength={3}
                  className={inputCls + " font-mono uppercase"}
                />
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Shelf">
                <input value={shelf} onChange={(e) => setShelf(e.target.value)} placeholder="I-01" className={inputCls} />
              </Field>
            </div>
          </div>
          {clash && (
            <p className="text-xs text-[#DC3B2E] -mt-2 mb-3">
              {finalKey} is already used by{" "}
              {categories.find((c) => c.key === finalKey)?.label}.
            </p>
          )}

          <Field label="Colour">
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-md border-2 ${color === c ? "border-[#1B2430]" : "border-transparent"}`}
                  style={{ backgroundColor: c }}
                  title={c}
                  aria-label={`Colour ${c}`}
                />
              ))}
            </div>
          </Field>

          {/* Where it is LISTED, which is not where its parts are filed. A part
              always belongs to the section whose prefix is in its code, so this
              only changes what the picker looks like. */}
          <Field
            label="Inside another section?"
            hint="Leave this as its own section unless it belongs under a heading — Front Bumpers inside Bumpers, Plain inside Side Mirrors."
          >
            <select value={inside} onChange={(e) => setInside(e.target.value)} className={inputCls}>
              <option value="">Its own section, at the top</option>
              {parents.map((p) => (
                <option key={p.key} value={p.key}>
                  Inside {p.label} ({p.key})
                </option>
              ))}
            </select>
          </Field>

          {label.trim() && finalKey.length === 3 && (
            <div className="text-xs text-[#5A6472] mb-3">
              Codes will read{" "}
              <span className="font-mono text-[#2563EB]">{finalKey}-TOY-PRE-16-0042</span>
              {inside && (
                <>
                  , listed under{" "}
                  <span className="font-semibold">{byKey.get(inside)?.label || inside}</span>
                </>
              )}
            </div>
          )}

          {err && (
            <div className="text-[#DC3B2E] text-xs mb-3 flex items-start gap-1.5">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {err}
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={busy || !label.trim() || finalKey.length !== 3 || clash}
              className="flex-1 bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide text-xs rounded-md py-2.5 flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              {busy ? "Saving…" : "Add the section"}
            </button>
            <button
              onClick={() => { setAdding(false); setErr(""); }}
              className="text-xs font-bold uppercase tracking-wide text-[#5A6472] border border-[#DEE3E9] rounded-md px-3"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {rowErr && (
        <div className="text-xs bg-[#FDECEA] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-2.5 mb-3 flex items-start gap-1.5">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {rowErr}
        </div>
      )}

      <div className="border border-[#DEE3E9] rounded-md divide-y divide-[#DEE3E9]">
        {tree.map((c) => {
          const kids = c.children;
          const isOpen = openKeys.has(c.key);
          return (
            <div key={c.key}>
              <CategoryRow
                cat={c}
                kids={kids.length}
                isOpen={isOpen}
                onToggle={kids.length ? () => toggle(c.key) : null}
                admin={admin}
                acting={acting === c.key}
                onAct={() => { setActing(acting === c.key ? "" : c.key); setConfirming(""); setRowErr(""); }}
                busy={rowBusy === c.key}
                canMove={canMove(c)}
                targets={targetsFor(c)}
                onMove={(to) => move(c, to)}
                onAddInside={() => open(c.key)}
                confirming={confirming === c.key}
                onAskRemove={() => setConfirming(c.key)}
                onCancelRemove={() => setConfirming("")}
                onRemove={() => remove(c)}
              />
              {isOpen &&
                kids.map((k) => (
                  <CategoryRow
                    key={k.key}
                    cat={k}
                    inside
                    admin={admin}
                    acting={acting === k.key}
                    onAct={() => { setActing(acting === k.key ? "" : k.key); setConfirming(""); setRowErr(""); }}
                    busy={rowBusy === k.key}
                    canMove
                    targets={targetsFor(k)}
                    onMove={(to) => move(k, to)}
                    confirming={confirming === k.key}
                    onAskRemove={() => setConfirming(k.key)}
                    onCancelRemove={() => setConfirming("")}
                    onRemove={() => remove(k)}
                  />
                ))}
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-[#5A6472] mt-3 leading-relaxed">
        {custom.length > 0 && (
          <>
            {custom.length} section{custom.length !== 1 ? "s" : ""} added by the shop
            {inCount > 0 && <>, {inCount} of them tucked inside another</>}.{" "}
          </>
        )}
        A section only goes when it is empty: not while other sections sit inside it,
        and not while any part is still filed under it — their codes start with its
        prefix, so removing it would leave real stock with no section to belong to.
        Putting a section inside another changes nothing about the parts in it.
        {!admin && " Only an admin can add, move or remove one."}
      </p>
    </div>
  );
}

/* One line of the list above. Split out because it is drawn twice — once for a
   heading and once for what is inside it — and two copies of a row with a
   Remove button on it is exactly the kind of thing that drifts apart. */
function CategoryRow({
  cat, kids = 0, isOpen, onToggle, inside = false, admin,
  acting, onAct, busy, canMove, targets = [], onMove, onAddInside,
  confirming, onAskRemove, onCancelRemove, onRemove,
}) {
  return (
    <div className={inside ? "bg-[#F7F9FB]" : ""}>
      <div className={`flex items-center gap-2 px-2.5 py-2 ${inside ? "pl-8" : ""}`}>
        {onToggle ? (
          <button
            onClick={onToggle}
            className="text-[#5A6472] shrink-0"
            aria-label={isOpen ? `Close ${cat.label}` : `Open ${cat.label}`}
          >
            {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
        ) : (
          <span className="w-[14px] shrink-0" />
        )}

        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
        <span className="font-mono text-xs text-[#5A6472] shrink-0">{cat.key}</span>
        <span className="text-sm truncate">{cat.label}</span>

        {kids > 0 && (
          <span className="text-[10px] font-bold uppercase tracking-wide text-[#2563EB] shrink-0">
            {kids} inside
          </span>
        )}
        {cat.custom && (
          <span className="text-[9px] font-bold uppercase tracking-wide text-[#15926A] shrink-0">
            added
          </span>
        )}
        <span className="ml-auto text-[11px] text-[#8A929E] shrink-0">{cat.shelf}</span>

        {admin && (
          <button
            onClick={onAct}
            disabled={busy}
            className="text-[11px] font-bold uppercase tracking-wide text-[#5A6472] border border-[#DEE3E9] rounded px-2 py-1 shrink-0 disabled:opacity-40"
          >
            {busy ? <Loader2 size={12} className="animate-spin" /> : acting ? "Close" : "Change"}
          </button>
        )}
      </div>

      {admin && acting && (
        <div className={`px-2.5 pb-3 ${inside ? "pl-8" : ""} space-y-2`}>
          {canMove ? (
            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#5A6472]">
                Put it inside
              </span>
              <select
                value={cat.parent || ""}
                onChange={(e) => onMove(e.target.value)}
                disabled={busy}
                className={inputCls + " mt-1"}
              >
                <option value="">Nothing — keep it at the top</option>
                {targets.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label} ({p.key})
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="text-[11px] text-[#5A6472]">
              This one has sections inside it, so it stays at the top — a section can be
              a heading or sit under one, not both.
            </p>
          )}

          {onAddInside && (
            <button
              onClick={onAddInside}
              className="text-[11px] font-bold uppercase tracking-wide text-[#2563EB] border border-[#DEE3E9] rounded px-2 py-1 flex items-center gap-1"
            >
              <Plus size={12} /> Add a section inside {cat.label}
            </button>
          )}

          {/* Only a section the shop added itself. The built-in ones are in the
              code, not the table: "removing" one would take away the row that
              remembers where it was filed and the section itself would simply
              reappear at the top, which looks like the button not working. */}
          {cat.custom ? (
            confirming ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={onRemove}
                  disabled={busy}
                  className="text-[11px] font-bold uppercase tracking-wide bg-[#DC3B2E] text-[#F3F5F8] rounded px-2.5 py-1.5 flex items-center gap-1 disabled:opacity-40"
                >
                  <Trash2 size={12} /> Yes, remove {cat.key}
                </button>
                <button
                  onClick={onCancelRemove}
                  className="text-[11px] font-bold uppercase tracking-wide text-[#5A6472] border border-[#DEE3E9] rounded px-2.5 py-1.5"
                >
                  Keep it
                </button>
              </div>
            ) : (
              <button
                onClick={onAskRemove}
                className="text-[11px] font-bold uppercase tracking-wide text-[#DC3B2E] border border-[#DEE3E9] rounded px-2 py-1 flex items-center gap-1"
              >
                <Trash2 size={12} /> Remove this section
              </button>
            )
          ) : (
            <p className="text-[11px] text-[#8A929E]">
              Built in, so it cannot be removed — but it can be tucked inside a heading.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function SettingsTab({ categories, user, email, admin, onCategoriesChanged, screen = null }) {
  const shops = useDirectory();
  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow={screen?.eyebrow || "System"} title={screen?.name || "Settings"} />

      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
        <div className="text-sm font-bold uppercase tracking-wide mb-3">Signed-in Staff</div>
        <div className="space-y-2 text-sm">
          <Row label="Name" value={user} />
          <Row label="Account" value={email || "—"} />
          <Row label="Role" value={admin ? "Admin — full access" : "Staff — view, sell & quote"} tone={admin ? "blue" : undefined} />
        </div>
        <p className="text-xs text-[#5A6472] mt-2">
          {admin
            ? "You're an admin: you can add items, add stock, adjust and delete. Regular staff can view stock, sell, and make quotations only."
            : "You're signed in as staff: you can view stock, sell, and make quotations. Adding, editing or deleting stock is admin-only."}
        </p>
      </div>

      <InstallCard />

      <MyEmailCard email={email} />

      <AppearanceCard />

      <ShopColourCard />

      <BiometricCard email={email} />

      <OtpLoginCard email={email} user={user} admin={admin} />

      <DeviceOtpCard email={email} user={user} admin={admin} />

      {/* Directly under the switch, because it is the list the switch's own
          warning is about. */}
      <ReachabilityCard admin={admin} />

      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
        <div className="text-sm font-bold uppercase tracking-wide mb-3">Login Alerts</div>
        <p className="text-xs text-[#5A6472] leading-relaxed">
          Every login is recorded in <span className="font-semibold">Notifications</span> (who + time),
          and an email alert is sent to the owner at{" "}
          <span className="font-mono text-[#1B2430]">addamsjmk@gmail.com</span> the moment anyone signs in.
        </p>
      </div>

      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4">
        <div className="text-sm font-bold uppercase tracking-wide mb-3">Shops &amp; Contacts</div>
        <div className="space-y-2">
          {shops.map((s) => (
            <div key={s.id || s.name} className="flex items-center gap-3 bg-[#EEF2F6] border border-[#DEE3E9] rounded-md p-3">
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm truncate">{s.name}</div>
                <div className="text-xs text-[#5A6472] flex items-center gap-1.5 flex-wrap">
                  {s.tag && <span className="text-[10px] font-bold uppercase text-[#2563EB] bg-[#2563EB22] rounded px-1.5 py-0.5">{s.tag}</span>}
                  {s.location && <span>{s.location}</span>}
                </div>
                <div className="text-xs text-[#5A6472] mt-0.5 font-mono">{s.display}</div>
              </div>
              <a
                href={`tel:+${s.wa}`}
                className="p-2 rounded-md bg-[#2563EB22] text-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-colors shrink-0"
                title={`Call ${s.name}`}
              >
                <Phone size={16} />
              </a>
              <a
                href={`https://wa.me/${s.wa}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-md bg-[#15926A22] text-[#15926A] hover:bg-[#15926A] hover:text-white transition-colors shrink-0"
                title={`WhatsApp ${s.name}`}
              >
                <MessageCircle size={16} />
              </a>
            </div>
          ))}
        </div>
      </div>

      <RolePasswordsCard admin={admin} />

      <StaffDirectoryCard admin={admin} />

      <CategoriesCard
        categories={categories}
        admin={admin}
        user={user}
        onChanged={onCategoriesChanged}
      />

      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4">
        <div className="text-sm font-bold uppercase tracking-wide mb-3">System Information &amp; Future Features</div>
        <div className="space-y-2 text-sm text-[#5A6472]">
          <Row label="System" value={`${SHOP_INFO.branch.name} v2.0 (Cloud)`} />
          <Row label="Developed by" value="Josphat Mbugua Kagiri" tone="blue" />
          <Row label="Reports to" value={SHOP_INFO.main.name} />
          <Row label="Storage" value="Supabase (cloud Postgres)" />
          <Row label="Sync" value="Realtime — instant across devices" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            "M-PESA integration",
            "Barcode / QR scanning",
            "Supplier management",
            "Customer database",
            "AI inventory predictions",
            "Purchase history",
          ].map((f) => (
            <div key={f} className="flex items-center justify-between text-xs bg-[#EEF2F6] border border-[#DEE3E9] rounded px-2.5 py-2">
              <span className="text-[#5A6472]">{f}</span>
              <span className="text-[10px] font-bold uppercase text-[#2563EB] bg-[#2563EB22] rounded px-1.5 py-0.5">Soon</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-[#5A6472] mt-3 flex items-start gap-1.5">
          <Check size={13} className="text-[#15926A] mt-0.5 shrink-0" />
          Authentication is now real: passwords are hashed by Supabase, sessions are server-issued,
          and every action is attributed to a signed-in account.
        </p>
      </div>
    </div>
  );
}

/* The banner a document wears when a customer's own order filled it in.

   Used by both Quotation and Receipt, because both are reached from the same
   button on Customer Orders and both need to say the same three things: which
   order this is, where the shelf could not manage what was asked for, and
   anything the customer typed. Somebody handed a pre-filled document with no
   explanation assumes it is left over from whoever used the phone last. */
function FromOrderNote({ order, shortOf = [], note = "", what = "quotation" }) {
  if (!order?.ref) return null;
  return (
    <div className="bg-[#EEF2F6] border border-[#2563EB] rounded-md p-3 mb-4 text-xs text-[#1B2430] leading-relaxed">
      <span className="font-bold text-[#2563EB]">From customer order {order.ref}</span>
      {" — "}
      {order.customer ? `${order.customer} chose these parts` : "the parts were chosen"} on the
      online list, so they are already below. Nothing was paid and no stock has
      moved. Put your prices in and the {what} is ready.
      {shortOf.length > 0 && (
        <div className="mt-2 text-[#B45309]">
          <span className="font-semibold">More was asked for than the shelf has:</span>{" "}
          {shortOf
            .map((l) => `${l.name || l.code} — asked for ${l.asked}, ${l.have} on the shelf`)
            .join("; ")}
          . The lines below carry what can actually be given.
        </div>
      )}
      {note && (
        <div className="mt-2 italic text-[#6B7480]">They wrote: &ldquo;{note}&rdquo;</div>
      )}
    </div>
  );
}

/* ======================= QUOTATION ======================= */
/* Staff type each line (part + qty + unit price they set manually); the
   system does the arithmetic — line totals, subtotal, discount and grand
   total — and can share the finished quote on WhatsApp or print it. */
/* The shop's motto on the paper: blue, yellow, red, word by word. */
const MOTTO_COLORS = ["#1D4ED8", "#F5B000", "#DC2626"];
const tricolorMotto = (text) =>
  String(text || "").split(/\s+/).filter(Boolean)
    .map((w, i) => `<span style="color:${MOTTO_COLORS[i % 3]}">${escapeHtml(w)}</span>`).join(" ");

/* Type or paste parts and prices, one per line. They do not have to exist in the
   stock system — each line becomes a receipt/quotation line and the totals follow. */
function SellingListPaste({ onAdd }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const rows = useMemo(() => parseSellingList(text), [text]);
  const missing = rows.filter((r) => !r.price).length;
  const total = rows.reduce((s, r) => s + (Number(r.qty) || 0) * (Number(r.price) || 0), 0);
  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full border border-[#DEE3E9] bg-white text-[#1B2430] rounded-md py-2.5 font-semibold text-sm mb-4"
      >
        Paste a selling list (parts + prices)
      </button>
    );
  }
  return (
    <div className="mb-4 border border-[#2563EB] rounded-lg bg-white p-3">
      <div className="text-sm font-bold mb-1">Selling list</div>
      <p className="text-[11px] text-[#5A6472] mb-2 leading-snug">
        One part per line, with its price. They do not need to be in the system. Examples:
        <br />Premio headlight 3500 · 2 x Side mirror 1500 · Grille - 2,200 · Bumper 8k
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={7}
        placeholder={"Premio headlight 3500\n2 x Side mirror 1500\nGrille - 2,200"}
        className="w-full border border-[#DEE3E9] rounded-md p-2 text-sm"
        style={{ fontSize: 16 }}
      />
      {rows.length > 0 && (
        <div className="text-xs text-[#5A6472] mt-2">
          {rows.length} line(s) · KES {Math.round(total).toLocaleString()}
          {missing ? <span className="text-[#B25E14] font-semibold"> · {missing} without a price</span> : null}
        </div>
      )}
      <div className="flex gap-2 mt-2">
        <button
          disabled={!rows.length}
          onClick={() => { onAdd(rows); setText(""); setOpen(false); }}
          className="flex-1 bg-[#2563EB] text-white rounded-md py-2.5 text-sm font-bold disabled:opacity-40"
        >
          Add {rows.length || ""} to the list
        </button>
        <button onClick={() => { setOpen(false); setText(""); }} className="px-4 rounded-md border border-[#DEE3E9] text-sm text-[#5A6472]">
          Cancel
        </button>
      </div>
    </div>
  );
}

export function QuotationTab({ items, user, initialCode = "", draft = null, onMakeReceipt }) {
  /* A `draft` is a list somebody has already made — today that means an order a
     customer sent off the public parts list. They chose the parts themselves, so
     nobody in the shop should be typing them again. */
  const [customer, setCustomer] = useState(draft?.customer || "");
  const [phone, setPhone] = useState(draft?.phone || "");
  const [discount, setDiscount] = useState(draft?.discount || "");
  // A part long-pressed in Search arrives as the first line, prefilled.
  const [lines, setLines] = useState(() => {
    if (draft?.lines?.length) return draft.lines;
    const it = initialCode ? items.find((i) => i.code === initialCode) : null;
    if (!it) return [{ desc: "", qty: "1", price: "" }];
    return [{ desc: it.name || it.code, qty: "1", price: String(it.price || "") }];
  });
  /* Where this came from, kept so the screen can say so. A quote that arrived
     from an order is one somebody is about to read down the phone, and knowing
     it is ENQ-2026-0007 saves asking the customer to list their parts again. */
  const [fromOrder] = useState(draft?.fromOrder || null);
  const [shortOf] = useState(draft?.shortOf || []);
  const [orderNote] = useState(draft?.note || "");
  const [savedNumber, setSavedNumber] = useState(""); // set after a successful save
  /* What was on the form at the moment it saved, so a second tap on Save cannot
     write the same quotation twice under a second number. See `sig` below. */
  const [savedSig, setSavedSig] = useState("");
  const [saving, setSaving] = useState(false);
  const [past, setPast] = useState([]);
  const [showPast, setShowPast] = useState(false);

  // Load saved quotes when the "Past quotes" panel is opened.
  useEffect(() => {
    if (!showPast) return;
    api.fetchQuotes().then(setPast).catch(() => setPast([]));
  }, [showPast]);

  const setLine = (idx, patch) =>
    setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  const addLine = () => setLines((ls) => [...ls, { desc: "", qty: "1", price: "" }]);
  const removeLine = (idx) => setLines((ls) => (ls.length > 1 ? ls.filter((_, i) => i !== idx) : ls));

  const lineTotal = (l) => (Number(l.qty) || 0) * (Number(l.price) || 0);
  const subtotal = lines.reduce((s, l) => s + lineTotal(l), 0);
  const disc = Math.min(Number(discount) || 0, subtotal);
  const grand = subtotal - disc;

  const filledLines = lines.filter((l) => l.desc.trim() && lineTotal(l) > 0);

  /* Everything that ends up on the document, as one string. Compared with what
     was saved so the Save button can go quiet once it has nothing new to write —
     and come back the moment a figure is edited. */
  const sig = JSON.stringify([customer, phone, discount, filledLines]);
  const alreadySaved = Boolean(savedNumber) && sig === savedSig;

  /* Emptying the form is now something a person does, not something that happens
     to them. It used to be neither: the banner announced "starting a fresh quote
     below" and this was never called from anywhere, so the figures stayed put and
     the sentence was simply untrue. Wiring it into the save would have been the
     wrong repair — PDF / Print and Send on WhatsApp below both build the document
     from these same lines, so clearing them at save is a quotation that cannot be
     printed or sent, which is most of the reason for writing one. */
  const resetForm = () => {
    setCustomer(""); setPhone(""); setDiscount("");
    setLines([{ desc: "", qty: "1", price: "" }]);
    setSavedNumber(""); setSavedSig("");
  };

  const saveQuote = async () => {
    if (filledLines.length === 0 || saving || alreadySaved) return;
    setSaving(true);
    try {
      const q = await api.saveQuote(
        { customer, phone, lines: filledLines, subtotal, discount: disc, total: grand, status: "Sent" },
        user
      );
      setSavedNumber(q.number);
      setSavedSig(sig);
      openPdf(q.number); // open the PDF straight away with the assigned number
      if (showPast) api.fetchQuotes().then(setPast).catch(() => {});
    } catch (e) {
      showError({ title: "Couldn't save the quote", message: e.message || String(e), hint: "ask whoever runs the database to run supabase/quotes.sql." });
    } finally {
      setSaving(false);
    }
  };

  // Build a proper A4 quote document in a new window and open the print
  // dialog, where the user picks "Save as PDF" (built into every browser/phone).
  const openPdf = (number) => {
    const itemRows = filledLines
      .map(
        (l, idx) => `<tr>
          <td class="c n">${idx + 1}</td>
          <td>${escapeHtml(l.desc)}</td>
          <td class="c">${l.qty}</td>
          <td class="r">${Number(l.price).toLocaleString()}</td>
          <td class="r b">${lineTotal(l).toLocaleString()}</td>
        </tr>`
      )
      .join("");
    const issued = new Date();
    const validUntil = addDays(issued, 14);
    const totalQty = filledLines.reduce((n, l) => n + (Number(l.qty) || 0), 0);
    const docToken = newDocToken();
    const html = `<!doctype html><html><head><meta charset="utf-8">
<title>Quotation ${number || ""}</title>
<style>
  ${paperCss(shopAccent())}
  ${docCss(shopAccent())}
</style></head>
<body><div class="wrap">
  <table class="top"><tr>
    <td>${shopBlock(SHOP_INFO)}</td>
    <td class="docbox">
      <div class="doct">Quotation</div>
      ${number ? `<div class="docno">No. ${escapeHtml(number)}</div>` : ""}
    </td>
  </tr></table>

  <table class="info"><tbody><tr>
    <td>
      <table class="box">
        <tr><th colspan="2">Quotation for</th></tr>
        <tr><td>Name</td><td class="b">${escapeHtml(customer) || "—"}</td></tr>
        ${phone ? `<tr><td>Phone</td><td>${escapeHtml(phone)}</td></tr>` : ""}
      </table>
    </td>
    <td>
      <table class="box">
        <tr><th colspan="2">Quotation details</th></tr>
        <tr><td>Date</td><td>${longDate(issued)}</td></tr>
        <tr><td>Valid until</td><td class="b">${longDate(validUntil)}</td></tr>
        <tr><td>Prepared by</td><td>${escapeHtml(user || "Staff")}</td></tr>
        <tr><td>Items</td><td>${filledLines.length} line(s) · ${totalQty} unit(s)</td></tr>
      </table>
    </td>
  </tr></tbody></table>

  <table class="items">
    <thead><tr><th class="c">#</th><th>Item / Description</th><th class="c">Qty</th><th class="r">Unit (KES)</th><th class="r">Amount (KES)</th></tr></thead>
    <tbody>${itemRows}</tbody>
  </table>

  <table class="under"><tbody><tr>
    <td></td>
    <td><table class="box sums">
      <tr><td>Subtotal</td><td class="r">${docKes(subtotal)}</td></tr>
      ${disc ? `<tr><td>Discount</td><td class="r">- ${docKes(disc)}</td></tr>` : ""}
      <tr class="grand"><td>Total</td><td class="r">${docKes(grand)}</td></tr>
    </table></td>
  </tr></tbody></table>

  <div class="words"><b>Amount in words</b>${escapeHtml(amountInWords(grand))}</div>
  <div class="terms"><b>Validity:</b> prices are held for 14 days, until ${longDate(validUntil)}.${SHOP_INFO.terms ? ` <b>Terms:</b> ${escapeHtml(SHOP_INFO.terms)}` : ""}</div>

  <table class="sign"><tr>
    <td><div class="line"></div>Prepared by: ${escapeHtml(user || "Staff")}</td>
    <td><div class="line"></div>Customer signature &amp; date (to accept)</td>
  </tr></table>

  ${docQrs(docToken, number)}
  <div class="foot">${escapeHtml(SHOP_INFO.footer || "Thank you for your business.")}</div>
  <div class="mainshop">${mainLine(SHOP_INFO)}</div>
</div>
<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body></html>`;
    saveSharedDoc(docToken, decorateReceipt(html));
    openDocument(html);
  };

  const shareWhatsApp = () => {
    const rows = filledLines
      .map((l) => `• ${l.desc} — ${l.qty} × ${Number(l.price).toLocaleString()} = KES ${lineTotal(l).toLocaleString()}`)
      .join("\n");
    const msg =
      `*${SHOP_INFO.branch.name} — Quotation*${savedNumber ? ` (${savedNumber})` : ""}\n${SHOP_INFO.eyebrow}\n\n` +
      (customer ? `Customer: ${customer}\n` : "") +
      `\n${rows}\n\nSubtotal: KES ${subtotal.toLocaleString()}` +
      (disc ? `\nDiscount: -KES ${disc.toLocaleString()}` : "") +
      `\n*Total: KES ${grand.toLocaleString()}*\n\n(A PDF copy can be sent too.)`;
    // Clean phone -> intl format for wa.me (drop 0/+, prepend 254 for local numbers).
    let p = phone.replace(/[^\d]/g, "");
    if (p.startsWith("0")) p = "254" + p.slice(1);
    const base = p ? `https://wa.me/${p}` : `https://wa.me/`;
    window.open(`${base}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  };

  return (
    <div className="bp-fade-up">
      <SectionTitle
        eyebrow="Build a price quote — you set the prices"
        title="Quotation"
        right={
          <button
            onClick={() => setShowPast((v) => !v)}
            className="text-[#2563EB] text-xs font-semibold border border-[#DEE3E9] rounded-md px-3 py-1.5 hover:bg-[#EEF2F6] flex items-center gap-1.5"
          >
            <FileText size={13} /> {showPast ? "New quote" : "Past quotes"}
          </button>
        }
      />

      {showPast ? (
        <PastQuotes past={past} onMakeReceipt={onMakeReceipt} />
      ) : (
      <>
      {/* What actually happened, rather than what used to be claimed. The figures
          stay on screen after a save because printing and sending both work off
          them — so the banner says so, and offers the button that empties the
          form instead of pretending it already did. */}
      {savedNumber && (
        <div className="bg-[#E6F6EF] border border-[#15926A] text-[#15926A] rounded-md p-3 mb-4 text-sm flex items-start gap-2">
          <Check size={15} className="mt-0.5 shrink-0" />
          <div className="flex-1">
            Saved as <span className="font-bold font-mono">{savedNumber}</span>.
            {" "}It is still on screen below, so you can print it or send it again.
            {alreadySaved
              ? " Change a figure and Save writes a new one."
              : " Save again to issue a new quotation with these changes."}
            <button
              onClick={resetForm}
              className="mt-2 block font-bold uppercase tracking-wide text-xs border border-[#15926A] rounded-md px-3 py-1.5"
            >
              Start a fresh quote
            </button>
          </div>
        </div>
      )}

      <FromOrderNote order={fromOrder} shortOf={shortOf} note={orderNote} what="quotation" />

      <div className="flex gap-3">
        <div className="flex-1">
          <Field label="Customer name (optional)">
            <input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="e.g. James / ABC Garage" className={inputCls} />
          </Field>
        </div>
        <div className="flex-1">
          <Field label="Phone (for WhatsApp)">
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07…" className={inputCls} />
          </Field>
        </div>
      </div>

      <div className="text-[#2563EB] text-[11px] font-bold tracking-[0.2em] uppercase mb-2">Items</div>

      <div className="space-y-2 mb-3">
        {lines.map((l, i) => (
          <div key={i} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
            <div className="flex items-center gap-2">
              <input
                value={l.desc}
                onChange={(e) => setLine(i, { desc: e.target.value })}
                list="quote-parts"
                placeholder="Part / description"
                className={inputCls + " flex-1"}
              />
              <button
                onClick={() => removeLine(i)}
                className="p-2 rounded text-[#5A6472] hover:text-[#DC3B2E] shrink-0"
                title="Remove line"
              >
                <Trash2 size={15} />
              </button>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <div className="w-20">
                <input
                  type="number" min="0" value={l.qty}
                  onChange={(e) => setLine(i, { qty: e.target.value })}
                  placeholder="Qty" className={inputCls + " text-center"}
                />
              </div>
              <span className="text-[#5A6472] text-sm">×</span>
              <div className="flex-1">
                <input
                  type="number" min="0" value={l.price}
                  onChange={(e) => setLine(i, { price: e.target.value })}
                  placeholder="Unit price (KES)" className={inputCls}
                />
              </div>
              <div className="w-28 text-right text-sm font-semibold text-[#1B2430] tabular-nums shrink-0">
                {lineTotal(l).toLocaleString()}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* datalist: quick-fill from existing inventory names */}
      <datalist id="quote-parts">
        {items.slice(0, 300).map((it) => (
          <option key={it.code} value={it.name || `${it.brand} ${it.model}`} />
        ))}
      </datalist>

      <button
        onClick={addLine}
        className="w-full border border-dashed border-[#2563EB] text-[#2563EB] rounded-md py-2.5 font-semibold text-sm flex items-center justify-center gap-2 mb-4 hover:bg-[#2563EB11]"
      >
        <Plus size={16} /> Add item
      </button>

      <SellingListPaste
        onAdd={(rows) =>
          setLines((ls) => [...ls.filter((l) => l.desc.trim() || String(l.price).trim()), ...rows])
        }
      />

      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-[#5A6472]">Subtotal</span>
          <span className="font-semibold tabular-nums">KES {subtotal.toLocaleString()}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-[#5A6472]">Discount (KES)</span>
          <input
            type="number" min="0" value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            placeholder="0" className={inputCls + " w-28 text-right py-1.5"}
          />
        </div>
        <div className="flex items-center justify-between border-t border-[#DEE3E9] pt-2">
          <span className="font-bold uppercase tracking-wide text-sm">Total</span>
          <span className="text-[#2563EB] font-extrabold text-xl tabular-nums">KES {grand.toLocaleString()}</span>
        </div>
      </div>

      <button
        onClick={saveQuote}
        disabled={filledLines.length === 0 || saving || alreadySaved}
        className="w-full mt-4 bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-transform"
      >
        <FileText size={16} />{" "}
        {saving ? "Saving…" : alreadySaved ? `Saved as ${savedNumber}` : "Save quote (get number)"}
      </button>

      <div className="flex gap-3 mt-3">
        <button
          onClick={() => openPdf(savedNumber)}
          disabled={filledLines.length === 0}
          className="flex-1 border border-[#DEE3E9] rounded-md py-3 font-semibold uppercase text-sm tracking-wide text-[#5A6472] flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <FileText size={16} /> PDF / Print
        </button>
        <button
          onClick={shareWhatsApp}
          disabled={filledLines.length === 0}
          className="flex-1 bg-[#15926A] text-white font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-transform"
        >
          <MessageCircle size={16} /> Send on WhatsApp
        </button>
      </div>
      </>
      )}
    </div>
  );
}

/* ======================= RECEIPT ======================= */
/* Create a proper receipt for a completed sale: shop header (branch + main
   shop contacts, email, location), line items, totals, amount paid and
   change. Save to get a number, then print/PDF or send on WhatsApp. */
const RECEIPT_FORMATS = {
  Classic: "",
  "Narrow (80mm roll)": "body{padding:4px;font-size:11px}.wrap{max-width:72mm}.brand{font-size:16px}table.top td{display:block;width:100%}",
  Modern: "body{font-family:Verdana,sans-serif}table.top{border-bottom:0;border-top:10px solid #1B2430}table.top td{padding-top:12px}",
  "Black & white": "body,body *{color:#000!important;background:transparent!important;border-color:#000!important;font-family:'Courier New',monospace}",
};

export function ReceiptTab({ items, user, draft = null, onDraftUsed }) {
  /* A quotation the customer has come back to pay, or a batch of sales already
     recorded. Everything the document needs is in the draft, so this screen opens
     filled in rather than blank — see src/lib/receiptDraft.js. */
  const [customer, setCustomer] = useState(draft?.customer || "");
  const [phone, setPhone] = useState(draft?.phone || "");
  const [discount, setDiscount] = useState(draft?.discount || "");
  const [method, setMethod] = useState("Cash");
  const [format, setFormat] = useState(() => localStorage.getItem("receiptFormat") || "Classic");
  const [customStamp, setCustomStamp] = useState("");   // free-wording stamp (e.g. "PAID") — the payment status stamp is `stamp` below
  /* M-PESA code / card slip / bank reference. It is printed on the paper so the
     customer and the shop can both match it to the payment; it is not stored. */
  const [payRef, setPayRef] = useState("");
  const [payShot, setPayShot] = useState(""); // picture of the M-PESA message, printed if attached
  const [paid, setPaid] = useState("");
  const [lines, setLines] = useState(
    draft?.lines?.length ? draft.lines : [{ desc: "", qty: "1", price: "" }]
  );
  /* Where the figures came from, kept so the saved receipt records it: the quote
     number goes on the row and the quote is stamped Converted, and the sale ids
     stop the same delivery being receipted twice. Held in state rather than read
     off the prop, because lines can be added by hand afterwards and the source is
     still where it started. */
  const [source, setSource] = useState(() =>
    draft
      ? { fromQuote: draft.fromQuote || null, fromSales: draft.fromSales || [], fromOrder: draft.fromOrder || null }
      : { fromQuote: null, fromSales: [], fromOrder: null }
  );
  /* An order the customer sent in themselves: what the shelf fell short on and
     whatever they typed, kept so the receipt screen can show it while somebody
     is on the phone to them. */
  const [shortOf] = useState(draft?.shortOf || []);
  const [orderNote] = useState(draft?.note || "");
  const [savedNumber, setSavedNumber] = useState("");
  /* What was on the form at the moment it saved, so a second tap on Save cannot
     hand the same customer two receipts for one payment. See `sig` below. */
  const [savedSig, setSavedSig] = useState("");
  const [saving, setSaving] = useState(false);
  const [past, setPast] = useState([]);
  const [showPast, setShowPast] = useState(false);
  /* The picker for sales already recorded. Sales are the shop's own record of
     what went out of the door — the part, how many, who bought it and what it
     came to — and the receipt was being typed by hand beside it. */
  const [showSales, setShowSales] = useState(false);
  const [recentSales, setRecentSales] = useState(null); // null = not loaded yet
  const [alreadyDone, setAlreadyDone] = useState(() => new Set());
  /* A batch this screen filled in by itself, kept so it can say so and be undone
     in one tap. Nothing is ever filled in silently. */
  const [autoFilled, setAutoFilled] = useState(null);
  const [autoTried, setAutoTried] = useState(false);
  /* Ticking parts inside one batch, for the half of a delivery being paid for
     now. Keyed by batch, so opening another does not carry the ticks over. */
  const [pickingIn, setPickingIn] = useState("");
  const [ticked, setTicked] = useState(() => new Set());
  /* Finding the quote a customer has walked back in with. Loaded when asked for,
     since most receipts are not from a quote. */
  const [showQuotes, setShowQuotes] = useState(false);
  const [quotes, setQuotes] = useState(null);
  const [quoteQuery, setQuoteQuery] = useState("");
  const [quoteReceipts, setQuoteReceipts] = useState(() => new Map());
  // VAT is optional (off by default). Two modes when on:
  //  - "inclusive": prices already include VAT -> back-calculate it out (total unchanged)
  //  - "exclusive": prices are pre-tax -> add VAT on top (total grows)
  const [vatOn, setVatOn] = useState(false);
  const [buyer, setBuyer] = useState({ pin: "", name: "", note: "" });
  const [vatMode, setVatMode] = useState("inclusive"); // "inclusive" | "exclusive"
  const vatRate = SHOP_INFO.vatRate || 0.16;
  // What kind of document to print: a paid Receipt, an Invoice (request for
  // payment), or a Delivery Note (goods handed over, no money shown).
  const [docType, setDocType] = useState("Receipt"); // "Receipt" | "Invoice" | "Delivery Note"
  // Who the customer is — walk-in, referred by someone, or a commission job.
  const [customerType, setCustomerType] = useState("Walk-in"); // "Walk-in" | "Referred" | "Commission"
  /* Optional delivery charge and collection acknowledgement. Never required, and
     never part of the item total — see src/lib/receiptCollection.js. */
  const [collection, setCollection] = useState(emptyCollection);

  useEffect(() => {
    if (!showPast) return;
    api.fetchReceipts().then(setPast).catch(() => setPast([]));
  }, [showPast]);

  /* Recent sales, and which of them are already on a receipt. Both are fetched
     together because offering a sale that was receipted this morning, and looking
     entirely correct doing it, is how a customer ends up with two receipts for
     one delivery. */
  useEffect(() => {
    if (recentSales) return;
    let alive = true;
    Promise.all([
      api.fetchSales(300).then((rows) => rows.map(api.rowToSale)),
      api.fetchReceipts(300).catch(() => []),
    ])
      .then(([sales, receipts]) => {
        if (!alive) return;
        setRecentSales(sales);
        setAlreadyDone(receiptedSaleIds(receipts));
        setQuoteReceipts(receiptsByQuote(receipts));
      })
      .catch(() => { if (alive) setRecentSales([]); });
    return () => { alive = false; };
  }, [recentSales]);

  /* The quotes, when somebody goes looking for one. */
  useEffect(() => {
    if (!showQuotes || quotes) return;
    let alive = true;
    api.fetchQuotes(200)
      .then((qs) => { if (alive) setQuotes(qs); })
      .catch(() => { if (alive) setQuotes([]); });
    return () => { alive = false; };
  }, [showQuotes, quotes]);

  /* Sales gathered into the receipts they would become — one per customer per
     day. `Date.now()` is read here, at the moment the list is built, rather than
     inside the pure grouping function. */
  const saleBatches = useMemo(
    () => (recentSales ? groupSalesForReceipt(recentSales, { days: 14, now: Date.now() }) : []),
    [recentSales]
  );
  /* Still to be receipted on top — that is the order somebody is working in. */
  const pickerBatches = useMemo(
    () => sortBatchesForPicker(saleBatches, alreadyDone),
    [saleBatches, alreadyDone]
  );
  /* The prices still to write. This is the work the shop said it would be doing
     by hand -- "yu will just write the prices" -- so the screen counts it and
     points at it instead of leaving somebody to scan the list for blanks. */
  const gaps = useMemo(() => priceGaps(lines), [lines]);
  /* What the shelf says, for a part that came off a sale with no money recorded
     against it. Only ever offered, never applied on its own: the shelf price is
     the asking price, and what a customer actually paid is a different fact. */
  const shelfPrices = useMemo(() => {
    const out = new Map();
    for (const g of gaps) {
      const p = suggestPrice(lines[g.index], items);
      if (p > 0) out.set(g.index, p);
    }
    return out;
  }, [gaps, lines, items]);
  const fillFromShelf = () =>
    setLines((ls) => ls.map((l, i) => (shelfPrices.has(i) ? { ...l, price: String(shelfPrices.get(i)) } : l)));

  /* The quotes matching what has been typed in the search box. */
  const quoteMatches = useMemo(() => findQuotes(quotes || [], quoteQuery), [quotes, quoteQuery]);
  const openBatches = useMemo(
    () => saleBatches.filter((b) => !b.sales.every((x) => alreadyDone.has(x.id))),
    [saleBatches, alreadyDone]
  );

  /* Nothing typed yet. Anything at all on the screen and this stops being an
     empty form somebody has just opened, and filling it in would be interfering
     with work in progress. */
  const untouched =
    !customer.trim() && !phone.trim() && !lines.some((l) => l.desc.trim() || Number(l.price) > 0);

  /* Pull a batch of sales in. It ADDS to whatever is on the screen rather than
     replacing it, so two customers' parts are never silently merged onto one
     receipt — but a blank first line is dropped, or every batch would arrive with
     an empty row above it. `only` narrows it to the parts ticked. */
  const pullBatch = (batch, only = null) => {
    const chosen = only ? batch.sales.filter((x) => only.has(x.id)) : batch.sales;
    const d = salesToDraft(chosen);
    if (!d) return;
    setLines((ls) => {
      const kept = ls.filter((l) => l.desc.trim() || Number(l.price) > 0);
      return [...kept, ...d.lines];
    });
    if (!customer && d.customer) setCustomer(d.customer);
    if (!phone && d.phone) setPhone(d.phone);
    setSource((sc) => ({ ...sc, fromSales: [...new Set([...(sc.fromSales || []), ...d.fromSales])] }));
    setShowSales(false);
    setPickingIn(""); setTicked(new Set());
  };

  /* Today's sales, already on the receipt, without anybody asking for them —
     which is what the shop actually wanted: "yu dont have to write the items
     again, they will already be there". It only happens when there is exactly one
     batch it could possibly mean (see autoFillBatch), the form is untouched, and
     the screen was not opened from a quotation. Otherwise the list is opened
     instead, so the parts are still one tap away rather than a guess. */
  useEffect(() => {
    if (draft || autoTried || !recentSales || savedNumber) return;
    if (!untouched) { setAutoTried(true); return; }
    setAutoTried(true);
    const b = autoFillBatch(saleBatches, alreadyDone, { now: Date.now() });
    if (b) { pullBatch(b); setAutoFilled(b); return; }
    if (openBatches.length) setShowSales(true);
  }, [draft, autoTried, recentSales, savedNumber, untouched, saleBatches, alreadyDone, openBatches]);

  /* "That is not the sale I am writing up." Everything the screen filled in goes,
     and it does not fill it in again. */
  const dismissAuto = () => {
    setLines([{ desc: "", qty: "1", price: "" }]);
    setCustomer(""); setPhone(""); setBuyer({ pin: "", name: "", note: "" });
    setSource({ fromQuote: null, fromSales: [] });
    setAutoFilled(null);
    setShowSales(true);
  };

  /* A quotation found from this screen. It REPLACES what is here, unlike a batch
     of sales: a quote is a whole agreed document, and half of one merged into
     something else is not what either side signed up to. */
  const pullQuote = (q) => {
    const d = quoteToDraft(q);
    if (!d) return;
    setCustomer(d.customer); setPhone(d.phone); setBuyer({ pin: "", name: "", note: "" });
    setLines(d.lines.length ? d.lines : [{ desc: "", qty: "1", price: "" }]);
    setDiscount(d.discount);
    setSource({ fromQuote: d.fromQuote, fromSales: [] });
    setAutoFilled(null);
    setShowQuotes(false); setQuoteQuery("");
  };

  const setLine = (idx, patch) =>
    setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  const addLine = () => setLines((ls) => [...ls, { desc: "", qty: "1", price: "" }]);
  const removeLine = (idx) => setLines((ls) => (ls.length > 1 ? ls.filter((_, i) => i !== idx) : ls));

  const lineTotal = (l) => (Number(l.qty) || 0) * (Number(l.price) || 0);
  const gross = lines.reduce((s, l) => s + lineTotal(l), 0);
  const disc = Math.min(Number(discount) || 0, gross);
  const afterDisc = gross - disc;                     // price total after discount
  // VAT split depends on the mode:
  //  - inclusive: VAT sits inside afterDisc -> net = afterDisc / 1.16, grand unchanged
  //  - exclusive: VAT added on top -> net = afterDisc, grand = afterDisc + VAT
  let vat = 0, netAmount = afterDisc, grand = afterDisc;
  if (vatOn && vatMode === "inclusive") {
    vat = afterDisc - afterDisc / (1 + vatRate);
    netAmount = afterDisc - vat;
    grand = afterDisc;
  } else if (vatOn && vatMode === "exclusive") {
    netAmount = afterDisc;
    vat = afterDisc * vatRate;
    grand = afterDisc + vat;
  }
  const subtotal = gross;                             // pre-discount, kept for storage
  /* A delivery note carries no money, so a charge typed before switching to one
     is ignored rather than printed. */
  const col = docType === "Delivery Note" ? { ...collection, deliveryFee: "", deliveryFeePayer: "" } : collection;
  /* What the customer owes for delivery, on top of the items. Kept out of `grand`
     so the saved receipt total (which sales reports and the Z-report read) stays
     the price of the goods. */
  const deliveryDue = customerDeliveryCharge(col);
  const payable = grand + deliveryDue;
  const paidNum = Number(paid) || 0;
  const change = paidNum > payable ? paidNum - payable : 0;
  const balance = payable > paidNum ? payable - paidNum : 0;

  // The system decides the payment stamp — staff don't type it.
  //  balance owing        -> ON CREDIT
  //  fully paid + discount -> DISCOUNTED
  //  fully paid, no disc   -> PAID
  const stamp = balance > 0 ? "ON CREDIT" : disc > 0 ? "DISCOUNTED" : "PAID";
  const stampColor = stamp === "PAID" ? "#15926A" : stamp === "DISCOUNTED" ? "#B45309" : "#DC3B2E";

  const filledLines = lines.filter((l) => l.desc.trim() && lineTotal(l) > 0);

  /* Everything that ends up on the document, as one string. Compared with what
     was saved so Save goes quiet once there is nothing new to write — and comes
     back the moment a figure is edited. Two receipts under two numbers for one
     payment is the mistake this stops, and the banner below used to stop it by
     accident: it said the form had been emptied, which it had not. */
  const sig = JSON.stringify([customer, phone, discount, paid, method, docType, customerType, filledLines, col]);
  const alreadySaved = Boolean(savedNumber) && sig === savedSig;

  /* Emptying the form is something a person does, not something that happens to
     them. It used to be neither — the banner announced "starting a fresh receipt
     below" and nothing called this, so the figures stayed where they were and the
     sentence was untrue. Calling it from the save would have been the wrong
     repair: PDF / Print and Send on WhatsApp below both build the document out of
     these same lines, so clearing them at save is a receipt that cannot be
     reprinted for the customer standing at the counter. */
  const resetForm = () => {
    setCustomer(""); setPhone(""); setBuyer({ pin: "", name: "", note: "" }); setDiscount(""); setPaid(""); setMethod("Cash"); setPayRef("");
    setLines([{ desc: "", qty: "1", price: "" }]);
    setDocType("Receipt"); setCustomerType("Walk-in");
    setCollection(emptyCollection());
    setSavedNumber(""); setSavedSig("");
    /* The source goes with the figures. A blank form that still remembers it came
       from QT-2026-0014 would stamp that quote Converted against a receipt for
       something else entirely. */
    setSource({ fromQuote: null, fromSales: [] });
    onDraftUsed?.();
  };

  const saveReceipt = async () => {
    if (filledLines.length === 0 || saving || alreadySaved) return;
    /* Only a "Signed" status with no signature can stop a save, because that would
       print a claim that is not true. Declined / pending / not requested never do. */
    const collectionProblem = validateCollection(col);
    if (collectionProblem) {
      showError({ title: "Check the collection details", message: collectionProblem });
      return;
    }
    setSaving(true);
    try {
      const rc = await api.saveReceipt(
        {
          customer, phone, lines: filledLines, subtotal, discount: disc,
          total: Math.round(grand), paid: paidNum, method,
          vat: vatOn ? Math.round(vat) : 0, vatRate: vatOn ? vatRate : 0,
          kraPin: vatOn ? SHOP_INFO.branch.kraPin : "",
          buyerPin: vatOn ? buyer.pin : "", buyerName: vatOn ? buyer.name : "",
          docType, stamp, customerType,
          ...toReceiptFields(col),
          /* Where this came from, on the row. See supabase/receipt_sources.sql. */
          fromQuote: source.fromQuote?.number || "",
          fromSales: source.fromSales || [],
        },
        user
      );
      setSavedNumber(rc.number);
      setSavedSig(sig);
      /* The quote is stamped Converted only now — after the receipt has actually
         saved. Doing it when the button was tapped would leave a quote marked
         Converted against a receipt that failed, and nobody would ever quote from
         it again. A failure here is not worth failing the receipt over: the money
         is recorded, and the quote's status is a label. */
      if (source.fromQuote?.id) {
        api.setQuoteStatus(source.fromQuote.id, "Converted").catch(() => {});
      }
      /* The draft has been used. Cleared so leaving and coming back to this screen
         doesn't fill it in again with a quote that has already been receipted. */
      onDraftUsed?.();
      openPdf(rc.number);
      /* The source is spent. It has to go, or a second tap on Save writes another
         receipt against the same quote and the same sales — the banner would still
         be claiming they came from QT-2026-0014 while that quote is already
         Converted against the receipt above. openPdf has already read the lines
         off state by this point, so this cannot empty the printed page. */
      setSource({ fromQuote: null, fromSales: [] });
      if (showPast) api.fetchReceipts().then(setPast).catch(() => {});
      /* The sales list is stale the moment this saves — what was pulled in is now
         receipted, and offering it again is the fault this guards against. */
      setRecentSales(null);
    } catch (e) {
      showError({ title: "Couldn't save the receipt", message: e.message || String(e), hint: "ask whoever runs the database to run supabase/receipts.sql and supabase/receipt_collection.sql." });
    } finally {
      setSaving(false);
    }
  };

  // A4 receipt document: branch + main-shop header, items, totals, paid/change.
  const openPdf = (number) => {
    const b = SHOP_INFO.branch, m = SHOP_INFO.main;
    const isDelivery = docType === "Delivery Note"; // delivery notes hide money
    const rows = filledLines
      .map(
        (l) => `<tr>
          <td>${escapeHtml(l.desc)}</td>
          <td class="c">${l.qty}</td>
          ${isDelivery ? "" : `<td class="r">${Number(l.price).toLocaleString()}</td>
          <td class="r">${lineTotal(l).toLocaleString()}</td>`}
        </tr>`
      )
      .join("");
    const today = new Date().toLocaleString("en-KE", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
    // A VAT sale is always titled "Tax Invoice"; otherwise use the chosen doc type.
    const docTitle = vatOn ? "Tax Invoice" : docType;
    const vatPct = Math.round(vatRate * 100);
    const totalQty = filledLines.reduce((n, l) => n + (Number(l.qty) || 0), 0);
    const itemRows = filledLines
      .map(
        (l, idx) => `<tr>
          <td class="c n">${idx + 1}</td>
          <td>${escapeHtml(l.desc)}</td>
          <td class="c">${l.qty}</td>
          ${isDelivery ? "" : `<td class="r">${Number(l.price).toLocaleString()}</td>
          <td class="r b">${lineTotal(l).toLocaleString()}</td>`}
        </tr>`
      )
      .join("");
    const money = (n) => `KES ${Math.round(Number(n) || 0).toLocaleString()}`;
    const totalsRows = isDelivery
      ? `<tr class="grand"><td>Total items</td><td class="r">${totalQty}</td></tr>`
      : `${disc || vatOn ? `<tr><td>Subtotal</td><td class="r">${money(gross)}</td></tr>` : ""}
        ${disc ? `<tr><td>Discount</td><td class="r">- ${money(disc)}</td></tr>` : ""}
        ${vatOn ? `<tr><td>${vatMode === "exclusive" ? "Amount (excl. VAT)" : "Taxable (excl. VAT)"}</td><td class="r">${money(netAmount)}</td></tr>
        <tr><td>VAT ${vatPct}%</td><td class="r">${money(vat)}</td></tr>` : ""}
        <tr class="grand"><td>Total${vatOn ? " (incl. VAT)" : ""}</td><td class="r">${money(grand)}</td></tr>
        ${deliveryRowsHtml(col, grand, money, escapeHtml)}`;
    const payRows = isDelivery
      ? ""
      : `<table class="pay">
        <tr><td>Paid by</td><td class="r b">${escapeHtml(method || "—")}</td></tr>
        ${payRef.trim() ? `<tr><td>Reference</td><td class="r b">${escapeHtml(payRef.trim())}</td></tr>` : ""}
        <tr><td>Amount paid</td><td class="r b">${money(paidNum)}</td></tr>
        ${change ? `<tr><td>Change given</td><td class="r b">${money(change)}</td></tr>` : ""}
        ${balance ? `<tr class="due"><td>Balance due</td><td class="r b">${money(balance)}</td></tr>` : `<tr class="ok"><td>Balance due</td><td class="r b">${money(0)}</td></tr>`}
      </table>`;
    /* The receipt is meant to be READ at arm's length on a phone and across a
       counter: big type, and only what a customer needs. Gone from the old one:
       the make / parts / tagline lines, the second email, customer type, the
       "Items" count, amount in words, the "reporting to" line, and the signature
       boxes on everything but a delivery note. */
    const docToken = newDocToken();
    const html = `<!doctype html><html><head><meta charset="utf-8">
<title>${docTitle} ${number || ""}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color:#1B2430; margin:0; padding:34px 38px; font-size:17px; line-height:1.35; }
  .wrap { max-width: 720px; margin:0 auto; }
  table { width:100%; border-collapse:collapse; }
  tr { break-inside: avoid; }
  .stripe { height:9px; border-radius:5px; margin-bottom:18px; background:linear-gradient(90deg,#1D4ED8 0 33.4%,#F5B000 33.4% 66.7%,#DC2626 66.7% 100%); -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  .tag { font-size:16px; font-weight:800; letter-spacing:.3px; margin-top:6px; }
  table.top { border-bottom:2px solid #1B2430; margin-bottom:16px; }
  table.top td { vertical-align:top; padding:0 0 14px; }
  .brand { font-size:32px; font-weight:800; text-transform:uppercase; letter-spacing:.5px; line-height:1.05; }
  .loc { font-size:15px; font-weight:700; color:${shopAccent()}; margin-top:5px; }
  .small { color:#5A6472; font-size:15px; margin-top:3px; }
  td.docbox { text-align:right; width:240px; }
  .doct { font-size:28px; font-weight:800; color:${shopAccent()}; text-transform:uppercase; letter-spacing:1.5px; line-height:1.05; }
  .docno { font-size:20px; font-weight:800; margin-top:6px; }
  .stamp { display:inline-block; margin-top:10px; border:3px solid ${stampColor}; color:${stampColor}; font-weight:800; font-size:20px; letter-spacing:3px; padding:3px 16px; border-radius:8px; transform:rotate(-4deg); text-transform:uppercase; }
  table.meta { background:#F3F6F9; border-radius:8px; margin-bottom:18px; }
  table.meta td { padding:12px 16px; vertical-align:top; width:33.33%; }
  .k { color:#5A6472; font-size:12.5px; text-transform:uppercase; letter-spacing:1px; font-weight:700; }
  .v { font-size:18px; font-weight:700; margin-top:2px; }
  .v2 { color:#5A6472; font-size:15px; }
  table.items thead { display: table-header-group; }
  table.items th { background:${shopAccent()}; color:#fff; text-align:left; padding:12px 12px; font-size:14px; text-transform:uppercase; letter-spacing:1px; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  table.items td { padding:14px 12px; border-bottom:1px solid #DEE3E9; vertical-align:top; font-size:19px; }
  table.items td.n { color:#5A6472; width:38px; font-size:16px; }
  table.items tbody tr:nth-child(even) td { background:#F7F9FB; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  table.items { border:1px solid #DEE3E9; border-radius:8px; overflow:hidden; }
  table.items th.c, table.items td.c { text-align:center; width:64px; }
  table.items th.r, table.items td.r { text-align:right; white-space:nowrap; width:130px; }
  .b { font-weight:800; }
  table.under { margin-top:18px; }
  table.under > tbody > tr > td { vertical-align:top; padding:0; }
  table.under > tbody > tr > td.l { width:46%; padding-right:18px; }
  table.sums td { padding:7px 0; font-size:18px; }
  table.sums td.r { text-align:right; white-space:nowrap; font-weight:700; }
  table.sums tr.grand td { border-top:3px solid #1B2430; padding-top:12px; font-size:30px; font-weight:800; color:${shopAccent()}; }
  table.pay td { padding:5px 0; font-size:17px; color:#5A6472; }
  table.pay td.r { text-align:right; color:#1B2430; font-weight:700; white-space:nowrap; }
  table.pay tr.ok td.r { color:#15926A; } table.pay tr.due td, table.pay tr.due td.r { color:#DC3B2E; font-weight:800; }
  .note { margin-top:18px; color:#5A6472; font-size:14px; }
  table.sign { margin-top:34px; }
  table.sign td { width:50%; padding:0 10px 0 0; vertical-align:bottom; font-size:14px; color:#5A6472; }
  table.sign .line { border-bottom:1px solid #1B2430; height:38px; margin-bottom:4px; }
  .foot { margin-top:24px; color:#5A6472; font-size:15px; border-top:1px solid #DEE3E9; padding-top:12px; text-align:center; }
  @media print { body { padding:0; } .wrap { max-width:none; } }
  ${docCss(shopAccent())}
  ${RECEIPT_FORMATS[format] || ""}
  ${COLLECTION_CSS}
  .freestamp { width:max-content; max-width:90%; margin:24px 0 0 auto; padding:8px 18px; border:4px double #B91C1C; color:#B91C1C; font-weight:800; font-size:20px; text-transform:uppercase; transform:rotate(-8deg); }
</style></head>
<body><div class="wrap">
  <div class="stripe"></div>
  <table class="top"><tr>
    <td>
      <div class="brand">${escapeHtml(b.name)}</div>
      ${b.tagline ? `<div class="tag">${tricolorMotto(b.tagline)}</div>` : ""}
      ${b.location ? `<div class="loc">${escapeHtml(b.location)}</div>` : ""}
      <div class="small">${b.phone ? `Tel ${escapeHtml(b.phone)}` : ""}${b.email ? `${b.phone ? " · " : ""}${escapeHtml(b.email)}` : ""}</div>
      ${vatOn && b.kraPin ? `<div class="small">PIN ${escapeHtml(b.kraPin)}</div>` : ""}
    </td>
    <td class="docbox">
      <div class="doct">${docTitle}</div>
      ${number ? `<div class="docno">No. ${escapeHtml(number)}</div>` : ""}
      ${isDelivery ? "" : `<div class="stamp">${stamp}</div>`}
    </td>
  </tr></table>

  <table class="meta"><tr>
    <td><div class="k">${isDelivery ? "Deliver to" : "Customer"}</div><div class="v">${escapeHtml(customer) || "Walk-in customer"}</div>${phone ? `<div class="v2">${escapeHtml(phone)}</div>` : ""}</td>
    <td><div class="k">Date</div><div class="v">${today}</div></td>
    <td><div class="k">Served by</div><div class="v">${escapeHtml(user || "Staff")}</div></td>
  </tr></table>

  <table class="items">
    <thead><tr><th class="c">#</th><th>Item</th><th class="c">Qty</th>${isDelivery ? "" : `<th class="r">Price</th><th class="r">Amount</th>`}</tr></thead>
    <tbody>${itemRows}</tbody>
  </table>

  <table class="under"><tbody><tr>
    <td class="l">${payRows}</td>
    <td><table class="sums">${totalsRows}</table></td>
  </tr></tbody></table>

  ${collectionHtml(col, { receiptNumber: number, escape: escapeHtml })}
  ${isDelivery ? `<div class="note">Received the above goods in good order.</div>` : SHOP_INFO.terms ? `<div class="note">${escapeHtml(SHOP_INFO.terms)}</div>` : ""}
  ${isDelivery ? `<table class="sign"><tr>
    <td><div class="line"></div>Issued by: ${escapeHtml(user || "Staff")}</td>
    <td><div class="line"></div>Received by (name &amp; sign)</td>
  </tr></table>` : ""}

  ${vatOn && buyer.pin ? `<div class="note">Customer PIN: <b>${escapeHtml(buyer.pin)}</b>${buyer.name ? ` · ${escapeHtml(buyer.name)}` : ""}</div>` : ""}
  ${docQrs(docToken, number)}
  <!--private-->${payShot && !isDelivery ? `<div style="text-align:center;margin:8px 0"><img alt="M-PESA message" style="max-width:70mm;max-height:90mm" src="${payShot}"></div>` : ""}<!--/private-->
  <div class="foot">${escapeHtml(SHOP_INFO.footer || "")}</div>
${customStamp.trim() ? `<div class="freestamp">${escapeHtml(customStamp.trim())}</div>` : ""}
</div>
<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body></html>`;
    saveSharedDoc(docToken, decorateReceipt(html));
    openDocument(html);
  };

  const shareWhatsApp = () => {
    const b = SHOP_INFO.branch;
    const deliveryNote = docType === "Delivery Note";
    const rows = filledLines
      .map((l) => deliveryNote
        ? `• ${l.desc} — qty ${l.qty}`
        : `• ${l.desc} — ${l.qty} × ${Number(l.price).toLocaleString()} = KES ${lineTotal(l).toLocaleString()}`)
      .join("\n");
    const isDelivery = docType === "Delivery Note";
    const heading = vatOn ? "Tax Invoice" : docType;
    // Shop identity block repeated on every shared document.
    const sig = `\n\n${b.name}\n${b.location || ""}\nTel: ${b.phone || ""}${b.email ? `\n${b.email}` : ""}`;
    const msg = isDelivery
      ? `*${b.name} — Delivery Note*${savedNumber ? ` (${savedNumber})` : ""}\n${b.location || ""}\n\n` +
        (customer ? `Delivered to: ${customer}\n` : "") +
        `\n${rows}\n\nTotal items: ${filledLines.reduce((s, l) => s + (Number(l.qty) || 0), 0)}` +
        `\n\nPlease confirm goods received in good order.` + sig
      : `*${b.name} — ${heading}*${savedNumber ? ` (${savedNumber})` : ""}\n${b.location || ""}\n\n` +
        (customer ? `Customer: ${customer}\n` : "") +
        `Status: ${stamp}\n` +
        `\n${rows}\n\nSubtotal: KES ${gross.toLocaleString()}` +
        (disc ? `\nDiscount: -KES ${disc.toLocaleString()}` : "") +
        (vatOn && buyer.pin ? `\nCustomer PIN: ${buyer.pin} ${buyer.name}` : "") +
        (vatOn ? `\nVAT ${Math.round(vatRate * 100)}%${vatMode === "exclusive" ? " (added)" : " (incl.)"}: KES ${Math.round(vat).toLocaleString()}` : "") +
        `\n*Total${vatOn ? " (incl. VAT)" : ""}: KES ${Math.round(grand).toLocaleString()}*` +
        (feeAmount(col) ? (col.deliveryFeePayer === "customer"
          ? `\nDelivery charge: KES ${feeAmount(col).toLocaleString()}\n*Amount payable: KES ${Math.round(payable).toLocaleString()}*`
          : `\nDelivery charge (${col.deliveryFeePayer === "shop" ? "paid by the shop" : "shared with the shop"}, not added): KES ${feeAmount(col).toLocaleString()}`) : "") +
        `\nPaid (${method}): KES ${paidNum.toLocaleString()}` +
        (change ? `\nChange: KES ${change.toLocaleString()}` : "") +
        (balance ? `\nBalance due: KES ${balance.toLocaleString()}` : "") +
        `\n\nThank you for your business.` + sig;
    let p = phone.replace(/[^\d]/g, "");
    if (p.startsWith("0")) p = "254" + p.slice(1);
    const base = p ? `https://wa.me/${p}` : `https://wa.me/`;
    window.open(`${base}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  };

  return (
    <div className="bp-fade-up">
      <SectionTitle
        eyebrow="Issue a receipt for a completed sale"
        title="Receipt"
        right={
          <button
            onClick={() => setShowPast((v) => !v)}
            className="text-[#2563EB] text-xs font-semibold border border-[#DEE3E9] rounded-md px-3 py-1.5 hover:bg-[#EEF2F6] flex items-center gap-1.5"
          >
            <FileText size={13} /> {showPast ? "New receipt" : "Past receipts"}
          </button>
        }
      />

      {showPast ? (
        <PastReceipts past={past} user={user} />
      ) : (
      <>
      {/* What actually happened, rather than what used to be claimed. The figures
          stay on screen after a save because printing and sending both work off
          them — so the banner says so, and offers the button that empties the
          form instead of pretending it already did. */}
      {savedNumber && (
        <div className="bg-[#E6F6EF] border border-[#15926A] text-[#15926A] rounded-md p-3 mb-4 text-sm flex items-start gap-2">
          <Check size={15} className="mt-0.5 shrink-0" />
          <div className="flex-1">
            Saved as <span className="font-bold font-mono">{savedNumber}</span>.
            {" "}It is still on screen below, so you can print it or send it again.
            {alreadySaved
              ? " Nothing more is saved until you change something."
              : " Save again to issue a second receipt with these changes."}
            <button
              onClick={resetForm}
              className="mt-2 block font-bold uppercase tracking-wide text-xs border border-[#15926A] rounded-md px-3 py-1.5"
            >
              Start a fresh receipt
            </button>
          </div>
        </div>
      )}

      {/* Where these figures came from, said plainly. Somebody handed a
          half-filled screen with no explanation assumes it is left over from
          whoever used the phone last, and clears it. */}
      <FromOrderNote order={source.fromOrder} shortOf={shortOf} note={orderNote} what="receipt" />
      {source.fromQuote?.number && (
        <div className="bg-[#EEF2F6] border border-[#2563EB] rounded-md p-3 mb-4 text-xs text-[#1B2430] leading-relaxed">
          <span className="font-bold text-[#2563EB]">From quotation {source.fromQuote.number}</span>
          {" — "}the parts, prices and discount agreed with the customer are already
          filled in below. Change anything that has moved on. The quote is marked
          <span className="font-semibold"> Converted</span> once this receipt saves.
        </div>
      )}
      {source.fromSales?.length > 0 && (
        <div className="bg-[#EEF2F6] border border-[#15926A] rounded-md p-3 mb-4 text-xs text-[#1B2430] leading-relaxed">
          <span className="font-bold text-[#15926A]">
            Built from {source.fromSales.length} recorded sale{source.fromSales.length !== 1 ? "s" : ""}
          </span>
          {" — "}the parts and what they went for are already on the receipt. They
          won't be offered again once this saves.
        </div>
      )}

      {/* The screen filled this in by itself. Said loudly, with the way out
          right next to it — a pre-filled receipt looks authoritative, and the
          figures on it are what somebody gets charged. */}
      {autoFilled && (
        <div className="bg-[#FFF7E6] border border-[#B7791F] rounded-md p-3 mb-4 text-xs text-[#1B2430] leading-relaxed">
          <div className="font-bold text-[#B7791F] mb-1">
            Filled in from today&apos;s sale to {autoFilled.buyer || "a walk-in customer"}
          </div>
          {autoFilled.sales.length} part{autoFilled.sales.length !== 1 ? "s" : ""} sold
          {" "}{fmtDateTime(autoFilled.ts)} — the only sale today not yet on a receipt,
          so it was put here for you. Check the prices and save.
          <button
            type="button"
            onClick={dismissAuto}
            className="mt-2 w-full text-[11px] font-bold uppercase tracking-wide text-[#B7791F] border border-[#B7791F] rounded py-1.5 hover:bg-[#B7791F] hover:text-white transition-colors"
          >
            Not this sale — clear it and let me choose
          </button>
        </div>
      )}

      {/* The two places a document can come from, instead of typing it again.
          Above the fields because it is the first thing to do, not an afterthought
          once the list is half typed. */}
      <div className="grid grid-cols-2 gap-2 mb-2">
        <button
          type="button"
          onClick={() => { setShowSales((v) => !v); setShowQuotes(false); }}
          className={`text-[11px] font-bold uppercase tracking-wide border rounded-md py-2.5 px-2 flex items-center justify-center gap-1.5 transition-colors ${
            showSales ? "bg-[#15926A] text-white border-[#15926A]" : "text-[#15926A] border-[#15926A] hover:bg-[#15926A11]"
          }`}
        >
          <ShoppingCart size={14} className="shrink-0" />
          <span className="truncate">
            Sales{openBatches.length ? ` (${openBatches.length})` : ""}
          </span>
        </button>
        <button
          type="button"
          onClick={() => { setShowQuotes((v) => !v); setShowSales(false); }}
          className={`text-[11px] font-bold uppercase tracking-wide border rounded-md py-2.5 px-2 flex items-center justify-center gap-1.5 transition-colors ${
            showQuotes ? "bg-[#2563EB] text-white border-[#2563EB]" : "text-[#2563EB] border-[#2563EB] hover:bg-[#2563EB11]"
          }`}
        >
          <FileText size={14} className="shrink-0" />
          <span className="truncate">Fetch a quotation</span>
        </button>
      </div>

      {/* Sales already recorded, gathered into the receipts they would become. */}
      {showSales && (
        <div className="mb-4 border border-[#DEE3E9] rounded-md p-3 bg-[#FFFFFF]">
          {recentSales === null ? (
            <div className="text-xs text-[#5A6472] flex items-center gap-2 py-2">
              <Loader2 size={13} className="animate-spin" /> Reading the sales…
            </div>
          ) : saleBatches.length === 0 ? (
            <div className="text-xs text-[#5A6472] py-2">
              No sales in the last two weeks to build a receipt from. Sell something
              on the Sell screen and it will be waiting here.
            </div>
          ) : (
            <>
              <div className="text-[11px] text-[#5A6472] mb-2 leading-relaxed">
                Sales from the last two weeks, gathered by customer and day — one tap
                puts the parts and the money on the receipt. A sale that came back is
                not listed: the goods are on the shelf and the money went with them.
              </div>
              <div className="space-y-2">
                {pickerBatches.map((b) => {
                  /* Every part in this batch already on a saved receipt. Said, not
                     blocked — a customer can genuinely need a second copy, and
                     refusing sends staff back to typing it by hand. */
                  const done = b.sales.every((x) => alreadyDone.has(x.id));
                  const picking = pickingIn === b.key;
                  const chosen = b.sales.filter((x) => ticked.has(x.id)).length;
                  return (
                    <div
                      key={b.key}
                      className={`border rounded-md p-2.5 ${done ? "border-[#DEE3E9] opacity-70" : "border-[#15926A]"}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#1B2430] truncate">
                          {b.buyer || "Walk-in"}
                        </span>
                        <span className="text-[#2563EB] font-bold text-sm tabular-nums shrink-0">
                          KES {Math.round(b.total).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#5A6472] mt-0.5">
                        {b.sales.length} part{b.sales.length !== 1 ? "s" : ""}
                        {b.phone ? ` · ${b.phone}` : ""} · {fmtDateTime(b.ts)}
                      </div>

                      {/* Which parts, one per line when choosing between them — a
                          customer paying for half a delivery today is normal. */}
                      {picking ? (
                        <div className="mt-2 space-y-1">
                          {b.sales.map((x) => {
                            const on = ticked.has(x.id);
                            return (
                              <button
                                key={x.id}
                                type="button"
                                onClick={() =>
                                  setTicked((t) => {
                                    const n = new Set(t);
                                    if (n.has(x.id)) n.delete(x.id);
                                    else n.add(x.id);
                                    return n;
                                  })
                                }
                                className="w-full flex items-center gap-2 text-left text-[11px] py-1"
                              >
                                {on ? (
                                  <CheckSquare size={14} className="text-[#15926A] shrink-0" />
                                ) : (
                                  <Square size={14} className="text-[#5A6472] shrink-0" />
                                )}
                                <span className="flex-1 truncate text-[#1B2430]">
                                  {x.qty} × {x.name || x.code}
                                </span>
                                <span className="text-[#5A6472] tabular-nums shrink-0">
                                  {Number(x.total) > 0 ? Math.round(x.total).toLocaleString() : "no price"}
                                </span>
                                {alreadyDone.has(x.id) && (
                                  <span className="text-[#B7791F] shrink-0">done</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-[11px] text-[#5A6472] mt-1 leading-relaxed">
                          {b.sales.map((x) => `${x.qty} × ${x.name || x.code}`).join(", ")}
                        </div>
                      )}

                      {done && (
                        <div className="text-[11px] text-[#B7791F] font-semibold mt-1">
                          Already on a receipt
                        </div>
                      )}

                      <div className="flex gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => (picking && chosen ? pullBatch(b, ticked) : pullBatch(b))}
                          className="flex-1 text-[11px] font-bold uppercase tracking-wide text-white bg-[#2563EB] rounded py-1.5 hover:opacity-90"
                        >
                          {picking && chosen
                            ? `Put ${chosen} on the receipt`
                            : done
                            ? "Put on this receipt anyway"
                            : "Put these on the receipt"}
                        </button>
                        {b.sales.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPickingIn(picking ? "" : b.key);
                              setTicked(new Set());
                            }}
                            className="text-[11px] font-bold uppercase tracking-wide text-[#5A6472] border border-[#DEE3E9] rounded py-1.5 px-2 shrink-0"
                          >
                            {picking ? "All" : "Some"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* The quotation a customer has walked back in with. Searchable, because a
          shop with a hundred quotes on file cannot scroll to find one while
          somebody waits at the counter. */}
      {showQuotes && (
        <div className="mb-4 border border-[#DEE3E9] rounded-md p-3 bg-[#FFFFFF]">
          <div className="text-[11px] text-[#5A6472] mb-2 leading-relaxed">
            Search by quote number, customer or phone. Everything agreed on the quote
            — the parts, the prices and the discount — comes across, and the quote is
            marked Converted once this receipt saves.
          </div>
          <input
            value={quoteQuery}
            onChange={(e) => setQuoteQuery(e.target.value)}
            placeholder="QT-2026-0014, or Kamau"
            className={inputCls + " mb-2"}
          />
          {quotes === null ? (
            <div className="text-xs text-[#5A6472] flex items-center gap-2 py-2">
              <Loader2 size={13} className="animate-spin" /> Reading the quotations…
            </div>
          ) : !quotes.length ? (
            <div className="text-xs text-[#5A6472] py-2">
              No quotations saved yet. Write one on the Quotation screen and it will be
              waiting here when the customer comes back to pay.
            </div>
          ) : quoteMatches.length === 0 ? (
            <div className="text-xs text-[#5A6472] py-2">Nothing matches that.</div>
          ) : (
            <div className="space-y-2">
              {quoteMatches.slice(0, 25).map((q) => {
                const rc = quoteReceipts.get(q.number);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => pullQuote(q)}
                    className={`w-full text-left border rounded-md p-2.5 hover:bg-[#2563EB11] transition-colors ${
                      rc || q.status === "Converted" ? "border-[#DEE3E9] opacity-70" : "border-[#2563EB]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#2563EB] shrink-0">{q.number}</span>
                      <span className="text-[#1B2430] font-bold text-sm tabular-nums shrink-0">
                        KES {Math.round(q.total).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-sm text-[#1B2430] font-semibold truncate mt-0.5">
                      {q.customer || "No name"}
                    </div>
                    <div className="text-[11px] text-[#5A6472]">
                      {q.lines.length} item{q.lines.length !== 1 ? "s" : ""}
                      {q.discount > 0 ? ` · ${Math.round(q.discount).toLocaleString()} off` : ""}
                      {" · "}{fmtDateTime(q.ts)}
                    </div>
                    {/* The receipt is the evidence, not the label. A quote can read
                        Converted from an earlier attempt; naming the receipt tells
                        somebody what to go and look at. */}
                    {rc ? (
                      <div className="text-[11px] text-[#B7791F] font-semibold mt-1">
                        Already receipted as {rc} — this would be a second one
                      </div>
                    ) : q.status === "Converted" ? (
                      <div className="text-[11px] text-[#B7791F] font-semibold mt-1">
                        Marked Converted
                      </div>
                    ) : null}
                  </button>
                );
              })}
              {quoteMatches.length > 25 && (
                <div className="text-[11px] text-[#5A6472]">
                  {quoteMatches.length - 25} more — narrow the search.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Document type — what to print. */}
      <Field label="Document type">
        <div className="flex gap-2">
          {["Receipt", "Invoice", "Delivery Note"].map((d) => {
            const active = docType === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDocType(d)}
                className={`flex-1 rounded-md py-2.5 text-sm font-semibold border ${active ? "bg-[#2563EB] text-white border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`}
              >
                {d}
              </button>
            );
          })}
        </div>
      </Field>

      <div className="flex gap-3">
        <div className="flex-1">
          <Field label="Customer name (optional)">
            <input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="e.g. James / ABC Garage" className={inputCls} />
          </Field>
        </div>
        <div className="flex-1">
          <Field label="Phone (for WhatsApp)">
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07…" className={inputCls} />
          </Field>
        </div>
      </div>

      {vatOn && (
        <BuyerPin value={buyer} onChange={setBuyer} inputCls={inputCls}
          onPick={(name) => setCustomer((c) => c || name)} />
      )}

      {/* Customer type — walk-in, referred, or a commission job. */}
      <Field label="Customer type">
        <div className="flex gap-2">
          {["Walk-in", "Referred", "Commission"].map((t) => {
            const active = customerType === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setCustomerType(t)}
                className={`flex-1 rounded-md py-2 text-sm font-semibold border ${active ? "bg-[#7C5CD6] text-white border-[#7C5CD6]" : "border-[#DEE3E9] text-[#5A6472]"}`}
              >
                {t}
              </button>
            );
          })}
        </div>
      </Field>

      <div className="text-[#2563EB] text-[11px] font-bold tracking-[0.2em] uppercase mb-2">Items</div>

      {/* What is left to do, in one line. A receipt cannot save with a price
          missing, and finding out at the Save button is finding out too late. */}
      {gaps.length > 0 && lines.some((l) => l.desc.trim()) && (
        <div className="bg-[#FFF7E6] border border-[#B7791F] rounded-md p-2.5 mb-2 text-[11px] text-[#1B2430] leading-relaxed">
          <span className="font-bold text-[#B7791F]">
            {gaps.length} price{gaps.length !== 1 ? "s" : ""} still to write
          </span>
          {" — "}{gaps.map((g) => g.desc).join(", ")}
          {shelfPrices.size > 0 && (
            <button
              type="button"
              onClick={fillFromShelf}
              className="mt-2 w-full text-[11px] font-bold uppercase tracking-wide text-[#B7791F] border border-[#B7791F] rounded py-1.5 hover:bg-[#B7791F] hover:text-white transition-colors"
            >
              Use the shelf price for {shelfPrices.size} of them
            </button>
          )}
        </div>
      )}
      <div className="space-y-2 mb-3">
        {lines.map((l, i) => (
          <div key={i} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
            <div className="flex items-center gap-2">
              <input
                value={l.desc}
                onChange={(e) => setLine(i, { desc: e.target.value })}
                list="receipt-parts"
                placeholder="Part / description"
                className={inputCls + " flex-1"}
              />
              <button
                onClick={() => removeLine(i)}
                className="p-2 rounded text-[#5A6472] hover:text-[#DC3B2E] shrink-0"
                title="Remove line"
              >
                <Trash2 size={15} />
              </button>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <div className="w-20">
                <input
                  type="number" min="0" value={l.qty}
                  onChange={(e) => setLine(i, { qty: e.target.value })}
                  placeholder="Qty" className={inputCls + " text-center"}
                />
              </div>
              <span className="text-[#5A6472] text-sm">×</span>
              <div className="flex-1">
                <input
                  type="number" min="0" value={l.price}
                  onChange={(e) => setLine(i, { price: e.target.value })}
                  placeholder="Unit price (KES)" className={inputCls}
                />
              </div>
              <div className="w-28 text-right text-sm font-semibold text-[#1B2430] tabular-nums shrink-0">
                {lineTotal(l).toLocaleString()}
              </div>
            </div>
            {/* This part is on the shelf at a known price and this line has none.
                Offered here, beside the empty box, rather than made to be
                remembered. */}
            {shelfPrices.has(i) && (
              <button
                type="button"
                onClick={() => setLine(i, { price: String(shelfPrices.get(i)) })}
                className="mt-2 text-[11px] font-semibold text-[#2563EB] hover:underline"
              >
                Shelf price: {shelfPrices.get(i).toLocaleString()} — use it
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="my-3 grid gap-2 text-sm">
        <label>Receipt format
          <select className="block w-full border rounded-lg p-2" value={format}
            onChange={(e) => { setFormat(e.target.value); localStorage.setItem("receiptFormat", e.target.value); }}>
            {Object.keys(RECEIPT_FORMATS).map((f) => <option key={f}>{f}</option>)}
          </select>
        </label>
        <label>Stamp wording (optional)
          <input className="block w-full border rounded-lg p-2" maxLength={40} value={customStamp}
            placeholder="e.g. PAID" onChange={(e) => setCustomStamp(e.target.value)} />
        </label>
      </div>

      <datalist id="receipt-parts">
        {items.slice(0, 300).map((it) => (
          <option key={it.code} value={it.name || `${it.brand} ${it.model}`} />
        ))}
      </datalist>

      <button
        onClick={addLine}
        className="w-full border border-dashed border-[#2563EB] text-[#2563EB] rounded-md py-2.5 font-semibold text-sm flex items-center justify-center gap-2 mb-4 hover:bg-[#2563EB11]"
      >
        <Plus size={16} /> Add item
      </button>

      <SellingListPaste
        onAdd={(rows) =>
          setLines((ls) => [...ls.filter((l) => l.desc.trim() || String(l.price).trim()), ...rows])
        }
      />

      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-[#5A6472]">Subtotal</span>
          <span className="font-semibold tabular-nums">KES {subtotal.toLocaleString()}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-[#5A6472]">Discount (KES)</span>
          <input
            type="number" min="0" value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            placeholder="0" className={inputCls + " w-28 text-right py-1.5"}
          />
        </div>
        {/* VAT toggle — optional, prices are VAT-inclusive. */}
        <div className="flex items-center justify-between border-t border-[#DEE3E9] pt-2">
          <label className="flex items-center gap-2 text-sm text-[#1B2430] cursor-pointer select-none">
            <input type="checkbox" checked={vatOn} onChange={(e) => setVatOn(e.target.checked)} className="w-4 h-4 accent-[#2563EB]" />
            Charge VAT ({Math.round(vatRate * 100)}%) — tax invoice
          </label>
        </div>
        {vatOn && (
          <>
            {/* Choose how VAT applies to the price. */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setVatMode("inclusive")}
                className={`flex-1 text-xs font-semibold rounded-md py-2 border transition-colors ${vatMode === "inclusive" ? "bg-[#2563EB] text-white border-[#2563EB]" : "bg-[#FFFFFF] text-[#5A6472] border-[#DEE3E9]"}`}
              >
                VAT inside price
              </button>
              <button
                type="button"
                onClick={() => setVatMode("exclusive")}
                className={`flex-1 text-xs font-semibold rounded-md py-2 border transition-colors ${vatMode === "exclusive" ? "bg-[#2563EB] text-white border-[#2563EB]" : "bg-[#FFFFFF] text-[#5A6472] border-[#DEE3E9]"}`}
              >
                Add VAT on top
              </button>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5A6472]">{vatMode === "exclusive" ? "Amount (excl. VAT)" : "Taxable (excl. VAT)"}</span>
              <span className="tabular-nums">KES {Math.round(netAmount).toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5A6472]">VAT {Math.round(vatRate * 100)}% {vatMode === "exclusive" ? "(added)" : "(included)"}</span>
              <span className="tabular-nums">KES {Math.round(vat).toLocaleString()}</span>
            </div>
            {!SHOP_INFO.branch.kraPin && (
              <div className="text-[11px] text-[#DC3B2E] flex items-start gap-1.5">
                <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                No KRA PIN set — add it to this shop’s row in the shops table for a valid tax invoice.
              </div>
            )}
          </>
        )}

        <div className="flex items-center justify-between border-t border-[#DEE3E9] pt-2">
          <span className="font-bold uppercase tracking-wide text-sm">Total{vatOn ? " (incl. VAT)" : ""}</span>
          <span className="text-[#2563EB] font-extrabold text-xl tabular-nums">KES {Math.round(grand).toLocaleString()}</span>
        </div>
        {deliveryDue > 0 && (
          <>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5A6472]">Delivery charge (separate)</span>
              <span className="tabular-nums">KES {deliveryDue.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase tracking-wide text-sm">Amount payable</span>
              <span className="text-[#2563EB] font-extrabold text-lg tabular-nums">KES {Math.round(payable).toLocaleString()}</span>
            </div>
          </>
        )}
        {docType !== "Delivery Note" && (
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-[#5A6472] uppercase tracking-wide">Status (auto)</span>
            <span
              className="text-xs font-extrabold uppercase tracking-widest px-2.5 py-1 rounded border"
              style={{ color: stampColor, borderColor: stampColor, background: stampColor + "18" }}
            >
              {stamp}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 mt-3">
        <Field label="Payment method">
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
            <option>Cash</option>
            <option>M-PESA</option>
            <option>Card</option>
            <option>Bank transfer</option>
            <option>Credit (unpaid)</option>
          </select>
        </Field>
        <Field label="Amount paid (KES)">
          <input
            type="number" min="0" value={paid}
            onChange={(e) => setPaid(e.target.value)}
            placeholder="0" className={inputCls}
          />
        </Field>
      </div>
      <div className="mt-3">
        <Field label="Paste the customer's M-PESA message (optional)">
          <textarea
            rows={2}
            className={inputCls}
            onChange={(e) => {
              const m = parseMpesaText(e.target.value);
              if (m.amount) { setPaid(String(m.amount)); setMethod("M-PESA"); }
              if (m.code) setPayRef(m.code);
            }}
          />
        </Field>
        <label className="block mt-2 text-xs text-[#5A6472]">
          Or attach a picture of the message (optional)
          <input
            type="file"
            accept="image/*"
            className="block mt-1"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return setPayShot("");
              const reader = new FileReader();
              reader.onload = () => setPayShot(String(reader.result));
              reader.readAsDataURL(f);
            }}
          />
        </label>
      </div>
      {method !== "Cash" && method !== "Credit (unpaid)" && (
        <div className="mt-3">
          <Field label={method === "M-PESA" ? "M-PESA code (printed on the receipt)" : "Reference (printed on the receipt)"}>
            <input
              value={payRef}
              onChange={(e) => setPayRef(e.target.value.toUpperCase())}
              placeholder={method === "M-PESA" ? "e.g. SHK4X7ABCD" : "Slip / transfer reference"}
              className={inputCls}
              autoCapitalize="characters"
            />
          </Field>
        </div>
      )}

      {(change > 0 || balance > 0) && (
        <div className={`rounded-md p-3 mb-2 text-sm font-semibold flex items-center justify-between ${change > 0 ? "bg-[#E6F6EF] text-[#15926A] border border-[#15926A]" : "bg-[#FBEAE8] text-[#DC3B2E] border border-[#DC3B2E]"}`}>
          <span>{change > 0 ? "Change to give" : "Balance due"}</span>
          <span className="tabular-nums">KES {(change > 0 ? change : balance).toLocaleString()}</span>
        </div>
      )}

      <CollectionPanel value={collection} onChange={setCollection} isDelivery={docType === "Delivery Note"} />

      <button
        onClick={saveReceipt}
        disabled={filledLines.length === 0 || saving || alreadySaved}
        className="w-full mt-3 bg-[#2563EB] text-[#F3F5F8] font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-transform"
      >
        <FileText size={16} />{" "}
        {saving ? "Saving…" : alreadySaved ? `Saved as ${savedNumber}` : "Save receipt (get number)"}
      </button>

      <div className="flex gap-3 mt-3">
        <button
          onClick={() => openPdf(savedNumber)}
          disabled={filledLines.length === 0}
          className="flex-1 border border-[#DEE3E9] rounded-md py-3 font-semibold uppercase text-sm tracking-wide text-[#5A6472] flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Printer size={16} /> PDF / Print
        </button>
        <button
          onClick={shareWhatsApp}
          disabled={filledLines.length === 0}
          className="flex-1 bg-[#15926A] text-white font-bold uppercase tracking-wide rounded-md py-3 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-transform"
        >
          <MessageCircle size={16} /> Send on WhatsApp
        </button>
      </div>
      </>
      )}
    </div>
  );
}

/* Read-only list of previously issued receipts. */
function PastReceipts({ past, user }) {
  /* Two papers hang off the receipt list:
       - the Z-report, which closes a day (every receipt of the chosen day, by
         payment method, with a cash-count box), and
       - the return slip, which is raised against one receipt: pick what came
         back, say why, print. It is a record only — it does not restock the goods
         or change the receipt. */
  const [day, setDay] = useState(() => dayKey(Date.now()));
  const [returning, setReturning] = useState(null); // receipt id with its return panel open
  const [qtys, setQtys] = useState({});
  const [reason, setReason] = useState("");
  const [refundMethod, setRefundMethod] = useState("Cash");
  const [amountText, setAmountText] = useState("");

  const dayCount = receiptsOfDay(past, day).length;
  const openZ = () =>
    openDocument(zReportHtml({ info: SHOP_INFO, accent: shopAccent(), receipts: past, day, user }), { title: `Z-Report ${day}` });

  const startReturn = (r) => {
    if (returning === r.id) { setReturning(null); return; }
    setReturning(r.id); setQtys({}); setReason(""); setRefundMethod("Cash"); setAmountText("");
  };
  const picked = (r) =>
    r.lines.map((l, i) => ({ desc: l.desc, price: l.price, qty: Math.min(Number(qtys[i]) || 0, Number(l.qty) || 0) })).filter((l) => l.qty > 0);
  const printReturn = (r) => {
    const items = picked(r);
    if (!items.length) return;
    const worth = items.reduce((n, l) => n + l.qty * Number(l.price), 0);
    const amount = amountText.trim() !== "" ? Number(amountText) || 0 : worth;
    openDocument(
      refundSlipHtml({ info: SHOP_INFO, accent: "#B45309", receipt: r, items, amount, reason: reason.trim(), method: refundMethod, user }),
      { title: `Return Slip ${r.number || ""}` }
    );
  };

  if (past.length === 0) {
    return <div className="text-[#5A6472] text-sm py-8 text-center">No receipts issued yet.</div>;
  }
  return (
    <div className="space-y-2">
      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3 flex items-center gap-2 flex-wrap">
        <div className="text-[11px] font-bold uppercase tracking-widest text-[#5A6472] w-full">End of day — Z-report</div>
        <input
          type="date" value={day} max={dayKey(Date.now())}
          onChange={(e) => setDay(e.target.value || dayKey(Date.now()))}
          className="border border-[#DEE3E9] rounded-md px-2 py-1.5 text-sm text-[#1B2430] bg-white"
        />
        <span className="text-xs text-[#5A6472] flex-1">{dayCount} receipt(s) that day</span>
        <button
          onClick={openZ}
          className="bg-[#2563EB] text-white text-xs font-bold uppercase tracking-wide rounded-md px-3 py-2 flex items-center gap-1.5 active:scale-[0.99]"
        >
          <Printer size={13} /> Z-report
        </button>
      </div>
      {past.map((r) => {
        const stampCls = r.stamp === "ON CREDIT"
          ? "bg-[#DC3B2E22] text-[#DC3B2E]"
          : r.stamp === "DISCOUNTED"
          ? "bg-[#B4530922] text-[#B45309]"
          : "bg-[#15926A22] text-[#15926A]";
        const isOpen = returning === r.id;
        const items = isOpen ? picked(r) : [];
        const worth = items.reduce((n, l) => n + l.qty * Number(l.price), 0);
        return (
        <div key={r.id} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-sm font-bold text-[#2563EB]">{r.number}</span>
            <div className="flex items-center gap-1.5">
              {r.docType && r.docType !== "Receipt" && (
                <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-[#2563EB22] text-[#2563EB]">
                  {r.docType}
                </span>
              )}
              {r.collectionStatus && r.collectionStatus !== "not_requested" && (
                <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-[#5A647222] text-[#5A6472]">
                  {r.collectionStatus === "signed" ? "Signed" : r.collectionStatus === "declined" ? "Declined to sign" : "Signature pending"}
                </span>
              )}
              {r.deliveryFee > 0 && (
                <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-[#2563EB22] text-[#2563EB]">
                  Delivery {r.deliveryFee.toLocaleString()}
                </span>
              )}
              {r.stamp && (
                <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded ${stampCls}`}>
                  {r.stamp}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between mt-1 text-sm">
            <span className="text-[#1B2430]">{r.customer || "Walk-in"}{r.customerType && r.customerType !== "Walk-in" ? ` · ${r.customerType}` : ""}</span>
            <span className="text-[#2563EB] font-bold tabular-nums">KES {r.total.toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between mt-1 text-xs text-[#5A6472]">
            <span>{r.lines.length} item(s){r.method ? ` · ${r.method}` : ""}{r.phone ? ` · ${r.phone}` : ""}</span>
            <span>{fmtDateTime(r.ts)}</span>
          </div>
          {r.lines.length > 0 && (
            <div className="mt-2 flex justify-end">
              <button
                onClick={() => openDocument(proofOfDeliveryHtml({ info: SHOP_INFO, receipt: r, user }), { title: `Proof of Delivery ${r.number || ""}` })}
                className="text-[#2563EB] text-xs font-semibold border border-[#DEE3E9] rounded px-2.5 py-1 flex items-center gap-1 hover:bg-[#EEF2F6]"
              >
                <FileText size={12} /> Proof of delivery
              </button>
            </div>
          )}
          {r.docType !== "Delivery Note" && r.lines.length > 0 && (
            <div className="mt-2 flex justify-end gap-2">
              <button
                onClick={() => openDocument(duplicateReceiptHtml({ info: SHOP_INFO, accent: shopAccent(), receipt: r, user }), { title: `${r.docType || "Receipt"} ${r.number || ""} copy` })}
                className="text-[#5A6472] text-xs font-semibold border border-[#DEE3E9] rounded px-2.5 py-1 flex items-center gap-1 hover:bg-[#EEF2F6]"
              >
                <Printer size={12} /> Reprint copy
              </button>
              <button
                onClick={() => startReturn(r)}
                className="text-[#B45309] text-xs font-semibold border border-[#DEE3E9] rounded px-2.5 py-1 flex items-center gap-1 hover:bg-[#EEF2F6]"
              >
                <RotateCcw size={12} /> {isOpen ? "Close" : "Return / refund"}
              </button>
            </div>
          )}
          {isOpen && (
            <div className="mt-2 border-t border-[#DEE3E9] pt-3 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#5A6472]">What came back</div>
              {r.lines.map((l, i) => (
                <div key={i} className="flex items-center gap-2 text-sm">
                  <span className="flex-1 min-w-0 truncate text-[#1B2430]">{l.desc}</span>
                  <span className="text-xs text-[#5A6472] whitespace-nowrap">bought {l.qty} × {Number(l.price).toLocaleString()}</span>
                  <input
                    type="number" min="0" max={l.qty} inputMode="numeric"
                    value={qtys[i] ?? ""} placeholder="0"
                    onChange={(e) => setQtys({ ...qtys, [i]: e.target.value })}
                    className="w-14 border border-[#DEE3E9] rounded-md px-2 py-1 text-sm text-center bg-white"
                  />
                </div>
              ))}
              <input
                value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for return"
                className="w-full border border-[#DEE3E9] rounded-md px-2.5 py-2 text-sm bg-white"
              />
              <div className="flex gap-2">
                <select
                  value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)}
                  className="flex-1 border border-[#DEE3E9] rounded-md px-2 py-2 text-sm bg-white"
                >
                  <option>Cash</option><option>M-PESA</option><option>Bank transfer</option><option>Credit note</option><option>Exchange</option>
                </select>
                <input
                  type="number" min="0" inputMode="numeric" value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  placeholder={worth ? `Refund ${worth.toLocaleString()}` : "Refund (KES)"}
                  className="flex-1 border border-[#DEE3E9] rounded-md px-2.5 py-2 text-sm bg-white"
                />
              </div>
              <div className="text-[11px] text-[#5A6472]">
                Leave the refund blank to use the receipt prices; type an amount if the sale had a discount. This prints a record — it does not put the goods back in stock.
              </div>
              <button
                onClick={() => printReturn(r)}
                disabled={items.length === 0}
                className="w-full bg-[#B45309] text-white font-bold uppercase tracking-wide rounded-md py-2.5 flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.99]"
              >
                <Printer size={15} /> Print return slip
              </button>
            </div>
          )}
        </div>
        );
      })}
    </div>
  );
}

/* ======================= CREDIT ACCOUNTS =======================
   Garages that buy on credit. Taking goods raises the balance owed;
   paying (cash/cheque/paybill) lowers it. Each account has a full,
   printable statement. */
export function CreditAccountsTab({ user, admin }) {
  const [accounts, setAccounts] = useState([]);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);     // account whose statement is open
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", contact: "", phone: "" });

  const load = () =>
    api.fetchCreditAccounts()
      .then((a) => { setAccounts(a); setErr(""); })
      .catch((e) => setErr(e.message || String(e)))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    const unsub = api.subscribeCreditAccounts(load);
    return unsub;
  }, []);

  const totalOwed = accounts.reduce((s, a) => s + a.balance, 0);
  const open = accounts.find((a) => a.id === openId) || null;

  const addAccount = async () => {
    if (!form.name.trim()) return;
    try {
      await api.addCreditAccount(form, user);
      setForm({ name: "", contact: "", phone: "" });
      setAdding(false);
      load();
    } catch (e) {
      showError({ title: "Couldn't add the account", message: e.message || String(e), hint: "ask whoever runs the database to run supabase/credit_accounts.sql." });
    }
  };

  if (open) {
    return <CreditStatement account={open} user={user} admin={admin} onBack={() => setOpenId(null)} onChanged={load} />;
  }

  return (
    <div className="bp-fade-up">
      <SectionTitle
        eyebrow="Garages & customers buying on credit"
        title="Credit Accounts"
        right={
          <button
            onClick={() => setAdding((v) => !v)}
            className="text-[#2563EB] text-xs font-semibold border border-[#DEE3E9] rounded-md px-3 py-1.5 hover:bg-[#EEF2F6] flex items-center gap-1.5"
          >
            <Plus size={13} /> {adding ? "Close" : "New account"}
          </button>
        }
      />

      {err && (
        <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 mb-4 text-xs flex items-start gap-2">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          Couldn't load accounts. Run <span className="font-mono mx-1">supabase/credit_accounts.sql</span> once, then reload.
        </div>
      )}

      {/* Total outstanding across all accounts. */}
      <div className="bg-[#1B2430] text-white rounded-lg p-4 mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Wallet size={20} className="text-[#F5B301]" />
          <span className="text-sm text-[#C6CBD3]">Total owed to us</span>
        </div>
        <span className="text-2xl font-extrabold tabular-nums">KES {totalOwed.toLocaleString()}</span>
      </div>

      {adding && (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4 space-y-3">
          <Field label="Garage / customer name *">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. ABC Motors" className={inputCls} autoFocus />
          </Field>
          <div className="flex gap-3">
            <div className="flex-1">
              <Field label="Contact person">
                <input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} placeholder="e.g. Peter" className={inputCls} />
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Phone">
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="07…" className={inputCls} />
              </Field>
            </div>
          </div>
          <button
            onClick={addAccount}
            disabled={!form.name.trim()}
            className="w-full bg-[#2563EB] text-white font-bold uppercase tracking-wide rounded-md py-2.5 text-sm disabled:opacity-50"
          >
            Create account
          </button>
        </div>
      )}

      {loading ? (
        <div className="text-[#5A6472] text-sm py-8 text-center">Loading…</div>
      ) : accounts.length === 0 ? (
        <div className="text-[#5A6472] text-sm py-8 text-center">No credit accounts yet. Add one above.</div>
      ) : (
        <div className="space-y-2">
          {accounts.map((a) => (
            <React.Fragment key={a.id}>
            <button
              onClick={() => setOpenId(a.id)}
              className="w-full text-left bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3 hover:border-[#2563EB] transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#1B2430] flex items-center gap-2">
                  <Building2 size={15} className="text-[#5A6472]" /> {a.name}
                </span>
                <span className={`font-extrabold tabular-nums ${a.balance > 0 ? "text-[#DC3B2E]" : "text-[#15926A]"}`}>
                  KES {a.balance.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between mt-1 text-xs text-[#5A6472]">
                <span>{a.contact || "—"}{a.phone ? ` · ${a.phone}` : ""}</span>
                <span>{a.balance > 0 ? "Owes us" : "Settled"}</span>
              </div>
            </button>
            {a.balance > 0 && a.phone && (
              <div className="-mt-1 mb-1 flex justify-end">
                <a
                  href={reminderLink(a.phone, reminderMessage({ shop: SHOP_INFO.branch.name, name: a.name, contact: a.contact, balance: a.balance }))}
                  target="_blank" rel="noopener noreferrer"
                  className="text-[#15926A] text-xs font-semibold border border-[#DEE3E9] rounded px-2.5 py-1 flex items-center gap-1 hover:bg-[#EEF2F6]"
                >
                  <MessageCircle size={12} /> Remind on WhatsApp
                </a>
              </div>
            )}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}

/* Statement for one credit account: charge/pay forms + full ledger. */
function CreditStatement({ account, user, admin, onBack, onChanged }) {
  const [txns, setTxns] = useState([]);
  const [mode, setMode] = useState(null);          // "charge" | "payment" | null
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("Cash");
  const [reference, setReference] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastReceipt, setLastReceipt] = useState(null);

  const loadTxns = () => api.fetchCreditTxns(account.id).then(setTxns).catch(() => setTxns([]));
  useEffect(() => { loadTxns(); }, [account.id]);

  const post = async () => {
    const amt = Number(amount) || 0;
    if (amt <= 0 || busy) return;
    setBusy(true);
    try {
      const newBalance = await api.postCreditTxn(
        { accountId: account.id, kind: mode, amount: amt, method, reference, description },
        user
      );
      const receipt = {
        kind: mode, amount: amt, method, reference, description,
        balanceAfter: newBalance, by: user,
      };
      setLastReceipt(receipt);
      setAmount(""); setReference(""); setDescription(""); setMode(null);
      loadTxns();
      onChanged && onChanged();
    } catch (e) {
      showError({ title: "Couldn't save", message: e.message || String(e) });
    } finally {
      setBusy(false);
    }
  };

  // Printable A4 statement of the whole account.
  /* The reminder knows how old the oldest unpaid money is, so it can say "more
     than 60 days" instead of only quoting a balance. */
  const reminderUrl = () =>
    reminderLink(
      account.phone,
      reminderMessage({
        shop: SHOP_INFO.branch.name, name: account.name, contact: account.contact,
        balance: account.balance, older: oldestBucket(agingOf(txns, account.balance)),
      })
    );
  const printStatement = () => {
    const now = new Date();
    const list = txns.slice().sort((x, y) => new Date(x.ts) - new Date(y.ts));
    const charged = list.filter((t) => t.kind === "charge").reduce((n, t) => n + t.amount, 0);
    const paidIn = list.filter((t) => t.kind === "payment").reduce((n, t) => n + t.amount, 0);
    const owing = account.balance > 0;
    const rows = list.map((t, idx) => `<tr>
        <td class="c n">${idx + 1}</td>
        <td class="nw">${shortDate(t.ts)}</td>
        <td>${t.kind === "charge" ? "Goods taken" : "Payment"}${t.description ? " — " + escapeHtml(t.description) : ""}${t.reference ? " (" + escapeHtml(t.reference) + ")" : ""}</td>
        <td class="r">${t.kind === "charge" ? t.amount.toLocaleString() : ""}</td>
        <td class="r ok">${t.kind === "payment" ? t.amount.toLocaleString() : ""}</td>
        <td class="r b">${t.balanceAfter.toLocaleString()}</td>
      </tr>`).join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Statement — ${escapeHtml(account.name)}</title>
<style>
  ${paperCss(shopAccent())}
  ${docCss(shopAccent())}
  .chips { margin:0 0 14px; }
  .chip { flex:1; }
</style></head>
<body><div class="wrap">
  <table class="top"><tr>
    <td>${shopBlock(SHOP_INFO)}</td>
    <td class="docbox">
      <div class="doct">Account Statement</div>
      <div class="docno">${longDate(now)}</div>
    </td>
  </tr></table>

  <table class="info"><tbody><tr>
    <td>
      <table class="box">
        <tr><th colspan="2">Account</th></tr>
        <tr><td>Name</td><td class="b">${escapeHtml(account.name)}</td></tr>
        ${account.contact ? `<tr><td>Contact</td><td>${escapeHtml(account.contact)}</td></tr>` : ""}
        ${account.phone ? `<tr><td>Phone</td><td>${escapeHtml(account.phone)}</td></tr>` : ""}
      </table>
    </td>
    <td>
      <table class="box">
        <tr><th colspan="2">Statement details</th></tr>
        <tr><td>Printed</td><td>${longDate(now)}</td></tr>
        ${list.length ? `<tr><td>Covers</td><td>${escapeHtml(periodOf(list))}</td></tr>` : ""}
        <tr><td>Entries</td><td>${list.length}</td></tr>
        <tr><td>Prepared by</td><td>${escapeHtml(user || "Staff")}</td></tr>
      </table>
    </td>
  </tr></tbody></table>

  <div class="chips">
    <div class="chip"><div class="k">Goods taken</div><div class="v">${docKes(charged)}</div></div>
    <div class="chip good"><div class="k">Paid</div><div class="v" style="color:#15926A">${docKes(paidIn)}</div></div>
    <div class="chip ${owing ? "bad" : "good"}"><div class="k">${owing ? "Balance owing" : "Balance"}</div><div class="v" style="color:${owing ? "#DC3B2E" : "#15926A"}">${docKes(account.balance)}</div></div>
  </div>

  <table class="items">
    <thead><tr><th class="c">#</th><th>Date</th><th>Detail</th><th class="r">Charge (KES)</th><th class="r">Paid (KES)</th><th class="r">Balance (KES)</th></tr></thead>
    <tbody>${rows || `<tr><td colspan="6" style="text-align:center;color:#5A6472;padding:24px;">No transactions yet.</td></tr>`}</tbody>
  </table>

  ${owing ? ageingHtml(agingOf(list, account.balance)) : ""}
  ${owing ? `<div class="words"><b>Balance in words</b>${escapeHtml(amountInWords(account.balance))}</div>
  <div class="terms">Please settle the balance owing of <b>${docKes(account.balance)}</b> at your earliest convenience. If anything on this statement looks wrong, tell us and we will check it against our records.</div>` : `<div class="terms">This account is settled. Thank you.</div>`}

  <table class="sign"><tr>
    <td><div class="line"></div>Prepared by: ${escapeHtml(user || "Staff")}</td>
    <td><div class="line"></div>Customer acknowledgment &amp; date</td>
  </tr></table>

  <div class="foot">${escapeHtml(SHOP_INFO.footer || "Thank you for your business.")}</div>
  <div class="mainshop">${mainLine(SHOP_INFO)}</div>
</div>
<script>window.onload=function(){setTimeout(function(){window.print();},250);};</script>
</body></html>`;
    openDocument(html);
  };

  // Small printable slip for a single charge/payment just recorded.
  const printSlip = (t) => {
    const b = SHOP_INFO.branch;
    const today = longDateTime(new Date());
    const isPay = t.kind === "payment";
    const tone = isPay ? "#15926A" : "#DC3B2E";
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${isPay ? "Payment" : "Credit"} slip — ${escapeHtml(account.name)}</title>
<style>
  body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1B2430;margin:0;padding:28px;}
  .wrap{max-width:420px;margin:0 auto;}
  .brand{font-size:20px;font-weight:800;text-transform:uppercase;text-align:center;letter-spacing:1px;border-bottom:2px solid ${shopAccent()};padding-bottom:8px;}
  .contact{color:#5A6472;font-size:11px;text-align:center;margin:6px 0 0;line-height:1.4;}
  .t{font-size:16px;font-weight:800;color:${tone};text-transform:uppercase;letter-spacing:2px;text-align:center;margin:14px 0 6px;}
  .stamp{display:block;width:max-content;margin:0 auto 10px;border:2px solid ${tone};color:${tone};font-weight:800;font-size:12px;letter-spacing:3px;padding:2px 12px;border-radius:6px;text-transform:uppercase;}
  .row{display:flex;justify-content:space-between;gap:12px;padding:6px 0;font-size:14px;border-bottom:1px dashed #DEE3E9;}
  .row span:last-child{text-align:right;}
  .lbl{color:#5A6472;}
  .big{font-size:20px;font-weight:800;}
  .words{margin-top:10px;padding:7px 10px;border:1px dashed #CBD3DC;border-radius:6px;font-size:12px;background:#F7F9FB;}
  .words b{color:#5A6472;font-size:10px;text-transform:uppercase;letter-spacing:1px;display:block;margin-bottom:2px;}
  .sig{margin-top:26px;display:flex;gap:16px;font-size:11px;color:#5A6472;}
  .sig div{flex:1;} .sig .line{border-bottom:1px solid #1B2430;height:26px;margin-bottom:4px;}
  .foot{margin-top:18px;color:#5A6472;font-size:11px;text-align:center;}
  @media print{body{padding:0;}}
  ${docCss(shopAccent())}
</style></head>
<body><div class="wrap">
  <div class="brand">${escapeHtml(b.name)}</div>
  <div class="contact">${[b.location, b.phone ? "Tel: " + b.phone : "", b.email].filter(Boolean).map(escapeHtml).join(" · ")}</div>
  <div class="t">${isPay ? "Payment Received" : "Goods on Credit"}</div>
  <span class="stamp">${isPay ? "Received" : "On credit"}</span>
  <div class="row"><span class="lbl">Account</span><span><b>${escapeHtml(account.name)}</b></span></div>
  ${account.phone ? `<div class="row"><span class="lbl">Phone</span><span>${escapeHtml(account.phone)}</span></div>` : ""}
  <div class="row"><span class="lbl">Date</span><span>${today}</span></div>
  ${t.description ? `<div class="row"><span class="lbl">Detail</span><span>${escapeHtml(t.description)}</span></div>` : ""}
  ${isPay ? `<div class="row"><span class="lbl">Method</span><span>${escapeHtml(t.method || "—")}</span></div>` : ""}
  ${t.reference ? `<div class="row"><span class="lbl">Reference</span><span>${escapeHtml(t.reference)}</span></div>` : ""}
  <div class="row"><span class="lbl">${isPay ? "Amount paid" : "Amount taken"}</span><span class="big">KES ${t.amount.toLocaleString()}</span></div>
  <div class="row"><span class="lbl">Balance now</span><span class="big">KES ${t.balanceAfter.toLocaleString()}</span></div>
  <div class="row"><span class="lbl">Served by</span><span>${escapeHtml(t.by || "Staff")}</span></div>
  <div class="words"><b>Amount in words</b>${escapeHtml(amountInWords(t.amount))}</div>
  <div class="sig"><div><div class="line"></div>Served by</div><div><div class="line"></div>${isPay ? "Paid by" : "Received by (name &amp; sign)"}</div></div>
  <div class="foot">Thank you. Keep this slip as your record.</div>
</div>
<script>window.onload=function(){setTimeout(function(){window.print();},250);};</script>
</body></html>`;
    openDocument(html);
  };

  return (
    <div className="bp-fade-up">
      <button onClick={onBack} className="flex items-center gap-1.5 text-[#5A6472] text-sm font-semibold mb-3 hover:text-[#2563EB]">
        <ArrowLeft size={16} /> All accounts
      </button>

      <div className="bg-[#1B2430] text-white rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-lg font-extrabold flex items-center gap-2"><Building2 size={18} /> {account.name}</div>
            <div className="text-xs text-[#C6CBD3] mt-0.5">{account.contact || "—"}{account.phone ? ` · ${account.phone}` : ""}</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[#C6CBD3] uppercase tracking-wide">Balance owing</div>
            <div className={`text-2xl font-extrabold tabular-nums ${account.balance > 0 ? "text-[#F5B301]" : "text-[#4ADE80]"}`}>
              KES {account.balance.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Just-recorded slip prompt. */}
      {lastReceipt && (
        <div className="bg-[#E6F6EF] border border-[#15926A] text-[#15926A] rounded-md p-3 mb-4 text-sm flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Check size={15} /> Recorded {lastReceipt.kind === "payment" ? "payment" : "goods"} of KES {lastReceipt.amount.toLocaleString()}.
          </span>
          <button onClick={() => printSlip(lastReceipt)} className="text-[#15926A] font-semibold border border-[#15926A] rounded px-2.5 py-1 text-xs flex items-center gap-1 hover:bg-[#15926A11]">
            <Printer size={12} /> Slip
          </button>
        </div>
      )}

      {/* Charge / Payment buttons. */}
      <div className="flex gap-3 mb-3">
        <button
          onClick={() => { setMode(mode === "charge" ? null : "charge"); setAmount(""); setReference(""); setDescription(""); }}
          className={`flex-1 rounded-md py-3 font-bold uppercase tracking-wide text-sm border flex items-center justify-center gap-2 ${mode === "charge" ? "bg-[#DC3B2E] text-white border-[#DC3B2E]" : "border-[#DC3B2E] text-[#DC3B2E]"}`}
        >
          <CreditCard size={16} /> Took goods
        </button>
        <button
          onClick={() => { setMode(mode === "payment" ? null : "payment"); setAmount(""); setReference(""); setDescription(""); }}
          className={`flex-1 rounded-md py-3 font-bold uppercase tracking-wide text-sm border flex items-center justify-center gap-2 ${mode === "payment" ? "bg-[#15926A] text-white border-[#15926A]" : "border-[#15926A] text-[#15926A]"}`}
        >
          <Wallet size={16} /> Made payment
        </button>
      </div>

      {mode && (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4 space-y-3">
          <Field label={mode === "charge" ? "Amount of goods taken (KES)" : "Amount paid (KES)"}>
            <input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className={inputCls} autoFocus />
          </Field>
          {mode === "payment" && (
            <Field label="How did they pay?">
              <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
                <option>Cash</option>
                <option>Cheque</option>
                <option>Paybill</option>
                <option>Bank transfer</option>
              </select>
            </Field>
          )}
          <Field label={mode === "charge" ? "What was taken? (optional)" : "Reference — cheque no / paybill code (optional)"}>
            {mode === "charge" ? (
              <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. 2 brake pads, 1 filter" className={inputCls} />
            ) : (
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. Cheque 004821" className={inputCls} />
            )}
          </Field>
          <button
            onClick={post}
            disabled={(Number(amount) || 0) <= 0 || busy}
            className={`w-full font-bold uppercase tracking-wide rounded-md py-2.5 text-sm text-white disabled:opacity-50 ${mode === "charge" ? "bg-[#DC3B2E]" : "bg-[#15926A]"}`}
          >
            {busy ? "Saving…" : mode === "charge" ? "Add to balance" : "Reduce balance"}
          </button>
        </div>
      )}

      <div className="flex items-center justify-between mb-2">
        <div className="text-[#2563EB] text-[11px] font-bold tracking-[0.2em] uppercase">Statement</div>
        <div className="flex items-center gap-2">
          {account.balance > 0 && account.phone && (
            <a
              href={reminderUrl()} target="_blank" rel="noopener noreferrer"
              className="text-[#15926A] text-xs font-semibold border border-[#DEE3E9] rounded px-2.5 py-1 flex items-center gap-1 hover:bg-[#EEF2F6]"
            >
              <MessageCircle size={12} /> Remind
            </a>
          )}
          <button onClick={printStatement} className="text-[#5A6472] text-xs font-semibold border border-[#DEE3E9] rounded px-2.5 py-1 flex items-center gap-1 hover:bg-[#EEF2F6]">
            <Printer size={12} /> Print statement
          </button>
        </div>
      </div>

      {txns.length === 0 ? (
        <div className="text-[#5A6472] text-sm py-8 text-center">No transactions yet.</div>
      ) : (
        <div className="space-y-2">
          {txns.map((t) => {
            const charge = t.kind === "charge";
            return (
              <div key={t.id} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded ${charge ? "bg-[#DC3B2E22] text-[#DC3B2E]" : "bg-[#15926A22] text-[#15926A]"}`}>
                    {charge ? "Took goods" : `Paid · ${t.method || "—"}`}
                  </span>
                  <span className={`font-bold tabular-nums ${charge ? "text-[#DC3B2E]" : "text-[#15926A]"}`}>
                    {charge ? "+" : "−"} KES {t.amount.toLocaleString()}
                  </span>
                </div>
                {(t.description || t.reference) && (
                  <div className="text-sm text-[#1B2430] mt-1">{t.description || t.reference}</div>
                )}
                <div className="flex items-center justify-between mt-1 text-xs text-[#5A6472]">
                  <span>Balance: KES {t.balanceAfter.toLocaleString()}{t.by ? ` · ${t.by}` : ""}</span>
                  <span className="flex items-center gap-2">
                    {fmtDateTime(t.ts)}
                    <button onClick={() => printSlip(t)} className="text-[#5A6472] hover:text-[#2563EB]" title="Print slip"><Printer size={13} /></button>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ======================= BRANCH TRANSFERS =======================
   A plain log of stock moving between branches — taken to another
   branch, or received from one. LOG ONLY: does not change stock counts. */
export function TransfersTab({ items, user, admin }) {
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  /* Set when the table this screen writes into has never been created. Kept
     apart from `err` because it is not an error — see src/SetupNotice.jsx. */
  const [setup, setSetup] = useState(null);
  const [lastErr, setLastErr] = useState(null);
  const [form, setForm] = useState({ direction: "out", otherBranch: "", code: "", item: "", qty: "1", note: "" });
  /* Moving stock for real, as opposed to noting that it moved. The shops it can go to
     come from the database (supabase/stock_from_main.sql); an empty list means that file
     has not been run or this account is not in the main shop's group, and the move
     button simply does not appear. */
  const [group, setGroup] = useState([]);
  const [moving, setMoving] = useState(false);
  const [mv, setMv] = useState({ toShop: "", code: "", qty: "1", when: todayYmd(), note: "" });
  const [partQ, setPartQ] = useState("");
  const [mvBusy, setMvBusy] = useState(false);
  const [mvMsg, setMvMsg] = useState("");
  useEffect(() => { api.fetchStockGroup().then(setGroup).catch(() => setGroup([])); }, []);
  const here = group.find((g) => g.id === currentShopId());
  const canMove = Boolean(here?.canMoveOut);
  const dests = group.filter((g) => g.id !== here?.id);
  const mvPart = items.find((i) => i.code === mv.code) || null;
  const mvResults = useMemo(() => {
    const w = partQ.toLowerCase().split(/\s+/).filter(Boolean);
    if (!w.length || mvPart) return [];
    return items.filter((i) => {
      const hay = [i.code, i.name, i.brand, i.model, i.series, i.side, i.variant, i.color].join(" ").toLowerCase();
      return (i.qty || 0) > 0 && w.every((x) => hay.includes(x));
    }).slice(0, 8);
  }, [items, partQ, mvPart]);
  const mvQty = Math.floor(Number(mv.qty) || 0);
  const mvOk = Boolean(mvPart && mv.toShop && mvQty >= 1 && mvQty <= (mvPart?.qty || 0));

  const doMove = async () => {
    if (!mvOk || mvBusy) return;
    setMvBusy(true); setMvMsg("");
    try {
      const r = await api.transferStock({
        fromShop: here.id, toShop: mv.toShop, code: mvPart.code, qty: mvQty, note: mv.note,
        when: mv.when && mv.when !== todayYmd() ? new Date(`${mv.when}T12:00`) : null,
      }, user);
      setMvMsg(`Moved ${mvQty} × ${r.item} to ${r.toName}. ${r.fromLeft} left here.`);
      setMv({ toShop: mv.toShop, code: "", qty: "1", when: todayYmd(), note: "" });
      setPartQ("");
      load();
    } catch (e) {
      showError({ title: "Couldn't move the stock", message: e.message || String(e) });
    } finally { setMvBusy(false); }
  };

  const load = () =>
    api.fetchTransfers()
      .then((t) => { setRows(t); setErr(""); setSetup(null); })
      .catch((e) => {
        const s = setupFor(e, "transfers");
        setLastErr(e);
        setSetup(s);
        setErr(s ? "" : e.message || String(e));
      })
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    const unsub = api.subscribeTransfers(load);
    return unsub;
  }, []);

  const save = async () => {
    if (!form.item.trim() || (Number(form.qty) || 0) <= 0) return;
    try {
      await api.addTransfer(form, user);
      setForm({ direction: form.direction, otherBranch: "", code: "", item: "", qty: "1", note: "" });
      setAdding(false);
      load();
    } catch (e) {
      /* If the table isn't there, say the one useful thing instead of a raw
         Postgres message — and let the screen redraw as the setup notice. */
      const s = setupFor(e, "transfers");
      if (s) { setLastErr(e); setSetup(s); setAdding(false); return; }
      showError({ title: "Couldn't save the transfer", message: e.message || String(e) });
    }
  };

  const remove = async (id) => {
    const ok = await askConfirm({
      title: "Delete this transfer record?",
      message: "The record is removed from the list.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try { await api.deleteTransfer(id); load(); }
    catch (e) { showError({ title: "Couldn't delete the transfer", message: e.message || String(e) }); }
  };

  return (
    <div className="bp-fade-up">
      <SectionTitle
        eyebrow={canMove ? "Stock moved between shops, with dates" : "Stock moved between branches (record only)"}
        title="Branch Transfers"
        right={
          <div className="flex flex-wrap gap-2">
            {canMove && (
              <button
                onClick={() => { setMoving((v) => !v); setAdding(false); setMvMsg(""); }}
                className="bg-[#2563EB] text-white text-xs font-semibold rounded-md px-3 py-1.5 flex items-center gap-1.5"
              >
                <ArrowRightLeft size={13} /> {moving ? "Close" : "Move stock"}
              </button>
            )}
            <button
              onClick={() => { setAdding((v) => !v); setMoving(false); }}
              className="text-[#2563EB] text-xs font-semibold border border-[#DEE3E9] rounded-md px-3 py-1.5 hover:bg-[#EEF2F6] flex items-center gap-1.5"
            >
              <Plus size={13} /> {adding ? "Close" : "Record transfer"}
            </button>
          </div>
        }
      />

      {/* The setup step takes the whole screen. Showing the form above a table
          that cannot be written to just means the first record typed into it is
          lost. */}
      {setup ? (
        <SetupNotice step={setup} admin={admin} error={lastErr} />
      ) : (
      <>
      <div className="bg-[#FFF7E6] border border-[#E0A400] text-[#8A6400] rounded-md p-3 mb-4 text-xs flex items-start gap-2">
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
        {canMove ? (
          <span>“Record transfer” is a note only — it does <b>not</b> change your stock counts. To move pieces from this shelf to another shop’s, use <b>Move stock</b>.</span>
        ) : (
          <span>This is a record only — it does <b className="mx-1">not</b> change your stock counts. Use “Sell” or “Add Stock” to adjust quantities.</span>
        )}
      </div>

      {mvMsg && (
        <div className="bg-[#E6F6EF] border border-[#15926A] text-[#15926A] rounded-md p-3 mb-4 text-xs font-semibold flex items-start gap-2">
          <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> {mvMsg}
        </div>
      )}

      {moving && canMove && (
        <div className="bg-[#FFFFFF] border border-[#2563EB] rounded-lg p-4 mb-4 space-y-3">
          <div className="text-sm font-bold text-[#1B2430]">Move stock from {here.name}</div>
          <Field label="Which part?">
            {mvPart ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-[#DEE3E9] bg-[#EEF2F6] px-3 py-2 text-sm">
                <span className="min-w-0 truncate"><b>{mvPart.name || `${mvPart.brand} ${mvPart.model}`}</b> <span className="text-[#5A6472]">· {mvPart.code} · {mvPart.qty} here</span></span>
                <button onClick={() => { setMv({ ...mv, code: "" }); setPartQ(""); }} className="shrink-0 text-xs font-bold text-[#2563EB]">Change</button>
              </div>
            ) : (
              <>
                <input value={partQ} onChange={(e) => setPartQ(e.target.value)} placeholder="Type the part, e.g. Fielder headlight" className={inputCls} />
                {mvResults.map((i) => (
                  <button key={i.code} onClick={() => setMv({ ...mv, code: i.code, qty: "1" })} className="mt-1 w-full rounded-md border border-[#DEE3E9] px-3 py-2 text-left text-sm">
                    <b>{i.name || `${i.brand} ${i.model}`}</b> <span className="text-[#5A6472]">· {i.code} · {i.qty} in stock</span>
                  </button>
                ))}
                {partQ.trim() && mvResults.length === 0 && <div className="mt-1 text-xs text-[#5A6472]">Nothing in stock here matches that.</div>}
              </>
            )}
          </Field>
          <Field label="Move it to which shop?">
            <select value={mv.toShop} onChange={(e) => setMv({ ...mv, toShop: e.target.value })} className={inputCls}>
              <option value="">Choose a shop…</option>
              {dests.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </Field>
          <div className="flex gap-3">
            <div className="w-28">
              <Field label={mvPart ? `Quantity (max ${mvPart.qty})` : "Quantity"}>
                <input type="number" min="1" max={mvPart?.qty || undefined} value={mv.qty} onChange={(e) => setMv({ ...mv, qty: e.target.value })} className={inputCls + " text-center"} />
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Date it moved">
                <input type="date" max={todayYmd()} value={mv.when} onChange={(e) => setMv({ ...mv, when: e.target.value })} className={inputCls} />
              </Field>
            </div>
          </div>
          <Field label="Note (optional)">
            <input value={mv.note} onChange={(e) => setMv({ ...mv, note: e.target.value })} placeholder="e.g. restocking City Beans" className={inputCls} />
          </Field>
          {mvPart && mv.toShop && mvQty >= 1 && (
            <p className="text-[12px] text-[#5A6472]">
              {mvQty} × {mvPart.name || mvPart.code} leaves {here.name} ({mvPart.qty} → {Math.max(0, mvPart.qty - mvQty)}) and is added to {dests.find((g) => g.id === mv.toShop)?.name}, dated {mv.when}. Both shops’ ledgers record it.
            </p>
          )}
          <button onClick={doMove} disabled={!mvOk || mvBusy} className="w-full bg-[#2563EB] text-white font-bold uppercase tracking-wide rounded-md py-2.5 text-sm disabled:opacity-50">
            {mvBusy ? "Moving…" : "Move stock"}
          </button>
        </div>
      )}

      {err && (
        <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 mb-4 text-xs flex items-start gap-2">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          Couldn't load transfers — {err}
        </div>
      )}

      {adding && (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4 space-y-3">
          <Field label="Direction">
            <div className="flex gap-2">
              {[
                { v: "out", label: "Taken to another branch" },
                { v: "in", label: "Received from a branch" },
              ].map((o) => {
                const active = form.direction === o.v;
                return (
                  <button
                    key={o.v}
                    type="button"
                    onClick={() => setForm({ ...form, direction: o.v })}
                    className={`flex-1 rounded-md py-2.5 text-sm font-semibold border ${active ? "bg-[#2563EB] text-white border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label={form.direction === "out" ? "Which branch received it?" : "Which branch sent it?"}>
            <input value={form.otherBranch} onChange={(e) => setForm({ ...form, otherBranch: e.target.value })} placeholder="e.g. Main Shop" className={inputCls} />
          </Field>
          <Field label="Item / part">
            <input value={form.item} onChange={(e) => setForm({ ...form, item: e.target.value })} list="transfer-parts" placeholder="Part name or description" className={inputCls} />
          </Field>
          <datalist id="transfer-parts">
            {items.slice(0, 300).map((it) => (
              <option key={it.code} value={it.name || `${it.brand} ${it.model}`} />
            ))}
          </datalist>
          <div className="flex gap-3">
            <div className="w-28">
              <Field label="Quantity">
                <input type="number" min="1" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} className={inputCls + " text-center"} />
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Note (optional)">
                <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. urgent order for client" className={inputCls} />
              </Field>
            </div>
          </div>
          <button
            onClick={save}
            disabled={!form.item.trim() || (Number(form.qty) || 0) <= 0}
            className="w-full bg-[#2563EB] text-white font-bold uppercase tracking-wide rounded-md py-2.5 text-sm disabled:opacity-50"
          >
            Save record
          </button>
        </div>
      )}

      {loading ? (
        <div className="text-[#5A6472] text-sm py-8 text-center">Loading…</div>
      ) : rows.length === 0 ? (
        <div className="text-[#5A6472] text-sm py-8 text-center">No transfers recorded yet.</div>
      ) : (
        <div className="space-y-2">
          {rows.map((t) => {
            const out = t.direction === "out";
            return (
              <div key={t.id} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded ${out ? "bg-[#DC3B2E22] text-[#DC3B2E]" : "bg-[#15926A22] text-[#15926A]"}`}>
                      {out ? "Taken out" : "Received"}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${t.moved ? "bg-[#2563EB22] text-[#2563EB]" : "bg-[#6B748022] text-[#5A6472]"}`}>
                      {t.moved ? "Stock moved" : "Record only"}
                    </span>
                  </span>
                  <span className="font-bold tabular-nums text-[#1B2430]">Qty {t.qty}</span>
                </div>
                <div className="text-sm text-[#1B2430] mt-1 font-semibold">{t.item}</div>
                <div className="flex items-center justify-between mt-1 text-xs text-[#5A6472]">
                  <span>
                    {out ? "To" : "From"}: {t.otherBranch || "—"}{t.note ? ` · ${t.note}` : ""}{t.by ? ` · ${t.by}` : ""}
                  </span>
                  <span className="flex items-center gap-2">
                    {fmtDateTime(t.ts)}
                    {/* A move changed two shelves. Deleting the line would leave both counts
                        changed and nothing to explain why, so it can only be undone by moving
                        the pieces back. */}
                    {!t.moved && <button onClick={() => remove(t.id)} className="text-[#5A6472] hover:text-[#DC3B2E]" title="Delete record"><Trash2 size={13} /></button>}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </>
      )}
    </div>
  );
}

/* ======================= CUSTOMER REQUESTS =======================
   What people ask for when they walk in. One tap-fast line per ask — what they
   wanted, whether the shop had it — and a ranking of the most-asked things, with the
   ones the shop did NOT have pulled out, because those are the sales that walked
   away. A notebook only: it never touches stock counts. Logic lives in
   lib/requests.js; the table is public.customer_requests (api.js, supabase/customer_requests.sql). */
export function RequestsTab({ items = [], user, admin }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  /* Set when the table has never been created — see src/SetupNotice.jsx. Not an
     error, so kept apart from `err`. */
  const [setup, setSetup] = useState(null);
  const [lastErr, setLastErr] = useState(null);
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState("none");
  const [touched, setTouched] = useState(false); // staff picked an outcome themselves
  const [more, setMore] = useState(false);
  const [car, setCar] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  /* The tap-instead-of-type choices (see src/lib/requestPicks.js). Several can be
     ticked and each becomes its own request line. */
  const [chosen, setChosen] = useState([]);
  const [otherOn, setOtherOn] = useState(false);
  const [otherText, setOtherText] = useState("");
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState("");
  const [days, setDays] = useState(30);
  const [onlyMissed, setOnlyMissed] = useState(false);
  const [shown, setShown] = useState(15);

  const load = () =>
    api.fetchCustomerRequests()
      .then((r) => { setRows(r); setErr(""); setSetup(null); })
      .catch((e) => {
        const s = setupFor(e, "customer_requests");
        setLastErr(e);
        setSetup(s);
        setErr(s ? "" : e.message || String(e));
      })
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    return api.subscribeCustomerRequests(load);
  }, []);

  const requestSelector = useMemo(() => requestPickFor(text), [text]);
  /* A different part word means a different set of choices: whatever was ticked for
     the old one must not follow the person onto the new one and be saved with it. */
  useEffect(() => { setChosen([]); setOtherOn(false); setOtherText(""); }, [requestSelector?.key]);

  /* What will actually be recorded, and the shelf checked against THAT — not against
     the half-typed words before a side was chosen. "Rear bumper" is a different
     question from "bumper". */
  const lines = useMemo(
    () => buildRequestLines(text, requestSelector, chosen, otherOn, otherText),
    [text, requestSelector, chosen, otherOn, otherText]
  );
  const checks = useMemo(
    () => lines.map((l) => {
      const m = matchStock(l, items);
      return { text: l, matches: m, inStock: m.some((x) => Number(x.qty || 0) > 0) };
    }),
    [lines, items]
  );
  const matches = checks[0]?.matches || [];
  const stockNote = stockLine(matches);
  const inStock = checks.length > 0 && checks.every((c) => c.inStock);

  // Until staff choose, the outcome follows what the shelf says.
  useEffect(() => {
    if (!touched) setOutcome(text.trim() && inStock ? "sold" : "none");
  }, [text, inStock, touched]);

  const ranked = useMemo(
    () => rankRequests(rows, { sinceDays: days, onlyMissed }),
    [rows, days, onlyMissed]
  );
  const totalAsks = useMemo(() => rankRequests(rows, { sinceDays: days }).reduce((s, g) => s + g.count, 0), [rows, days]);
  const missedAsks = useMemo(() => rankRequests(rows, { sinceDays: days }).reduce((s, g) => s + g.missed, 0), [rows, days]);

  const suggestions = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const g of rankRequests(rows)) { if (g.label && !seen.has(g.label)) { seen.add(g.label); out.push(g.label); } }
    for (const it of items.slice(0, 200)) {
      const n = it.name || [it.brand, it.model, it.series].filter(Boolean).join(" ");
      if (n && !seen.has(n)) { seen.add(n); out.push(n); }
    }
    return out.slice(0, 300);
  }, [rows, items]);

  const record = async (row) => {
    setSaving(true);
    try {
      await api.addCustomerRequest(row, user);
      await load();
      setFlash("Recorded");
      setTimeout(() => setFlash(""), 1800);
      return true;
    } catch (e) {
      const s = setupFor(e, "customer_requests");
      if (s) { setLastErr(e); setSetup(s); return false; }
      showError({ title: "Couldn't record that", message: e.message || String(e) });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!text.trim() || !lines.length) return;
    if (otherOn && !otherText.trim() && requestSelector) {
      showError({ title: "Say which one", message: "You chose Other — type what the customer asked for in the box, or untick Other." });
      return;
    }
    /* One line per thing asked for. If staff picked an outcome themselves it applies
       to every line; otherwise each line gets what ITS shelf says. */
    let ok = true;
    for (const c of checks) {
      ok = await record({ text: c.text, outcome: touched ? outcome : c.inStock ? "sold" : "none", car, phone, note });
      if (!ok) break;
    }
    if (ok) {
      setText(""); setCar(""); setPhone(""); setNote(""); setChosen([]); setOtherOn(false); setOtherText("");
      setTouched(false); setMore(false);
    }
  };

  // "Asked again" for something already on the board: one tap, no typing.
  const again = (g) => {
    const has = matchStock(g.label, items).some((m) => Number(m.qty || 0) > 0);
    record({ text: g.label, outcome: has ? "sold" : "none", car: g.car });
  };

  const remove = async (r) => {
    const ok = await askConfirm({
      title: "Delete this line?",
      message: `"${r.text}" is taken out of the count.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try { await api.deleteCustomerRequest(r.id); load(); }
    catch (e) { showError({ title: "Couldn't delete it", message: e.message || String(e) }); }
  };

  const badge = {
    sold: "bg-[#15926A22] text-[#15926A]",
    had: "bg-[#2E86DE22] text-[#2E86DE]",
    none: "bg-[#DC3B2E22] text-[#DC3B2E]",
  };
  const label = Object.fromEntries(REQUEST_OUTCOMES.map((o) => [o.key, o.label]));

  return (
    <div className="bp-fade-up">
      <SectionTitle eyebrow="What customers ask for at the counter" title="Customer Requests" />

      {setup ? (
        <SetupNotice step={setup} admin={admin} error={lastErr} />
      ) : (
      <>

      {err && (
        <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 mb-4 text-xs flex items-start gap-2">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" /> Couldn't load requests — {err}
        </div>
      )}

      {/* ---- record one ---- */}
      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-4 space-y-3">
        <Field label="What did the customer ask for?">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") save(); }}
            list="request-suggestions"
            placeholder="e.g. Toyota Premio headlight"
            className={inputCls}
          />
          <datalist id="request-suggestions">
            {suggestions.map((s) => <option key={s} value={s} />)}
          </datalist>
        </Field>

        {requestSelector && text.trim() && (
          <div className="rounded-md border border-[#DEE3E9] p-3 space-y-2">
            <div className="text-xs font-bold text-[#1B2430]">{requestSelector.title} — tap instead of typing</div>
            <div className="flex flex-wrap gap-2">
              {[
                ...requestSelector.options.map((o) => ({ key: o, label: o })),
                ...(requestSelector.both ? [{ key: "__both__", label: requestSelector.bothLabel || "Both" }] : []),
              ].map((o) => {
                const on = o.key === "__both__"
                  ? requestSelector.both.every((l) => chosen.includes(l))
                  : chosen.includes(o.key);
                return (
                  <button key={o.key} type="button"
                    onClick={() => setChosen((c) => toggleChoice(requestSelector, c, o.key))}
                    className={`rounded-full px-3 py-2 text-xs font-semibold border ${on ? "bg-[#2563EB] text-white border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`}>
                    {o.label}
                  </button>
                );
              })}
              <button type="button" onClick={() => setOtherOn((v) => !v)}
                className={`rounded-full px-3 py-2 text-xs font-semibold border ${otherOn ? "bg-[#2563EB] text-white border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"}`}>
                Other…
              </button>
            </div>
            {otherOn && (
              <input value={otherText} onChange={(e) => setOtherText(e.target.value)}
                placeholder="Type what they asked for, e.g. Transmission filter" className={inputCls} />
            )}
            {lines.length > 1 && (
              <div className="text-[11px] text-[#5A6472]">
                This records {lines.length} requests: {lines.join(" · ")}
              </div>
            )}
          </div>
        )}

        {text.trim() && checks.length > 1 && (
          <div className="space-y-1">
            {checks.map((c) => (
              <div key={c.text} className={`text-xs rounded-md px-3 py-2 border ${
                c.inStock ? "bg-[#E8F6F0] border-[#15926A] text-[#15926A]" : "bg-[#FFF7E6] border-[#E0A400] text-[#8A6400]"
              }`}>
                <b>{c.text}</b> · {c.matches.length ? stockLine(c.matches) : "Not found in the stock list"}
              </div>
            ))}
          </div>
        )}
        {text.trim() && checks.length <= 1 && (
          <div className={`text-xs rounded-md px-3 py-2 border ${
            inStock ? "bg-[#E8F6F0] border-[#15926A] text-[#15926A]" : "bg-[#FFF7E6] border-[#E0A400] text-[#8A6400]"
          }`}>
            {matches.length
              ? <><b>{stockNote}</b> · {matches[0].name || [matches[0].brand, matches[0].model].filter(Boolean).join(" ")}{matches[0].location ? ` · shelf ${matches[0].location}` : ""}</>
              : "Not found in the stock list"}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {REQUEST_OUTCOMES.map((o) => {
            const on = outcome === o.key;
            return (
              <button
                key={o.key}
                type="button"
                onClick={() => { setOutcome(o.key); setTouched(true); }}
                className={`rounded-md py-2.5 px-1 text-xs font-semibold border leading-tight ${
                  on ? "bg-[#2563EB] text-white border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"
                }`}
              >
                {o.label}
              </button>
            );
          })}
        </div>

        <button type="button" onClick={() => setMore((v) => !v)} className="text-xs font-semibold text-[#2563EB]">
          {more ? "− Fewer details" : "+ Car, phone or note (optional)"}
        </button>
        {more && (
          <div className="space-y-3">
            <Field label="Car">
              <input value={car} onChange={(e) => setCar(e.target.value)} placeholder="e.g. 2014 Toyota Premio" className={inputCls} />
            </Field>
            <Field label="Customer phone" hint="So you can call when it arrives.">
              <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="07…" className={inputCls} />
            </Field>
            <Field label="Note">
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. wants genuine, left side" className={inputCls} />
            </Field>
          </div>
        )}

        <button
          onClick={save}
          disabled={!text.trim() || saving}
          className="w-full bg-[#2563EB] text-white font-bold uppercase tracking-wide rounded-md py-2.5 text-sm disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
          {flash || (lines.length > 1 ? `Record ${lines.length} requests` : "Record request")}
        </button>
      </div>

      {/* ---- the board ---- */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="text-[#1B2430] font-bold text-sm flex items-center gap-1.5">
          <TrendingUp size={15} className="text-[#2563EB]" /> Most asked for
        </div>
        <div className="flex gap-1">
          {[[7, "7 days"], [30, "30 days"], [0, "All"]].map(([d, l]) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`text-xs font-semibold rounded-full px-3 py-1 border ${
                days === d ? "bg-[#2563EB] text-white border-[#2563EB]" : "border-[#DEE3E9] text-[#5A6472]"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {totalAsks > 0 && (
        <div className="text-xs text-[#5A6472] mb-2">
          {totalAsks} request{totalAsks !== 1 ? "s" : ""} · we didn't have it <b className="text-[#DC3B2E]">{missedAsks}</b> time{missedAsks !== 1 ? "s" : ""}
        </div>
      )}

      <label className="flex items-center gap-2 text-xs text-[#5A6472] mb-3">
        <input type="checkbox" checked={onlyMissed} onChange={(e) => setOnlyMissed(e.target.checked)} />
        Only things we didn't have (what to stock up on)
      </label>

      {loading ? (
        <div className="text-[#5A6472] text-sm py-8 text-center">Loading…</div>
      ) : ranked.length === 0 ? (
        <div className="text-[#5A6472] text-sm py-8 text-center">
          {rows.length ? "Nothing in this period." : "No requests recorded yet. Add the first one above."}
        </div>
      ) : (
        <div className="space-y-2 mb-6">
          {ranked.slice(0, 30).map((g, i) => {
            const units = matchStock(g.label, items).reduce((s, m) => s + Math.max(0, Number(m.qty || 0)), 0);
            const stockUp = g.missed >= 2 && units === 0;
            return (
              <div key={g.key} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 shrink-0 rounded-full bg-[#EEF2F6] text-[#5A6472] text-xs font-bold flex items-center justify-center">{i + 1}</div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-[#1B2430] leading-snug break-words">{g.label}</div>
                    {g.car && <div className="text-[11px] text-[#5A6472]">{g.car}</div>}
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-[#2563EB1A] text-[#2563EB]">Asked {g.count}×</span>
                      {g.missed > 0 && (
                        <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-[#DC3B2E22] text-[#DC3B2E]">Didn't have {g.missed}×</span>
                      )}
                      <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-[#EEF2F6] text-[#5A6472]">
                        {units > 0 ? `${units} in stock` : "Out of stock"}
                      </span>
                      {stockUp && (
                        <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-[#FFF7E6] text-[#8A6400]">Worth stocking</span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#5A6472] mt-1">Last asked {fmtDateTime(new Date(g.lastTs).toISOString())}</div>
                  </div>
                  <button
                    onClick={() => again(g)}
                    disabled={saving}
                    className="shrink-0 text-xs font-bold text-[#2563EB] border border-[#DEE3E9] rounded-md px-2.5 py-1.5 hover:bg-[#EEF2F6] disabled:opacity-50"
                    title="Somebody asked for this again"
                  >
                    +1
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ---- latest lines ---- */}
      {rows.length > 0 && (
        <>
          <div className="text-[#1B2430] font-bold text-sm mb-2">Latest requests</div>
          <div className="space-y-2">
            {rows.slice(0, shown).map((r) => (
              <div key={r.id} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded ${badge[r.outcome] || badge.none}`}>
                    {label[r.outcome] || "Didn't have it"}
                  </span>
                  <span className="text-xs text-[#5A6472]">{fmtDateTime(r.ts)}</span>
                </div>
                <div className="text-sm text-[#1B2430] font-semibold mt-1 break-words">{r.text}</div>
                <div className="flex items-center justify-between mt-1 text-xs text-[#5A6472]">
                  <span className="min-w-0 break-words">
                    {[r.car, r.phone, r.note, r.by].filter(Boolean).join(" · ") || "—"}
                  </span>
                  <button onClick={() => remove(r)} className="text-[#5A6472] hover:text-[#DC3B2E] shrink-0 ml-2" title="Delete line">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          {rows.length > shown && (
            <button onClick={() => setShown((n) => n + 20)} className="w-full mt-3 text-sm font-semibold text-[#2563EB] border border-[#DEE3E9] rounded-md py-2.5">
              Show more
            </button>
          )}
        </>
      )}
      </>
      )}
    </div>
  );
}

/* Read-only list of previously saved quotes with their status. */
function PastQuotes({ past, onMakeReceipt }) {
  const statusCls = {
    Sent: "bg-[#2E86DE22] text-[#2E86DE]",
    Accepted: "bg-[#15926A22] text-[#15926A]",
    Rejected: "bg-[#DC3B2E22] text-[#DC3B2E]",
    Converted: "bg-[#15926A22] text-[#15926A]",
    Draft: "bg-[#6B748022] text-[#5A6472]",
  };
  if (past.length === 0) {
    return <div className="text-[#5A6472] text-sm py-8 text-center">No saved quotes yet.</div>;
  }
  return (
    <div className="space-y-2">
      {past.map((q) => (
        <div key={q.id} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-md p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-sm font-bold text-[#2563EB]">{q.number}</span>
            <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded ${statusCls[q.status] || statusCls.Draft}`}>
              {q.status}
            </span>
          </div>
          <div className="flex items-center justify-between mt-1 text-sm">
            <span className="text-[#1B2430]">{q.customer || "—"}</span>
            <span className="text-[#2563EB] font-bold tabular-nums">KES {q.total.toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between mt-1 text-xs text-[#5A6472]">
            <span>{q.lines.length} item(s){q.phone ? ` · ${q.phone}` : ""}</span>
            <span>{fmtDateTime(q.ts)}</span>
          </div>

          {/* The customer came back and paid. Their parts and prices were agreed
              on this quote, and typing the same list again off the printed page
              is the one moment in the day where a slip changes what somebody is
              charged. The discount comes across too — it was agreed with them,
              and dropping it charges them more than the paper they are holding.

              An already-converted quote keeps the button. A customer can come
              back for the same parts twice, and refusing would send staff back to
              typing it by hand. */}
          {onMakeReceipt && q.lines.length > 0 && (
            <button
              type="button"
              onClick={() => onMakeReceipt({ ...quoteToDraft(q), key: `quote-${q.id}` })}
              className="mt-2 w-full text-xs font-bold uppercase tracking-wide text-[#2563EB] border border-[#2563EB] rounded-md py-2 flex items-center justify-center gap-2 hover:bg-[#2563EB] hover:text-white transition-colors"
            >
              <Receipt size={14} />
              {q.status === "Converted" ? "Make another receipt from this" : "Turn this into a receipt"}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/* ======================= PRICES ACROSS THE SHELF =======================

   Nearly six hundred parts in this shop have no price on them. That is not a
   data-entry backlog, it is the reason a quotation is typed from memory and the
   reason the public parts list says "ask for the price" on almost every line.

   Fixing them one at a time is six hundred trips through Edit Parts, which is why
   it has never been done. So this screen prices the way a shop prices: by the
   group. "Premio headlights are twelve" is one number typed once, and it lands on
   every Premio headlight of that condition.

   NOTHING SAVES UNTIL IT HAS BEEN SHOWN BACK. Typing fills in a plan; the plan
   says exactly which parts change and from what to what; only then is there a Save
   button. A price nobody meant to change is not discovered until a customer has
   been quoted from it, and by then the paper is in their hand.

   The arithmetic lives in src/lib/pricing.js on purpose — "what is about to be
   overwritten" is a question that should be answerable by reading, and testable
   without a database.
*/
export function PricesTab({ items = [], categories = [], user, canEdit = false, onChanged }) {
  const [query, setQuery] = useState("");
  const [typed, setTyped] = useState({});          // group key -> what is in the box
  /* The safety catch, on by default. Off means "reprice the whole group", which is
     a real thing a shop does and so has to be possible — but it should be a
     decision somebody makes, not the state they find the screen in. */
  const [onlyBlank, setOnlyBlank] = useState(true);
  const [hideDone, setHideDone] = useState(true);   // shelves with nothing missing
  const [step, setStep] = useState("edit");        // edit | review
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState("");

  const groups = useMemo(() => priceGroups(items, categories), [items, categories]);
  const progress = useMemo(() => priceProgress(items), [items]);
  const plan = useMemo(() => planPrices({ groups, typed, onlyBlank }), [groups, typed, onlyBlank]);

  const shown = useMemo(() => {
    const found = findGroups(groups, query);
    return hideDone ? found.filter((g) => g.blank > 0) : found;
  }, [groups, query, hideDone]);

  const money = (n) => Number(n || 0).toLocaleString();
  const set = (key, v) => setTyped((prev) => ({ ...prev, [key]: v }));

  const save = async () => {
    if (saving || !plan.count) return;
    setSaving(true);
    setErr("");
    try {
      const res = await api.setPricesBulk(plan.changes, user);
      setDone(res);
      /* Cleared only after the save came back. Clearing on the way in would leave
         somebody who lost the network with an empty screen and no idea which
         numbers they had typed. */
      setTyped({});
      setStep("edit");
      if (onChanged) onChanged();
    } catch (e) {
      setErr(e.message || "Those prices could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  /* ---------- what happened ---------- */
  if (done) {
    return (
      <div className="bp-fade-up">
        <SectionTitle eyebrow="Prices" title="Prices Saved" />
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-5">
          <div className="flex items-center gap-2 text-[#15926A] font-bold">
            <CheckCircle2 size={18} />
            {done.done.length} part{done.done.length !== 1 ? "s" : ""} priced
          </div>
          <p className="text-xs text-[#5A6472] mt-1">
            Every one of them has a line in the ledger saying what it was, what it became
            and who did it.
          </p>
          {done.failed.length > 0 && (
            <div className="mt-4 bg-[#FBEAE8] border border-[#DC3B2E] rounded-md p-3">
              <div className="text-[#DC3B2E] text-sm font-bold flex items-center gap-2">
                <AlertTriangle size={15} /> {done.failed.length} could not be saved
              </div>
              <ul className="mt-2 space-y-1">
                {done.failed.map((f) => (
                  <li key={f.code} className="text-xs text-[#DC3B2E]">
                    <span className="font-mono font-bold">{f.code}</span> — {f.message}
                  </li>
                ))}
              </ul>
              {/* Said plainly, because a half-finished sweep that reads as finished is
                  how a shelf ends up with two different prices on it. */}
              <p className="text-[11px] text-[#5A6472] mt-2">
                These still have the price they had. Nothing else was undone — the ones
                counted above really are saved.
              </p>
            </div>
          )}
          <button
            onClick={() => setDone(null)}
            className="mt-4 bg-[#2563EB] text-white font-semibold rounded-md px-4 py-2.5 text-sm"
          >
            Price some more
          </button>
        </div>
      </div>
    );
  }

  /* ---------- shown back before anything is written ---------- */
  if (step === "review") {
    return (
      <div className="bp-fade-up">
        <SectionTitle eyebrow="Prices" title="Check Before Saving" />
        {err && (
          <div className="bg-[#FBEAE8] border border-[#DC3B2E] text-[#DC3B2E] rounded-md p-3 text-sm mb-3 flex items-start gap-2">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {err}
          </div>
        )}

        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-4 mb-3">
          <div className="text-sm font-bold uppercase tracking-wide text-[#1B2430]">
            {plan.count} part{plan.count !== 1 ? "s" : ""} will change
          </div>
          <ul className="mt-2 space-y-1">
            {plan.groups.map((g) => (
              <li key={g.label} className="text-sm text-[#5A6472]">
                <span className="font-semibold text-[#1B2430]">{g.label}</span> — {g.count} part
                {g.count !== 1 ? "s" : ""} at{" "}
                <span className="font-semibold text-[#2563EB]">KES {money(g.price)}</span>
              </li>
            ))}
          </ul>
          {plan.skippedPriced > 0 && (
            <p className="text-xs text-[#5A6472] mt-3 bg-[#EEF2F6] rounded-md p-2.5">
              {plan.skippedPriced} part{plan.skippedPriced !== 1 ? "s" : ""} in those groups
              already {plan.skippedPriced !== 1 ? "have" : "has"} a price and{" "}
              {plan.skippedPriced !== 1 ? "are" : "is"} being left alone. Go back and untick{" "}
              <span className="font-semibold">only parts with no price</span> if you meant to
              change {plan.skippedPriced !== 1 ? "them" : "it"} too.
            </p>
          )}
        </div>

        {/* Every single part, not a sample. The whole promise of this step is that
            nothing is hidden, and "…and 240 more" is exactly where a wrong price
            would hide. */}
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg divide-y divide-[#DEE3E9] max-h-80 overflow-y-auto mb-3">
          {plan.changes.map((c) => (
            <div key={c.code} className="flex items-center gap-2 px-3 py-2 text-xs">
              <span className="font-mono font-bold text-[#1B2430] shrink-0">{c.code}</span>
              <span className="text-[#5A6472] truncate flex-1">{c.name}</span>
              <span className="text-[#5A6472] shrink-0">
                {c.from > 0 ? `KES ${money(c.from)}` : "no price"}
              </span>
              <ChevronRight size={12} className="text-[#5A6472] shrink-0" />
              <span className="font-bold text-[#2563EB] shrink-0">KES {money(c.to)}</span>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setStep("edit")}
            className="flex-1 border border-[#DEE3E9] text-[#5A6472] font-semibold rounded-md py-2.5 text-sm"
          >
            Back
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="flex-1 bg-[#2563EB] text-white font-bold rounded-md py-2.5 text-sm disabled:opacity-60 flex items-center justify-center gap-2"
          >
            <CheckCircle2 size={16} />
            {saving ? "Saving…" : `Save ${plan.count} price${plan.count !== 1 ? "s" : ""}`}
          </button>
        </div>
      </div>
    );
  }

  /* ---------- typing ---------- */
  return (
    <div className="bp-fade-up pb-24">
      <SectionTitle eyebrow="Prices" title="Prices Across the Shelf" />

      <div className="grid grid-cols-3 gap-2 mb-4">
        <StatCard icon={Boxes} label="Parts" value={progress.total} tone="blue" />
        <StatCard icon={DollarSign} label="Priced" value={progress.priced} tone="green" />
        <StatCard icon={AlertTriangle} label="No price" value={progress.blank} tone="red" />
      </div>

      {!canEdit && (
        <div className="bg-[#FFF7E6] border border-[#E0A400] rounded-md p-3 text-xs text-[#5A6472] mb-3">
          You can look, but saving a price needs the{" "}
          <span className="font-semibold text-[#1B2430]">Edit Parts</span> permission. Ask an
          admin — the My Permissions screen shows what you have.
        </div>
      )}

      <div className="mb-3">
        <SearchBox value={query} onChange={setQuery} placeholder="Find a section, make or model…" />
      </div>

      <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-3 mb-3 space-y-2.5">
        <button onClick={() => setOnlyBlank((v) => !v)} className="flex items-start gap-2 text-left w-full">
          {onlyBlank ? (
            <CheckSquare size={16} className="text-[#2563EB] mt-0.5 shrink-0" />
          ) : (
            <Square size={16} className="text-[#5A6472] mt-0.5 shrink-0" />
          )}
          <span className="text-xs">
            <span className="font-bold uppercase tracking-wide text-[#1B2430]">
              Only parts with no price
            </span>
            <span className="block text-[#5A6472] mt-0.5">
              {onlyBlank
                ? "A price somebody has already set is left exactly as it is."
                : "Every part in the group is overwritten, including ones already priced."}
            </span>
          </span>
        </button>
        <button onClick={() => setHideDone((v) => !v)} className="flex items-start gap-2 text-left w-full">
          {hideDone ? (
            <CheckSquare size={16} className="text-[#2563EB] mt-0.5 shrink-0" />
          ) : (
            <Square size={16} className="text-[#5A6472] mt-0.5 shrink-0" />
          )}
          <span className="text-xs">
            <span className="font-bold uppercase tracking-wide text-[#1B2430]">
              Hide groups that are fully priced
            </span>
            <span className="block text-[#5A6472] mt-0.5">
              Leaves only the shelves with work still on them.
            </span>
          </span>
        </button>
      </div>

      {shown.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-8 text-center">
          <DollarSign size={28} className="text-[#2563EB] mx-auto mb-2" />
          <div className="font-semibold text-[#1B2430]">
            {progress.blank === 0
              ? "Every part has a price"
              : hideDone && !query
              ? "Nothing left with a blank price"
              : "Nothing matches that"}
          </div>
          <div className="text-xs text-[#5A6472] mt-1">
            {progress.blank === 0
              ? "There is nothing left to fill in."
              : hideDone && !query
              ? "Untick the second box above to see the shelves that are already done."
              : "Try a make, a model, or the name of a section."}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {shown.map((g) => {
            const bad = badPrice(typed[g.key]);
            const willChange = onlyBlank ? g.blank : g.count;
            return (
              <div key={g.key} className="bg-[#FFFFFF] border border-[#DEE3E9] rounded-lg p-3">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-[#1B2430]">{g.label}</div>
                    <div className="text-[11px] text-[#5A6472] mt-0.5">
                      {[g.condition, g.years, `${g.count} part${g.count !== 1 ? "s" : ""}`]
                        .filter(Boolean)
                        .join("  ·  ")}
                      {g.blank > 0 && (
                        <span className="text-[#DC3B2E] font-semibold">
                          {"  ·  "}
                          {g.blank} with no price
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] mt-1">
                      {g.priced === 0 ? (
                        <span className="text-[#5A6472]">Nothing here is priced yet</span>
                      ) : g.min === g.max ? (
                        <span className="text-[#5A6472]">
                          Priced at{" "}
                          <span className="font-semibold text-[#1B2430]">KES {money(g.min)}</span>
                        </span>
                      ) : (
                        /* Said loudly, because one number for this group is probably
                           wrong and this line is the only warning there will be. */
                        <span className="text-[#E0A400] font-semibold">
                          Already priced between KES {money(g.min)} and KES {money(g.max)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 w-28">
                    <input
                      value={typed[g.key] || ""}
                      onChange={(e) => set(g.key, e.target.value)}
                      inputMode="numeric"
                      placeholder="Price"
                      disabled={!canEdit}
                      className={`w-full bg-[#FFFFFF] border rounded-md px-2 py-2 text-sm text-right text-[#1B2430] outline-none disabled:bg-[#EEF2F6] ${
                        bad ? "border-[#DC3B2E]" : "border-[#DEE3E9] focus:border-[#2563EB]"
                      }`}
                    />
                    {/* A refused box that looks the same as an empty one is a price
                        somebody believes they have set. */}
                    {bad ? (
                      <div className="text-[10px] text-[#DC3B2E] mt-1 text-right font-semibold">
                        {/* Zero is called out by name because it is the one wrong entry
                            somebody types on purpose. In this app a price of 0 already
                            means "ask at the counter", so it is left blank rather than
                            written — and that has to be said, not assumed. */}
                        {/^0+(\.0+)?$/.test(String(typed[g.key]).trim())
                          ? "Leave blank instead"
                          : "Not a price"}
                      </div>
                    ) : readPrice(typed[g.key]) > 0 ? (
                      <div className="text-[10px] text-[#2563EB] mt-1 text-right">
                        {willChange} part{willChange !== 1 ? "s" : ""}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* The plan stays in view once there is one. Off the bottom of a six-hundred
          part list is the same as not having a button at all. */}
      {plan.count > 0 && canEdit && (
        <div className="fixed bottom-0 left-0 right-0 lg:left-64 bg-[#FFFFFF] border-t border-[#DEE3E9] p-3 flex items-center gap-3 z-20">
          <div className="text-xs min-w-0 flex-1">
            <span className="font-bold text-[#1B2430]">
              {plan.count} part{plan.count !== 1 ? "s" : ""}
            </span>
            <span className="text-[#5A6472]">
              {" "}
              in {plan.groups.length} group{plan.groups.length !== 1 ? "s" : ""} · nothing saved
              yet
            </span>
          </div>
          <button
            onClick={() => {
              setErr("");
              setStep("review");
            }}
            className="bg-[#2563EB] text-white font-bold rounded-md px-4 py-2.5 text-sm shrink-0 flex items-center gap-1"
          >
            Check them <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
