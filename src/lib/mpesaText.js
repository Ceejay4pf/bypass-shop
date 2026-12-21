/* Reads a pasted M-Pesa confirmation. It only copies what the text says; it does not
   prove the money arrived. */
export function parseMpesaText(text) {
  const t = String(text || "");
  const code = t.match(/\b(?=[A-Z0-9]*\d)([A-Z][A-Z0-9]{9})\b/)?.[1] || "";
  const amount = t.match(/Ksh\.?\s?([\d,]+(?:\.\d{1,2})?)/i)?.[1];
  return { code, amount: amount ? Number(amount.replace(/,/g, "")) : 0 };
}
