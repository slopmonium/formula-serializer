import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Check, Copy, Plus, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ElementCount, HexDigit } from "@/lib/serialize";
import { prefersReducedMotion, useBatch, useCopy, useSingle } from "@/lib/state";
import { cn } from "@/lib/utils";

/* ---------------------------------------------------------------- pieces */

const DIGIT_CLASS: Record<HexDigit["role"], string> = {
  element: "text-white",
  count: "text-primary",
  pad: "text-pad",
  molten: "text-molten",
};

/**
 * The hex code, one span per digit.
 *
 * Each digit is keyed by its position in the un-shifted code plus its value,
 * so only digits that actually change remount and roll in. Turning Molten on
 * or off slides the whole row one digit sideways, so you can see the shift.
 */
function Digits({ digits, molten }: { digits: HexDigit[]; molten: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prevMolten = useRef(molten);

  useLayoutEffect(() => {
    const row = ref.current;
    if (prevMolten.current !== molten && row && !prefersReducedMotion()) {
      const w = (row.children[0] as HTMLElement | undefined)?.getBoundingClientRect().width ?? 0;
      row.animate([{ transform: `translateX(${molten ? -w : w}px)` }, { transform: "none" }], {
        duration: 300,
        easing: "cubic-bezier(0.2, 0.9, 0.3, 1)",
      });
    }
    prevMolten.current = molten;
  }, [molten]);

  return (
    <span ref={ref} className="inline-block whitespace-nowrap">
      {digits.map((d, i) => {
        const src = molten ? i - 1 : i;
        const isMolten = d.role === "molten";
        return (
          <span
            key={isMolten ? "molten" : `${src}-${d.char}`}
            className={cn("inline-block", DIGIT_CLASS[d.role], isMolten ? "animate-ignite" : "animate-digit-in")}
            style={isMolten ? undefined : { animationDelay: `${src * 18}ms` }}
          >
            {d.char}
          </span>
        );
      })}
    </span>
  );
}

/** Placeholder shown in the hex panel when there's nothing valid to show. */
function EmptyDigits() {
  return <span className="text-pad/60 animate-fade-up inline-block">--------</span>;
}

/** A handful of sparks that fly out from the middle of the parent, once. */
function Burst({ id }: { id: number }) {
  const [alive, setAlive] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setAlive(false), 700);
    return () => clearTimeout(t);
  }, []);
  if (!alive || prefersReducedMotion()) return null;
  const sparks = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 + (id % 7) * 0.3;
    const r = 34 + (i % 3) * 10;
    return { dx: Math.cos(a) * r, dy: Math.sin(a) * r, c: ["bg-primary", "bg-white", "bg-molten"][i % 3] };
  });
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      {sparks.map((s, i) => (
        <span
          key={i}
          className={cn("animate-burst absolute top-1/2 left-1/2 size-1.5 rounded-full", s.c)}
          style={{ "--dx": `${s.dx}px`, "--dy": `${s.dy}px` } as React.CSSProperties}
        />
      ))}
    </span>
  );
}

/** Copy feedback: icon pops to a check, and sparks fly. */
function useCopyFx() {
  const { copied, copy } = useCopy();
  const [bursts, setBursts] = useState<Record<string, number>>({});
  const run = (key: string, text: string) => {
    copy(key, text);
    setBursts((b) => ({ ...b, [key]: (b[key] ?? 0) + 1 }));
  };
  return { copied, copy: run, burst: (key: string) => bursts[key] ?? 0 };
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
        className={cn(
          "cursor-pointer text-sm font-medium transition-colors select-none",
          checked ? "text-foreground" : "text-muted-foreground",
        )}
      >
        Molten
      </label>
    </div>
  );
}

/** Elements with subscript counts and atomic numbers, e.g. "H₂ Z1  O Z8". */
function ElementList({ elements, maxPos }: { elements: ElementCount[]; maxPos: number }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {elements.map((e, i) => (
        <span
          key={`${e.symbol}-${e.count}-${i === maxPos}`}
          className="animate-fade-up whitespace-nowrap"
          style={{ animationDelay: `${i * 40}ms` }}
        >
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
    <span className="animate-fade-up flex items-center gap-1.5">
      <span className={cn("size-2 rounded-full", dot)} />
      {children}
    </span>
  );
}

function CopyIcon({ done }: { done: boolean }) {
  return done ? (
    <Check key="done" className="animate-pop size-4" />
  ) : (
    <Copy key="copy" className="size-4" />
  );
}

const primaryButton =
  "bg-primary text-primary-foreground relative flex items-center gap-2 rounded-full text-sm font-semibold transition-[filter,transform] duration-150 outline-none hover:brightness-110 active:scale-95 focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-40 disabled:active:scale-100";

/* ---------------------------------------------------------------- single */

function Single() {
  const s = useSingle();
  const { copied, copy, burst } = useCopyFx();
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
            "placeholder:text-muted-foreground/40 w-full min-w-0 bg-transparent font-semibold tracking-tight transition-[font-size] duration-200 outline-none",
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
          <ArrowRight key={s.hex ?? "none"} className="animate-nudge size-5" />
        </span>
      </div>

      <section className="bg-panel relative flex min-h-56 flex-col justify-between gap-6 rounded-[28px] p-6 text-white sm:min-h-72 sm:p-7 dark:ring-1 dark:ring-zinc-800">
        {burst("main") > 0 && (
          <span key={burst("main")} aria-hidden="true" className="animate-flash pointer-events-none absolute inset-0 rounded-[28px]" />
        )}
        <span className="text-sm font-medium text-zinc-400">Hex</span>
        <button
          onClick={() => s.hex && copy("main", s.hex)}
          disabled={!s.hex}
          aria-label={s.hex ? `${s.hex}, copy` : "No code yet"}
          className="focus-visible:ring-primary -mx-2 w-fit rounded-xl px-2 text-left font-mono text-[2.6rem] leading-none font-medium tracking-[0.04em] outline-none focus-visible:ring-2 sm:text-6xl sm:tracking-[0.06em]"
        >
          {s.hex ? <Digits digits={s.digits} molten={s.molten} /> : <EmptyDigits />}
        </button>
        <div className="flex min-h-10 items-center justify-between gap-4" aria-live="polite">
          {s.error ? (
            <p key={s.error} className="animate-fade-up text-sm text-red-300">
              {s.error}
            </p>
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
              <CopyIcon done={copied === "main"} />
              {copied === "main" ? "Copied" : "Copy"}
              {burst("main") > 0 && <Burst key={burst("main")} id={burst("main")} />}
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
  const { copied, copy, burst } = useCopyFx();
  const [leaving, setLeaving] = useState<Set<number>>(() => new Set());
  // Stagger the cards only on first show; cards added later appear at once.
  const [staggered, setStaggered] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setStaggered(false), 800);
    return () => clearTimeout(t);
  }, []);

  // Play a short exit, then remove. The row is removed by id, so typing
  // elsewhere during the animation is safe.
  const removeCard = (id: number) => {
    setLeaving((s) => new Set(s).add(id));
    setTimeout(
      () => {
        b.remove(id, false);
        setLeaving((s) => {
          const n = new Set(s);
          n.delete(id);
          return n;
        });
      },
      prefersReducedMotion() ? 0 : 170,
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {b.items.map(({ row, hex, error, digits }, index) => {
          const empty = row.formula === "";
          const isLeaving = leaving.has(row.id);
          // One element tree for both states, so the input keeps focus when the
          // "add" card turns into a full card as you type.
          return (
            <li
              key={row.id}
              style={staggered ? { animationDelay: `${index * 45}ms` } : undefined}
              className={cn(
                "group relative flex flex-col gap-4 rounded-3xl p-5 transition-[background-color,border-color,box-shadow,translate] duration-200",
                isLeaving ? "animate-card-out pointer-events-none" : "animate-card-in",
                empty
                  ? "border-input focus-within:border-primary text-muted-foreground min-h-[88px] justify-center border-2 border-dashed sm:min-h-[136px]"
                  : "bg-card shadow-sm hover:-translate-y-0.5 hover:shadow-md dark:shadow-none",
              )}
            >
              <div className="flex items-center gap-3">
                {empty && <Plus className="size-5 shrink-0 transition-transform group-focus-within:rotate-90" aria-hidden="true" />}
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
                    className="bg-panel focus-visible:ring-primary relative flex min-w-0 items-center justify-between rounded-2xl px-4 py-3 text-left text-white transition-transform duration-150 outline-none focus-visible:ring-2 active:scale-[0.98] dark:ring-1 dark:ring-zinc-800"
                  >
                    {burst(`r${row.id}`) > 0 && (
                      <span
                        key={burst(`r${row.id}`)}
                        aria-hidden="true"
                        className="animate-flash pointer-events-none absolute inset-0 rounded-2xl"
                      />
                    )}
                    <span className="font-mono text-lg tracking-[0.08em]">
                      <Digits digits={digits} molten={row.molten} />
                    </span>
                    {copied === `r${row.id}` ? (
                      <Check key="done" className="text-primary animate-pop size-4" />
                    ) : (
                      <Copy key="copy" className="size-4 text-zinc-500" />
                    )}
                  </button>
                ) : (
                  <p key={error} className="text-destructive animate-fade-up rounded-2xl bg-red-50 px-4 py-3 text-sm dark:bg-red-950/40">
                    {error}
                  </p>
                ))}
              {!empty && (
                <button
                  onClick={() => removeCard(row.id)}
                  aria-label={`Remove ${row.formula}`}
                  className="bg-card text-muted-foreground hover:text-foreground focus-visible:ring-primary ring-border absolute -top-2 -right-2 grid size-7 place-items-center rounded-full opacity-0 shadow-sm ring-1 transition outline-none group-focus-within:opacity-100 group-hover:opacity-100 hover:rotate-90 focus-visible:opacity-100 focus-visible:ring-2 [@media(hover:none)]:opacity-100"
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
        <CopyIcon done={copied === "all"} />
        {copied === "all" ? "Copied" : `Copy all ${b.hexes.length} ${b.hexes.length === 1 ? "code" : "codes"}`}
        {burst("all") > 0 && <Burst key={burst("all")} id={burst("all")} />}
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------- page */

const tabClass =
  "relative z-10 h-9 w-[5.25rem] flex-none rounded-full px-0 text-muted-foreground transition-colors duration-200 data-[state=active]:bg-transparent data-[state=active]:text-primary-foreground data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent dark:data-[state=active]:border-transparent";

export default function App() {
  const [tab, setTab] = useState("single");
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-[max(1rem,env(safe-area-inset-left))] pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-10">
      <Tabs value={tab} onValueChange={setTab} className="gap-6 sm:gap-8">
        <header className="flex items-center justify-between gap-3">
          <h1 className="flex min-w-0 items-center gap-2.5 text-lg font-semibold tracking-tight">
            <img
              src={`${import.meta.env.BASE_URL}favicon.svg`}
              alt=""
              className="size-9 shrink-0 rounded-[8px] transition-transform duration-300 ease-[cubic-bezier(0.3,1.6,0.5,1)] hover:-rotate-6 hover:scale-110 dark:ring-1 dark:ring-zinc-700"
            />
            <span className="truncate">
              <span className="hidden sm:inline">Formula serializer</span>
              <span className="sm:hidden">Serializer</span>
            </span>
          </h1>
          <TabsList className="bg-card relative h-auto rounded-full p-1 shadow-sm dark:shadow-none">
            {/* The blue pill glides to the active tab. */}
            <span
              aria-hidden="true"
              className={cn(
                "bg-primary absolute inset-y-1 left-1 w-[5.25rem] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)]",
                tab === "batch" && "translate-x-full",
              )}
            />
            <TabsTrigger value="single" className={tabClass}>
              Single
            </TabsTrigger>
            <TabsTrigger value="batch" className={tabClass}>
              Batch
            </TabsTrigger>
          </TabsList>
        </header>
        <TabsContent value="single" className="animate-fade-up">
          <Single />
        </TabsContent>
        <TabsContent value="batch" className="animate-fade-up">
          <Batch />
        </TabsContent>
      </Tabs>
    </div>
  );
}
