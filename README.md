# Formula serializer

A small web page that turns a chemical formula into an 8-digit hex code. Built with React, Vite, Tailwind and shadcn/ui components.

## Encoding

1. Parse the formula. Groups (`()`, `[]`, `{}`) and hydrates (`·`, `*`, `.`) are expanded, and repeated elements are merged, so `CH3COOH` becomes C₂H₄O₂. Elements keep the order they first appear in.
2. Reject formulas with more than 3 distinct elements.
3. Find the element with the highest count (above 1; first one wins ties).
4. Write one byte per element: its atomic number. Right after the element with the highest count, write a count byte `0xF0 + count` (so the count is at most 15).
5. Fill the remaining bytes up to 4 with `0xFF`.

| Formula | Hex |
|---|---|
| H2O | `01F208FF` |
| CO2 | `0608F2FF` |
| NaCl | `0B11FFFF` |
| Ca(OH)2 | `1408F201` |
| C6H12O6 | `0601FC08` |

**Molten:** when checked, the code is shifted right by one hex digit and an `F` is put in front, keeping 8 digits (`01F208FF` → `F01F208F`). The last digit drops off.

Only the highest count is stored, so different formulas can share a code (`H2O` and `H2O2` both give `01F208FF`).

The encoder lives in [`src/lib/serialize.ts`](src/lib/serialize.ts).

## Development

```sh
npm install
npm run dev     # local dev server
npm run build   # type-check and build a single self-contained dist/index.html
```
