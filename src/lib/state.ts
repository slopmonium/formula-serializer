import { useEffect, useMemo, useState } from "react";
import { moltenHex, serialize, toDigits, type HexDigit, type SerializeResult } from "@/lib/serialize";

/* ---------- small storage helpers (storage may be missing or throw) ---------- */

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

/* ---------- copy to clipboard with a short "copied" flag ---------- */

export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1200);
  };
  return { copied, copy };
}

/* ---------- one formula ---------- */

export interface Encoded {
  result: SerializeResult | null;
  hex: string | null;
  digits: HexDigit[];
  error: string | null;
}

export function encodeFormula(formula: string, molten: boolean): Encoded {
  if (!formula.trim()) return { result: null, hex: null, digits: [], error: null };
  const result = serialize(formula);
  if (!result.ok) return { result, hex: null, digits: [], error: result.error };
  return { result, hex: molten ? moltenHex(result.hex) : result.hex, digits: toDigits(result.bytes, molten), error: null };
}

export function useSingle() {
  const [state, setState] = useState(() => load("fs.single", { formula: "H2O", molten: false }));
  useEffect(() => save("fs.single", state), [state]);
  const encoded = useMemo(() => encodeFormula(state.formula, state.molten), [state]);
  return {
    formula: state.formula,
    molten: state.molten,
    setFormula: (formula: string) => setState((s) => ({ ...s, formula })),
    setMolten: (molten: boolean) => setState((s) => ({ ...s, molten })),
    ...encoded,
  };
}

/* ---------- a list of formulas ---------- */

export interface Row {
  id: number;
  formula: string;
  molten: boolean;
}

let nextId = 1;
const newRow = (formula = "", molten = false): Row => ({ id: nextId++, formula, molten });
export const rowInputId = (id: number) => `row-${id}`;

const SAMPLE = ["CO2", "NaCl", "Ca(OH)2", "C6H12O6"];

function initialRows(): Row[] {
  const saved = load<{ formula: string; molten: boolean }[] | null>("fs.batch", null);
  const rows = (saved ?? SAMPLE.map((formula) => ({ formula, molten: false })))
    .filter((r) => typeof r?.formula === "string" && r.formula !== "")
    .map((r) => newRow(r.formula, !!r.molten));
  return [...rows, newRow()];
}

export function useBatch() {
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [focusId, setFocusId] = useState<number | null>(null);

  useEffect(() => {
    save(
      "fs.batch",
      rows.filter((r) => r.formula).map(({ formula, molten }) => ({ formula, molten })),
    );
  }, [rows]);

  useEffect(() => {
    if (focusId == null) return;
    const el = document.getElementById(rowInputId(focusId)) as HTMLInputElement | null;
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot focus request
    setFocusId(null);
  }, [focusId]);

  // Always keep one empty row at the end to type into.
  const withTrailing = (list: Row[]) =>
    list.length && list[list.length - 1].formula === "" ? list : [...list, newRow()];
  const commit = (next: Row[], focus?: number) => {
    setRows(withTrailing(next));
    if (focus != null) setFocusId(focus);
  };

  const update = (id: number, patch: Partial<Row>) =>
    commit(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const remove = (id: number, focusPrev = true) => {
    if (!focusPrev) {
      // Functional update: safe to call after an exit animation.
      setRows((rs) => withTrailing(rs.filter((r) => r.id !== id)));
      return;
    }
    const i = rows.findIndex((r) => r.id === id);
    const next = rows.filter((r) => r.id !== id);
    const fallback = withTrailing(next);
    commit(next, fallback[Math.max(0, i - 1)]?.id);
  };

  const insertAfter = (id: number, formulas: string[], base = rows) => {
    const i = base.findIndex((r) => r.id === id);
    const added = formulas.map((f) => newRow(f));
    commit([...base.slice(0, i + 1), ...added, ...base.slice(i + 1)], added[added.length - 1].id);
  };

  const onPaste = (row: Row, e: React.ClipboardEvent<HTMLInputElement>) => {
    const lines = e.clipboardData
      .getData("text")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return;
    e.preventDefault();
    const el = e.currentTarget;
    const before = row.formula.slice(0, el.selectionStart ?? row.formula.length);
    const after = row.formula.slice(el.selectionEnd ?? row.formula.length);
    const base = rows.map((r) => (r.id === row.id ? { ...r, formula: before + lines[0] } : r));
    insertAfter(row.id, [...lines.slice(1, -1), lines[lines.length - 1] + after], base);
  };

  const onKeyDown = (row: Row, e: React.KeyboardEvent<HTMLInputElement>) => {
    const i = rows.findIndex((r) => r.id === row.id);
    if (e.key === "Enter") {
      e.preventDefault();
      const next = rows[i + 1];
      if (next && next.formula === "") setFocusId(next.id);
      else insertAfter(row.id, [""]);
    } else if (e.key === "Backspace" && row.formula === "" && rows.length > 1 && i > 0) {
      e.preventDefault();
      remove(row.id);
    }
  };

  const items = rows.map((row) => ({ row, ...encodeFormula(row.formula, row.molten) }));
  const hexes = items.flatMap((r) => (r.hex ? [r.hex] : []));

  const inputProps = (row: Row) => ({
    id: rowInputId(row.id),
    value: row.formula,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => update(row.id, { formula: e.target.value }),
    onPaste: (e: React.ClipboardEvent<HTMLInputElement>) => onPaste(row, e),
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => onKeyDown(row, e),
    spellCheck: false,
    autoComplete: "off",
    autoCapitalize: "off",
    autoCorrect: "off",
  });

  return { items, hexes, update, remove, inputProps };
}

/** True when the device asks for reduced motion. */
export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
