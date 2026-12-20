/* ---------------------------------------------------------
   BULK DESCRIPTIONS — reading a pasted list back against the parts it came from.

   The list is copied out as `CODE<tab>description`, edited somewhere (often a
   phone notes app or WhatsApp, which turn a tab into spaces), and pasted back.
   Matching is by POSITION — line 7 belongs to the 7th selected part — and the
   code at the start of a line, when there is one, is only a check that the lines
   were not shuffled. A line that starts with a DIFFERENT part's code stops the
   whole thing before anything is changed.

   Pure; checked with node (tests/bulk-descriptions.test.js).
--------------------------------------------------------- */

const CODE_LIKE = /^([A-Za-z]{2,4}-[A-Za-z0-9][A-Za-z0-9-]*)(?=[\s\t|:;,]|$)/;

const lineList = (text) => String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

export function readReplacement(text, selected = []) {
  const lines = lineList(text);
  const rows = selected.map((it, i) => {
    const raw = lines[i];
    if (raw === undefined) return { code: it.code, was: it.name || "", description: "", error: "" };
    const m = CODE_LIKE.exec(raw);
    let description = raw;
    if (m) {
      if (m[1].toLowerCase() !== String(it.code).toLowerCase()) {
        return { code: it.code, was: it.name || "", description: "", error: `Line ${i + 1} starts with ${m[1]}, but ${it.code} is expected there.` };
      }
      description = raw.slice(m[1].length).replace(/^[\s\t|:;,\-–—]+/, "").trim();
    }
    return {
      code: it.code, was: it.name || "", description,
      error: description ? "" : `Line ${i + 1} (${it.code}) has no description.`,
    };
  });
  const countOk = lines.length === selected.length;
  const errors = rows.filter((r) => r.error).map((r) => r.error);
  const changes = rows.filter((r) => !r.error && r.description && r.description !== r.was);
  return {
    pasted: lines.length,
    countOk,
    rows,
    errors,
    changes,
    unchanged: rows.filter((r) => !r.error && r.description && r.description === r.was).length,
    ready: lines.length > 0 && countOk && errors.length === 0 && changes.length > 0,
  };
}

export const copyText = (selected = []) => selected.map((it) => `${it.code}\t${it.name || ""}`).join("\n");
