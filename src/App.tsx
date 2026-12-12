import { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

function Single({ molten }: { molten: boolean }) {
  const [formula, setFormula] = useState("H2O");
  const { copied, copy } = useCopy();
  const result = useMemo(() => (formula.trim() ? serialize(formula) : null), [formula]);
  const hex = result?.ok ? (molten ? moltenHex(result.hex) : result.hex) : null;

  return (
    <div className="flex flex-col items-center gap-10 pt-8">
      <input
        value={formula}
        onChange={(e) => setFormula(e.target.value)}
        placeholder="H2O"
        spellCheck={false}
        autoComplete="off"
        autoFocus
        aria-label="Chemical formula"
        className="placeholder:text-muted-foreground/40 w-full border-b border-border bg-transparent pb-3 text-center font-mono text-2xl outline-none transition-colors focus:border-foreground"
      />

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

function Batch({ molten }: { molten: boolean }) {
  const [text, setText] = useState("CO2\nNaCl\nCa(OH)2\nC6H12O6\nCuSO4·5H2O");
  const { copied, copy } = useCopy();
  const rows = useMemo(
    () =>
      text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((f) => {
          const r = serialize(f);
          return { formula: f, hex: r.ok ? (molten ? moltenHex(r.hex) : r.hex) : null, error: r.ok ? null : r.error };
        }),
    [text, molten],
  );
  const hexes = rows.flatMap((r) => (r.hex ? [r.hex] : []));

  return (
    <div className="flex flex-col gap-6 pt-6">
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        placeholder="One formula per line"
        className="min-h-36 resize-none rounded-xl font-mono"
      />
      {rows.length > 0 && (
        <div className="flex flex-col">
          <div className="divide-border divide-y">
            {rows.map((r, i) => (
              <div key={i} className="group flex items-center gap-4 py-2.5">
                <span className="text-muted-foreground w-32 shrink-0 truncate font-mono text-sm">{r.formula}</span>
                {r.hex ? (
                  <>
                    <span className="flex-1 font-mono text-base font-medium tracking-[0.1em]">{r.hex}</span>
                    <button
                      onClick={() => copy(`r${i}`, r.hex!)}
                      aria-label={`Copy ${r.hex}`}
                      className="text-muted-foreground hover:text-foreground rounded-md p-1.5 opacity-60 transition group-hover:opacity-100"
                    >
                      {copied === `r${i}` ? <Check className="size-4" /> : <Copy className="size-4" />}
                    </button>
                  </>
                ) : (
                  <span className="text-destructive flex-1 text-xs">{r.error}</span>
                )}
              </div>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="mt-4 self-end rounded-full"
            disabled={!hexes.length}
            onClick={() => copy("all", hexes.join("\n"))}
          >
            {copied === "all" ? <Check /> : <Copy />}
            Copy all
          </Button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [molten, setMolten] = useState(false);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col px-[max(1.25rem,env(safe-area-inset-left))] pt-[max(3rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))]">
      <h1 className="text-lg font-semibold tracking-tight">Formula serializer</h1>
      <p className="text-muted-foreground mb-8 text-sm">Chemical formula to 8-digit hex.</p>

      <Tabs defaultValue="single">
        <div className="flex items-center justify-between gap-4">
          <TabsList>
            <TabsTrigger value="single">Single</TabsTrigger>
            <TabsTrigger value="batch">Batch</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
            <Checkbox id="molten" checked={molten} onCheckedChange={(v) => setMolten(v === true)} />
            <Label htmlFor="molten" className="cursor-pointer">
              Molten
            </Label>
          </div>
        </div>
        <TabsContent value="single">
          <Single molten={molten} />
        </TabsContent>
        <TabsContent value="batch">
          <Batch molten={molten} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
