import { ArrowRight, Check, Copy, Plus, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ElementCount, HexDigit } from "@/lib/serialize";
import { useBatch, useCopy, useSingle } from "@/lib/state";
import { cn } from "@/lib/utils";

/* ---------------------------------------------------------------- pieces */

const DIGIT_CLASS: Record<HexDigit["role"], string> = {
  element: "text-white",
  count: "text-primary",
  pad: "text-pad",
  molten: "text-molten",
};

function Digits({ digits }: { digits: HexDigit[] }) {
  return (
    <>
      {digits.map((d, i) => (
        <span key={i} className={DIGIT_CLASS[d.role]}>
          {d.char}
        </span>
      ))}
    </>
  );
}

/** Placeholder shown in the hex panel when there's nothing valid to show. */
function EmptyDigits() {
  return <span className="text-pad/60">--------</span>;
}

function MoltenSwitch({
  id,
  checked,
  onChange,
  formula,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  formula?: string;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-label={formula ? `Molten for ${formula}` : undefined}
      />
      <label
        htmlFor={id}
        className={cn("cursor-pointer text-sm font-medium select-none", checked ? "text-foreground" : "text-muted-foreground")}
      >
        Molten
      </label>
    </div>
  );
}

/** Elements with subscript counts and atomic numbers, e.g. "H₂ 1 · O 8". */
function ElementList({ elements, maxPos }: { elements: ElementCount[]; maxPos: number }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {elements.map((e, i) => (
        <span key={e.symbol} className="whitespace-nowrap">
          <span className="text-foreground font-medium">{e.symbol}</span>
          {e.count > 1 && (
            <sub className={cn("font-medium", i === maxPos ? "text-primary" : "line-through")}>{e.count}</sub>
          )}
          <span className="ml-1 font-mono text-xs opacity-80">Z{e.number}</span>
        </span>
      ))}
    </span>
  );
}

/** Shrink the big formula as it gets longer so it stays on one line. */
function formulaSize(len: number) {
  if (len <= 7) return "text-5xl sm:text-6xl";
  if (len <= 10) return "text-4xl sm:text-5xl";
  return "text-3xl sm:text-4xl";
}

function Legend({ dot, children }: { dot: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("size-2 rounded-full", dot)} />
      {children}
    </span>
  );
}

const primaryButton =
  "bg-primary text-primary-foreground flex items-center gap-2 rounded-full text-sm font-semibold transition-[filter] outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-40";

/* ---------------------------------------------------------------- single */

function Single() {
  const s = useSingle();
  const { copied, copy } = useCopy();
  const ok = s.result?.ok ? s.result : null;

  return (
    <div className="relative grid gap-3 md:grid-cols-2">
      <section className="bg-card flex min-h-56 flex-col justify-between gap-6 rounded-[28px] p-6 shadow-sm sm:min-h-72 sm:p-7 dark:shadow-none">
        <label htmlFor="formula" className="text-muted-foreground w-fit text-sm font-medium">
          Formula
        </label>
        <input
          id="formula"
          value={s.formula}
          onChange={(e) => s.setFormula(e.target.value)}
          placeholder="H2O"
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          className={cn(
            "placeholder:text-muted-foreground/40 w-full min-w-0 bg-transparent font-semibold tracking-tight outline-none",
            formulaSize(s.formula.length),
          )}
        />
        <div className="text-muted-foreground flex min-h-6 items-center justify-between gap-4 text-sm">
          {ok ? <ElementList elements={ok.elements} maxPos={ok.maxPos} /> : <span />}
          <MoltenSwitch id="molten" checked={s.molten} onChange={s.setMolten} />
        </div>
      </section>

      <div
        aria-hidden="true"
        className="bg-background absolute top-1/2 left-1/2 z-10 grid size-12 -translate-x-1/2 -translate-y-1/2 rotate-90 place-items-center rounded-full md:rotate-0"
      >
        <span className="bg-card text-foreground grid size-10 place-items-center rounded-full shadow-sm dark:shadow-none">
          <ArrowRight className="size-5" />
        </span>
      </div>

      <section className="bg-panel flex min-h-56 flex-col justify-between gap-6 rounded-[28px] p-6 text-white sm:min-h-72 sm:p-7 dark:ring-1 dark:ring-zinc-800">
        <span className="text-sm font-medium text-zinc-400">Hex</span>
        <button
          onClick={() => s.hex && copy("main", s.hex)}
          disabled={!s.hex}
          aria-label={s.hex ? `${s.hex}, copy` : "No code yet"}
          className="focus-visible:ring-primary -mx-2 w-fit rounded-xl px-2 text-left font-mono text-[2.6rem] leading-none font-medium tracking-[0.04em] outline-none focus-visible:ring-2 sm:text-6xl sm:tracking-[0.06em]"
        >
          {s.hex ? <Digits digits={s.digits} /> : <EmptyDigits />}
        </button>
        <div className="flex min-h-10 items-center justify-between gap-4" aria-live="polite">
          {s.error ? (
            <p className="text-sm text-red-300">{s.error}</p>
          ) : (
            <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400">
              <Legend dot="bg-primary">count</Legend>
              <Legend dot="bg-pad">pad</Legend>
              {s.molten && <Legend dot="bg-molten">molten</Legend>}
            </span>
          )}
          {s.hex && (
            <button
              onClick={() => copy("main", s.hex!)}
              className={cn(primaryButton, "focus-visible:ring-offset-panel h-10 px-4 focus-visible:ring-white")}
            >
              {copied === "main" ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied === "main" ? "Copied" : "Copy"}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- batch */

function Batch() {
  const b = useBatch();
  const { copied, copy } = useCopy();

  return (
    <div className="flex flex-col gap-5">
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {b.items.map(({ row, hex, error, digits }) => {
          const empty = row.formula === "";
          // One element tree for both states, so the input keeps focus when the
          // "add" card turns into a full card as you type.
          return (
            <li
              key={row.id}
              className={cn(
                "group relative flex flex-col gap-4 rounded-3xl p-5 transition-colors",
                empty
                  ? "border-input focus-within:border-primary text-muted-foreground min-h-[88px] justify-center border-2 border-dashed sm:min-h-[136px]"
                  : "bg-card shadow-sm dark:shadow-none",
              )}
            >
              <div className="flex items-center gap-3">
                {empty && <Plus className="size-5 shrink-0" aria-hidden="true" />}
                <input
                  {...b.inputProps(row)}
                  placeholder={empty ? "Add a formula" : undefined}
                  aria-label={empty ? "Add a formula" : "Formula"}
                  className={cn(
                    "placeholder:text-muted-foreground text-foreground min-w-0 flex-1 bg-transparent outline-none",
                    empty ? "text-lg" : "text-2xl font-semibold tracking-tight",
                  )}
                />
                {!empty && (
                  <MoltenSwitch
                    id={`molten-${row.id}`}
                    checked={row.molten}
                    onChange={(v) => b.update(row.id, { molten: v })}
                    formula={row.formula}
                  />
                )}
              </div>
              {!empty &&
                (hex ? (
                  <button
                    onClick={() => copy(`r${row.id}`, hex)}
                    aria-label={`${hex}, copy`}
                    className="bg-panel focus-visible:ring-primary flex min-w-0 items-center justify-between rounded-2xl px-4 py-3 text-left text-white outline-none focus-visible:ring-2 dark:ring-1 dark:ring-zinc-800"
                  >
                    <span className="font-mono text-lg tracking-[0.08em]">
                      <Digits digits={digits} />
                    </span>
                    {copied === `r${row.id}` ? (
                      <Check className="text-primary size-4" />
                    ) : (
                      <Copy className="size-4 text-zinc-500" />
                    )}
                  </button>
                ) : (
                  <p className="text-destructive rounded-2xl bg-red-50 px-4 py-3 text-sm dark:bg-red-950/40">{error}</p>
                ))}
              {!empty && (
                <button
                  onClick={() => b.remove(row.id, false)}
                  aria-label={`Remove ${row.formula}`}
                  className="bg-card text-muted-foreground hover:text-foreground focus-visible:ring-primary ring-border absolute -top-2 -right-2 grid size-7 place-items-center rounded-full opacity-0 shadow-sm ring-1 transition outline-none group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 motion-reduce:transition-none [@media(hover:none)]:opacity-100"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-muted-foreground text-center text-sm">
        Press Enter to add a card. Paste a list to add one card per line.
      </p>
      <button
        onClick={() => copy("all", b.hexes.join("\n"))}
        disabled={!b.hexes.length}
        className={cn(primaryButton, "focus-visible:ring-primary focus-visible:ring-offset-background h-11 self-center px-5")}
      >
        {copied === "all" ? <Check className="size-4" /> : <Copy className="size-4" />}
        {copied === "all" ? "Copied" : `Copy all ${b.hexes.length} ${b.hexes.length === 1 ? "code" : "codes"}`}
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------- page */

const tabClass =
  "text-muted-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground h-9 flex-none rounded-full px-4 data-[state=active]:shadow-none";

export default function App() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-[max(1rem,env(safe-area-inset-left))] pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-10">
      <Tabs defaultValue="single" className="gap-6 sm:gap-8">
        <header className="flex items-center justify-between gap-3">
          <h1 className="flex min-w-0 items-center gap-2.5 text-lg font-semibold tracking-tight">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-9 shrink-0 rounded-[8px] dark:ring-1 dark:ring-zinc-700" />
            <span className="truncate">
              <span className="hidden sm:inline">Formula serializer</span>
              <span className="sm:hidden">Serializer</span>
            </span>
          </h1>
          <TabsList className="bg-card h-auto rounded-full p-1 shadow-sm dark:shadow-none">
            <TabsTrigger value="single" className={tabClass}>
              Single
            </TabsTrigger>
            <TabsTrigger value="batch" className={tabClass}>
              Batch
            </TabsTrigger>
          </TabsList>
        </header>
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
