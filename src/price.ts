/**
 * A small price reader for order totals: "$1,234.56", "1.234,56 €", "CHF 1'234.50",
 * "₹1,23,456.00". Returns the amount, or null if the text has no number.
 * Pass your own parser to `readTotal`/`tryCodes` if you need more than this.
 */
export function parsePrice(text: string): number | null {
  const clean = text.replace(/[\u00a0\u202f\u2009]/g, " ");
  const match = clean.match(/\d[\d.,'\u2019 ]*\d|\d/);
  if (!match) return null;

  let num = match[0].replace(/['\u2019 ]/g, "");
  // A minus may sit before the currency symbol: "-$5.00".
  const negative = /[-\u2212]\s*[^\w\s]{0,3}\s*$/u.test(clean.slice(0, match.index));

  const lastDot = num.lastIndexOf(".");
  const lastComma = num.lastIndexOf(",");
  const decimal = pickDecimalSeparator(num, lastDot, lastComma);
  if (decimal) {
    const thousands = decimal === "." ? "," : ".";
    num = num.split(thousands).join("").replace(decimal, ".");
  } else {
    num = num.replace(/[.,]/g, "");
  }

  const value = Number(num);
  if (!Number.isFinite(value)) return null;
  return negative && value !== 0 ? -value : value;
}

function pickDecimalSeparator(num: string, lastDot: number, lastComma: number): "." | "," | null {
  if (lastDot === -1 && lastComma === -1) return null;
  // Both present: whichever comes last is the decimal separator.
  if (lastDot !== -1 && lastComma !== -1) return lastDot > lastComma ? "." : ",";
  const sep = lastDot !== -1 ? "." : ",";
  const idx = Math.max(lastDot, lastComma);
  const occurrences = num.split(sep).length - 1;
  const digitsAfter = num.length - idx - 1;
  // "1.234.567" or "12,800": repeated, or exactly three digits after, means thousands.
  if (occurrences > 1 || digitsAfter === 3) return null;
  return sep;
}

/** Tokens in a row of text that look like prices, in order. */
const PRICE_TOKEN =
  /[-\u2212]?\s*(?:[$£€¥₹₩₺₽]|R\$|AED|SAR|CHF|kr|zł)?\s*\d[\d.,'\u2019\u00a0\u202f ]*\d?(?:\s*(?:[$£€¥₹₺₽]|kr|zł|TL|AED|SAR|CHF))?/g;

/** The last price in a piece of text: in "Total  $130.00  $125.00" the current total comes last. */
export function lastPrice(text: string, parse: (text: string) => number | null = parsePrice): number | null {
  const tokens = text.match(PRICE_TOKEN)?.filter((t) => /\d/.test(t)) ?? [];
  for (let i = tokens.length - 1; i >= 0; i--) {
    const value = parse(tokens[i] ?? "");
    if (value !== null) return value;
  }
  return null;
}

/** Discount between two totals, rounded to cents. Never negative. */
export function savings(before: number, after: number): number {
  return Math.max(0, Math.round((before - after) * 100) / 100);
}
