export const SYMBOLS = [
  "H","He","Li","Be","B","C","N","O","F","Ne","Na","Mg","Al","Si","P","S","Cl","Ar","K","Ca",
  "Sc","Ti","V","Cr","Mn","Fe","Co","Ni","Cu","Zn","Ga","Ge","As","Se","Br","Kr","Rb","Sr","Y","Zr",
  "Nb","Mo","Tc","Ru","Rh","Pd","Ag","Cd","In","Sn","Sb","Te","I","Xe","Cs","Ba","La","Ce","Pr","Nd",
  "Pm","Sm","Eu","Gd","Tb","Dy","Ho","Er","Tm","Yb","Lu","Hf","Ta","W","Re","Os","Ir","Pt","Au","Hg",
  "Tl","Pb","Bi","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm",
  "Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og",
];

const ATOMIC: Record<string, number> = Object.fromEntries(SYMBOLS.map((s, i) => [s, i + 1]));

export const MAX_ELEMENTS = 3;
export const MAX_COUNT = 15; // count byte is 0xF0 + count
export const PAD = 0xff;

export interface ElementCount {
  symbol: string;
  number: number;
  count: number;
}

export type ByteRole = "element" | "count" | "pad";

export interface EncodedByte {
  value: number;
  role: ByteRole;
  label: string;
}

export type SerializeResult =
  | { ok: true; hex: string; bytes: EncodedByte[]; elements: ElementCount[]; maxPos: number }
  | { ok: false; error: string; elements?: ElementCount[] };

export class FormulaError extends Error {}

/**
 * Parse a formula into element totals, in order of first appearance.
 * Supports groups (), [], {}, multipliers, and hydrate dots (·, •, *, .) with a leading coefficient.
 */
export function parseFormula(input: string): ElementCount[] {
  const src = input.replace(/\s+/g, "");
  if (!src) throw new FormulaError("Enter a formula.");

  const order: string[] = [];
  const totals = new Map<string, number>();
  const add = (target: Map<string, number>, sym: string, n: number) => {
    if (!order.includes(sym)) order.push(sym);
    target.set(sym, (target.get(sym) ?? 0) + n);
  };

  const parts = src.split(/[·•*.]/);
  let offset = 0;
  for (const part of parts) {
    if (!part) throw new FormulaError("Empty part around a hydrate dot.");
    const coefMatch = /^\d+/.exec(part);
    const coef = coefMatch ? parseInt(coefMatch[0], 10) : 1;
    if (coef === 0) throw new FormulaError("A hydrate coefficient can't be 0.");
    const start = coefMatch ? coefMatch[0].length : 0;
    if (start === part.length) throw new FormulaError(`"${part}" has no elements.`);
    const g = parseBody(part, start, offset, add);
    g.forEach((n, sym) => add(totals, sym, n * coef));
    offset += part.length + 1;
  }

  return order.map((symbol) => ({ symbol, number: ATOMIC[symbol], count: totals.get(symbol)! }));
}

const CLOSERS: Record<string, string> = { "(": ")", "[": "]", "{": "}" };

function parseBody(
  text: string,
  startPos: number,
  offset: number,
  add: (t: Map<string, number>, sym: string, n: number) => void,
): Map<string, number> {
  let pos = startPos;
  const at = () => offset + pos + 1;

  const readNumber = (): number | null => {
    const m = /^\d+/.exec(text.slice(pos));
    if (!m) return null;
    pos += m[0].length;
    return parseInt(m[0], 10);
  };

  const group = (closer: string | null): Map<string, number> => {
    const out = new Map<string, number>();
    while (pos < text.length) {
      const ch = text[pos];
      if (closer && ch === closer) {
        pos++;
        return out;
      }
      if (ch in CLOSERS) {
        pos++;
        const inner = group(CLOSERS[ch]);
        const mult = readNumber() ?? 1;
        if (mult === 0) throw new FormulaError("A group multiplier can't be 0.");
        inner.forEach((n, sym) => add(out, sym, n * mult));
        continue;
      }
      if (/[A-Z]/.test(ch)) {
        let sym = ch;
        const next = text[pos + 1];
        if (next && /[a-z]/.test(next)) sym = ch + next;
        if (!ATOMIC[sym]) throw new FormulaError(`Unknown element "${sym}" at position ${at()}.`);
        pos += sym.length;
        const n = readNumber() ?? 1;
        if (n === 0) throw new FormulaError(`Count for ${sym} can't be 0.`);
        add(out, sym, n);
        continue;
      }
      if (/[a-z]/.test(ch))
        throw new FormulaError(`Element symbols start with a capital letter (position ${at()}).`);
      throw new FormulaError(`Unexpected "${ch}" at position ${at()}.`);
    }
    if (closer) throw new FormulaError(`Missing "${closer}".`);
    return out;
  };

  return group(null);
}

export function serialize(formula: string): SerializeResult {
  let elements: ElementCount[];
  try {
    elements = parseFormula(formula);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  return encode(elements);
}

export function encode(elements: ElementCount[]): SerializeResult {
  if (elements.length > MAX_ELEMENTS) {
    return {
      ok: false,
      error: `Has ${elements.length} distinct elements; the limit is ${MAX_ELEMENTS}.`,
      elements,
    };
  }

  // Element with the highest count (strictly above 1); first one wins ties.
  let max = 1;
  let maxPos = -1;
  elements.forEach((e, i) => {
    if (e.count > max) {
      max = e.count;
      maxPos = i;
    }
  });

  if (max > MAX_COUNT) {
    return {
      ok: false,
      error: `${elements[maxPos].symbol} has a count of ${max}; the count byte (0xF0 + count) allows at most ${MAX_COUNT}.`,
      elements,
    };
  }

  const bytes: EncodedByte[] = [];
  elements.forEach((e, i) => {
    bytes.push({ value: e.number, role: "element", label: e.symbol });
    if (i === maxPos) bytes.push({ value: 0xf0 + e.count, role: "count", label: `×${e.count}` });
  });
  while (bytes.length < 4) bytes.push({ value: PAD, role: "pad", label: "pad" });

  const hex = bytes.map((b) => b.value.toString(16).toUpperCase().padStart(2, "0")).join("");
  return { ok: true, hex, bytes, elements, maxPos };
}

export type DigitRole = ByteRole | "molten";
export interface HexDigit {
  char: string;
  role: DigitRole;
}

/** Hex digits of a result, each tagged with the role of the byte it came from. */
export function toDigits(bytes: EncodedByte[], molten: boolean): HexDigit[] {
  const digits: HexDigit[] = bytes.flatMap((b) =>
    b.value
      .toString(16)
      .toUpperCase()
      .padStart(2, "0")
      .split("")
      .map((char) => ({ char, role: b.role as DigitRole })),
  );
  if (!molten) return digits;
  // Molten: shift right by one hex digit and put F at the front (keeps 8 digits).
  return [{ char: "F", role: "molten" }, ...digits.slice(0, 7)];
}

export function moltenHex(hex: string): string {
  return ("F" + hex).slice(0, 8);
}
