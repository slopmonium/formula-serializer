import { useEffect, useMemo, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { serialize, toDigits, moltenHex, type DigitRole } from "@/lib/serialize";

function useCopy() {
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

const DIGIT_COLOR: Record<DigitRole, string> = {
  element: "text-foreground",
  count: "text-sky-600 dark:text-sky-400",
  pad: "text-muted-foreground/40",
  molten: "text-orange-500",
};

function Single() {
  const [formula, setFormula] = useState("H2O");
  const [molten, setMolten] = useState(false);
  const { copied, copy } = useCopy();
  const result = useMemo(() => (formula.trim() ? serialize(formula) : null), [formula]);
  const hex = result?.ok ? (molten ? moltenHex(result.hex) : result.hex) : null;

  return (
    <div className="flex flex-col items-center gap-10 pt-8">
      <div className="flex w-full items-center gap-4 border-b border-border pb-3 transition-colors focus-within:border-foreground">
        <input
          value={formula}
          onChange={(e) => setFormula(e.target.value)}
          placeholder="H2O"
          spellCheck={false}
          autoComplete="off"
          autoFocus
          aria-label="Chemical formula"
          className="placeholder:text-muted-foreground/40 min-w-0 flex-1 bg-transparent font-mono text-2xl outline-none"
        />
        <MoltenToggle id="single-molten" checked={molten} onChange={setMolten} />
      </div>

      <div className="flex min-h-40 w-full flex-col items-center justify-start gap-5">
        {result?.ok && hex && (
          <>
            <button
              onClick={() => copy("main", hex)}
              className="group flex items-center gap-3 rounded-xl px-4 py-2 transition-colors hover:bg-muted"
              aria-label={`Copy ${hex}`}
            >
              <span className="font-mono text-5xl font-medium tracking-[0.12em] sm:text-6xl">
                {toDigits(result.bytes, molten).map((d, i) => (
                  <span key={i} className={DIGIT_COLOR[d.role]}>
                    {d.char}
                  </span>
                ))}
              </span>
              <span className="text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                {copied === "main" ? <Check className="size-5" /> : <Copy className="size-5" />}
              </span>
            </button>
            <div className="text-muted-foreground flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
              {result.elements.map((e, i) => (
                <span key={e.symbol} className="font-mono">
                  <span className="text-foreground">{e.symbol}</span>
                  {e.count > 1 && (
                    <span className={i === result.maxPos ? DIGIT_COLOR.count : "line-through opacity-60"}>
                      {e.count}
                    </span>
                  )}
                  <span className="ml-1 opacity-60">Z{e.number}</span>
                </span>
              ))}
            </div>
            <p className="text-muted-foreground h-4 text-xs">{copied === "main" ? "Copied" : "Click to copy"}</p>
          </>
        )}
        {result && !result.ok && <p className="text-destructive text-sm">{result.error}</p>}
      </div>
    </div>
  );
}

function MoltenToggle({
  id,
  checked,
  onChange,
  showLabel = true,
  label,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  showLabel?: boolean;
  label?: string;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(v) => onChange(v === true)}
        aria-label={showLabel ? undefined : (label ?? "Molten")}
        className="data-[state=checked]:border-orange-500 data-[state=checked]:bg-orange-500 data-[state=checked]:text-white"
      />
      {showLabel && (
        <Label htmlFor={id} className="text-muted-foreground cursor-pointer font-normal">
          Molten
        </Label>
      )}
    </div>
  );
}

interface Row {
  id: number;
  formula: string;
  molten: boolean;
}

let nextId = 1;
const newRow = (formula = "", molten = false): Row => ({ id: nextId++, formula, molten });

const rowInputId = (id: number) => `row-${id}`;

function Batch() {
  const [rows, setRows] = useState<Row[]>(() =>
    ["CO2", "NaCl", "Ca(OH)2", "C6H12O6", "CuSO4·5H2O"].map((f) => newRow(f)).concat(newRow()),
  );
  const [focusId, setFocusId] = useState<number | null>(null);
  const { copied, copy } = useCopy();

  useEffect(() => {
    if (focusId == null) return;
    const el = document.getElementById(rowInputId(focusId)) as HTMLInputElement | null;
    el?.focus();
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

  const remove = (id: number) => {
    const i = rows.findIndex((r) => r.id === id);
    const next = rows.filter((r) => r.id !== id);
    commit(next, next[Math.max(0, i - 1)]?.id);
  };

  const insertAfter = (id: number, formulas: string[], base = rows) => {
    const i = base.findIndex((r) => r.id === id);
    const added = formulas.map((f) => newRow(f));
    commit([...base.slice(0, i + 1), ...added, ...base.slice(i + 1)], added[added.length - 1].id);
  };

  const onPaste = (row: Row, e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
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
    } else if (e.key === "Backspace" && row.formula === "" && rows.length > 1) {
      e.preventDefault();
      remove(row.id);
    } else if (e.key === "ArrowDown" && rows[i + 1]) {
      e.preventDefault();
      setFocusId(rows[i + 1].id);
    } else if (e.key === "ArrowUp" && rows[i - 1]) {
      e.preventDefault();
      setFocusId(rows[i - 1].id);
    }
  };

  const results = rows.map((r) => {
    if (!r.formula.trim()) return { row: r, hex: null, error: null };
    const res = serialize(r.formula);
    return res.ok
      ? { row: r, hex: r.molten ? moltenHex(res.hex) : res.hex, error: null }
      : { row: r, hex: null, error: res.error };
  });
  const hexes = results.flatMap((r) => (r.hex ? [r.hex] : []));

  return (
    <div className="flex flex-col gap-4 pt-6">
      <p className="text-muted-foreground text-sm">
        One formula per row. Enter adds a row; pasting a list fills several.
      </p>
      <div className="flex flex-col">
        <div className="text-muted-foreground grid grid-cols-[minmax(0,1fr)_3.5rem_minmax(0,9rem)_2rem] items-center gap-3 border-b pb-2 text-xs font-medium">
          <span>Formula</span>
          <span className="text-center">Molten</span>
          <span>Hex</span>
          <span />
        </div>
        {results.map(({ row, hex, error }) => (
          <div
            key={row.id}
            className="group grid grid-cols-[minmax(0,1fr)_3.5rem_minmax(0,9rem)_2rem] items-center gap-3 border-b py-1.5 last:border-b-0"
          >
            <input
              id={rowInputId(row.id)}
              value={row.formula}
              onChange={(e) => update(row.id, { formula: e.target.value })}
              onPaste={(e) => onPaste(row, e)}
              onKeyDown={(e) => onKeyDown(row, e)}
              placeholder="Add formula"
              spellCheck={false}
              autoComplete="off"
              aria-label="Formula"
              className="placeholder:text-muted-foreground/50 focus:bg-muted/60 h-9 min-w-0 rounded-md bg-transparent px-2 font-mono text-base outline-none transition-colors sm:text-sm"
            />
            <div className={row.formula ? "flex justify-center" : "invisible flex justify-center"}>
              <MoltenToggle
                id={`molten-${row.id}`}
                checked={row.molten}
                onChange={(v) => update(row.id, { molten: v })}
                showLabel={false}
                label={`Molten for ${row.formula || "new row"}`}
              />
            </div>
            {hex ? (
              <span className="font-mono text-base font-medium tracking-[0.1em]">
                {row.molten ? (
                  <>
                    <span className="text-orange-500">F</span>
                    {hex.slice(1)}
                  </>
                ) : (
                  hex
                )}
              </span>
            ) : (
              <span className="text-destructive line-clamp-2 text-xs leading-snug" title={error ?? undefined}>
                {error}
              </span>
            )}
            {hex ? (
              <button
                onClick={() => copy(`r${row.id}`, hex)}
                aria-label={`Copy ${hex}`}
                className="text-muted-foreground hover:text-foreground rounded-md p-1.5 opacity-60 transition group-hover:opacity-100"
              >
                {copied === `r${row.id}` ? <Check className="size-4" /> : <Copy className="size-4" />}
              </button>
            ) : row.formula ? (
              <button
                onClick={() => remove(row.id)}
                aria-label={`Remove ${row.formula}`}
                className="text-muted-foreground hover:text-foreground rounded-md p-1.5 opacity-60 transition group-hover:opacity-100"
              >
                <X className="size-4" />
              </button>
            ) : (
              <span />
            )}
          </div>
        ))}
      </div>
      <Button
        variant="outline"
        size="sm"
        className="self-end rounded-full"
        disabled={!hexes.length}
        onClick={() => copy("all", hexes.join("\n"))}
      >
        {copied === "all" ? <Check /> : <Copy />}
        Copy all
      </Button>
    </div>
  );
}

export default function App() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col px-[max(1.25rem,env(safe-area-inset-left))] pt-[max(3rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))]">
      <h1 className="text-lg font-semibold tracking-tight">Formula serializer</h1>
      <p className="text-muted-foreground mb-8 text-sm">Chemical formula to 8-digit hex.</p>

      <Tabs defaultValue="single">
        <TabsList>
          <TabsTrigger value="single">Single</TabsTrigger>
          <TabsTrigger value="batch">Batch</TabsTrigger>
        </TabsList>
        <TabsContent value="single">
          <Single />
        </TabsContent>
        <TabsContent value="batch">
          <Batch />
        </TabsContent>
      </Tabs>
    </div>
  );
}
