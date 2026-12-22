# First Version of the Budget Skill Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Claude Code and Codex skill whose script carries the previous month's `budget` block forward, converts currencies at the NBG rate, writes the month note, and prints totals for the discussion.

**Architecture:** `skills/budget-planner/` holds `SKILL.md` and one Node command line, `scripts/budget.ts`, with four commands: `plan`, `write`, `summary`, `convert`. `scripts/plugin/` is a port of the plugin's parse rules; the other modules hold the month, currency, carry-over and totals rules; `scripts/commands/` joins them. Tests live in the root `tests/`, with a made-up vault.

**Tech Stack:** Node 22.18+ running `.ts` by type stripping, `node:test`, `node:util` `parseArgs`, `node:crypto`, `fetch`, `Intl.NumberFormat`. Dev only: `typescript` (latest) and `@types/node@24`.

**Spec:** `docs/superpowers/specs/2026-12-23-first-version-design.md`. Product decisions: `docs/PRODUCT.md`, `docs/pdr/0001`–`0006`. Architecture: `docs/ARCHITECTURE.md`.

## Global Constraints

- The skill folder `skills/budget-planner/` has no dependency and no build: imports are relative `.ts` paths or `node:` modules (invariant I-1), and it holds no test (I-2).
- Node limits: no `enum`, no `namespace` with runtime code, no parameter properties, `.ts` extension on each relative import, `import type` for types.
- TypeScript style (`craft:typescript-conventions`): `type`, never `interface`; no `any`, `unknown` plus guards for parsed JSON, each item narrowed; braced bodies; a blank line before `return`; kebab-case files, one entity each; module-level data constants in CONSTANT_CASE; a type that two files use goes to `scripts/models/`, one per file.
- The plugin source: `kalinichenko88/obsidian-budget-planner-plugin`, version `1.3.0`, commit `e7125917ecbcd8f232c47bc99684e5e3c19e660b`, default branch `master`.
- Settings: `<vault>/.budget-planner/settings.json`; rates cache: `<vault>/.budget-planner/rates.json`. A vault is a folder that holds `.obsidian/`.
- Rates: `https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/`, no `currencies` filter, base `GEL`, rate divided by `quantity`.
- Every converted amount and income is `Math.round(original × perUnit)`.
- Earlier months: 3. Look-back for the source month and for earlier months: 24 months each.
- Money display: `new Intl.NumberFormat('en-US', { style: 'decimal' })`, as the plugin's `moneyFormatter`.
- On an error the command line prints one line `error: <message>` to stderr and exits with code 1.
- Code, docs and commit messages in English. All test data is made up: no name, amount or path from a real vault.
- The repository's check: `npm run check` (`tsc --noEmit` and `node --test "tests/**/*.test.ts"`). CI runs it on Node 24.

## Review Focus

- A vault with a Cyrillic or spaced folder in `monthNote` (`Журнал/Monthly {YYYY}-{MM}.md`): paths resolve and the notes are found. Test in Task 3.
- Notes with CRLF line endings: the main block is found and replaced, and front matter properties are read and set, with the other bytes unchanged. Tests in Tasks 3 and 6.
- A month note with more than one `budget` block: `write` changes only the first, and every byte after it stays. Test in Task 8.
- Settings that the model wrote wrong (lowercase code `usd`, a mark list that is a string, a note path with `..`): one error that names the key. Test in Task 2.
- NBG answers HTML or an empty list: `plan` falls back to `rates.json` with a warning, or stops with the network message. Test in Task 4.

---

### Task 1: Toolchain and the port of the plugin's rules

**Files:**
- Create: `package.json`, `tsconfig.json`, `.gitignore` (`node_modules/`), `.github/workflows/quality.yml`
- Create: `skills/budget-planner/package.json` (`{"type": "module"}`)
- Create: `skills/budget-planner/scripts/plugin/source.json`, `block-regex.ts`, `split-row-cells.ts`, `parse-budget.ts`, `format-budget.ts`, `format-money.ts`
- Create: `skills/budget-planner/scripts/models/parsed-budget.ts`
- Create: `docs/adr/0001-script-runtime.md`, `docs/adr/0002-parse-rules.md`
- Test: `tests/plugin-port.test.ts`

**Interfaces:**
- Produces:
  - `budgetBlockRegex(): RegExp`: a new `/```budget\s*\r?\n([\s\S]*?)^```/gm` on each call.
  - `splitRowCells(line: string): RowCells`, `escapeCell(value: string): string`, `type RowCells = { checkbox: string; name: string; amount: string; comment: string }`.
  - `parseBudget(code: string): ParsedBudget`, `NO_CATEGORY_ID = 'no-category-id'`, `NO_CATEGORY_NAME = 'no-category-name'`.
  - `type ParsedBudget = { categories: Map<string, string>; rows: Map<string, ParsedRow[]> }` and `type ParsedRow = { id: string; checked: boolean; name: string; amount: number; rawAmount: string; comment: string }`, in `models/parsed-budget.ts`.
  - `formatBudget(values: ParsedBudget): string`: the whole fenced block, as the plugin writes it.
  - `formatMoney(value: number): string`.
  - `source.json`: `{ "repository", "version": "1.3.0", "commit", "files": [{ "path", "sha" }] }` for the seven files of the spec's Constraints, with these blob SHAs: `constants.ts` `defc441639fa6993d123945039cdb425ec5f29ca`, `BudgetCodeParser.ts` `1de2e1fc8b8d3266027054bc2efdf3a9e3d9498c`, `splitRowCells.ts` `f6269efa1bafb832e9a06c8684868d053ee5f152`, `BudgetCodeFormatter.ts` `fd64fa6cd3888e63c1e83e46aa5ac49fb89315b6`, `Footer.svelte` `b1770e68ce3faed492cf116b64efa5d54337c77b`, `CategoryFooter.svelte` `a1479abb5a3853e4f624dbdc4823154a79be9fa1`, `moneyFormatter.ts` `099d9ff0c4fcd713cb42f1f83f1cfdd6636fc255`.

- [ ] **Step 1: Set up the toolchain**

Root `package.json`: `"private": true`, `"type": "module"`, `"engines": { "node": ">=22.18" }`, scripts `typecheck` = `tsc --noEmit`, `test` = `node --test "tests/**/*.test.ts"`, `check` = `npm run typecheck && npm test`. Run `npm install -D typescript @types/node@24`. `tsconfig.json`: `strict`, `noEmit`, `module` and `moduleResolution` `nodenext`, `target` `es2024`, `allowImportingTsExtensions`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `types: ["node"]`, `skipLibCheck`, `include: ["skills", "tests"]`. `quality.yml`: on push and pull request, `actions/checkout@v7`, `actions/setup-node@v7` with `node-version: 24` and npm cache, `npm ci`, `npm run check`. Before you commit it, check both majors with `gh api repos/<owner>/<repo>/releases/latest --jq .tag_name` (v7 on 2026-12-23).

- [ ] **Step 2: Write the failing tests** in `tests/plugin-port.test.ts`

Port the cases of the plugin's tests at `e712591`, with the same inputs and expected values, and apply the fixes that plugin issue #53 gives for them:

- `tests/BudgetCodeParser.test.ts`: all, except `should keep an aliased wikilink in the comment`, `should keep a comment made of several pipe-separated parts` and `should parse a row with no comment to an empty string` (redundant). `should not create phantom rows from plain text` asserts `rows.size === 1`.
- `tests/BudgetCodeFormatter.test.ts`: all, except `should format rows without comments` and `should be stable on a second pass` (redundant). The zero, decimal and negative amount tests become one loop over the three values, with the exact expected strings. `should handle rows with empty names or amounts` is renamed `keeps a row with an empty name`.
- `tests/BudgetBlockRegex.test.ts`: all, except the two `should not prematurely close on ``` inside …` tests and `should not match across block boundaries` (redundant).
- `src/codeblocks/helpers/splitRowCells.test.ts`: all.

Rewrite the `vitest` calls to `node:test` and `node:assert/strict`. Add:

```ts
test('keeps the raw amount cell', () => {
  const { rows } = parseBudget('A:\n\t[ ] | Rent | 1 500,50');
  const [row] = [...rows.values()][0];
  assert.equal(row.amount, 150050);
  assert.equal(row.rawAmount, '1 500,50');
});

test('keeps two categories with one name apart', () => {
  const { categories } = parseBudget('A:\n\t[ ] | x | 1\nA:\n\t[ ] | y | 2');
  assert.equal(categories.size, 2);
});

test('a regex from budgetBlockRegex starts at index 0', () => {
  const first = budgetBlockRegex();
  first.exec('```budget\nA:\n```\n');
  assert.equal(budgetBlockRegex().lastIndex, 0);
});

test('keeps the plugin behaviour of #57', () => {
  const budget = parseBudget('\t[ ] | A | 1\nX:\n\t[ ] | B | 2');
  assert.equal(budget.rows.get(NO_CATEGORY_ID)?.length, 1);
  assert.ok(!formatBudget(budget).includes('| A'));
});

test('keeps the plugin behaviour of #58', () => {
  assert.ok(formatBudget(parseBudget('\t[ ] | A | 1')).includes('no-category-name:'));
});

test('formatMoney matches the plugin', () => {
  assert.equal(formatMoney(29.229999999999997), '29.23');
  assert.equal(formatMoney(12345), '12,345');
});
```

- [ ] **Step 3: Run the tests to see them fail**

Run: `npm test`. Expected: FAIL, the modules do not exist.

- [ ] **Step 4: Port the rules**

Copy each plugin file and make only these edits: `.ts` extensions on imports; ids from a counter local to each `parseBudget` call (`c1`, `c2`… and `r1`, `r2`…), not `nanoid`; the class becomes the function `parseBudget`; the row also keeps `rawAmount` (the trimmed amount cell); types from `models/parsed-budget.ts`, not `svelte/store`; only line 4 of `constants.ts`, wrapped in `budgetBlockRegex()`. Keep every other rule as it is, also the behaviour of #57 and #58.

- [ ] **Step 5: Write ADR 0001 and ADR 0002**

Use the template of `craft:architecture` `adrs.md`. 0001 "Script runtime: TypeScript run by Node with no build step": the options of the spec's Approaches. 0002 "Parse rules: a port of the plugin's rules, not a dependency": options dependency (refused by Node under `node_modules`), submodule, vendoring script, new rules; it lists the edits of Step 4 and names `source.json` and the watch of Task 10 as its confirmation. Add both to the ADR index of `docs/ARCHITECTURE.md`.

- [ ] **Step 6: Run the check**

Run: `npm run check`. Expected: no type error, every test PASS. Run `bash <craft architecture dir>/scripts/invariants.sh`: I-1 and I-2 PASS.

- [ ] **Step 7: Commit**

`git commit -m "feat: port the plugin's parse rules with the toolchain"`

---

### Task 2: Vault and settings

**Files:**
- Create: `skills/budget-planner/scripts/vault.ts`, `settings.ts`, `models/settings.ts`, `skills/budget-planner/settings.example.json`
- Create: `tests/fixtures/vault/.obsidian/plugins/budget-planner/manifest.json` (`{"id": "budget-planner", "version": "1.3.0"}`), `tests/fixtures/vault/.budget-planner/settings.json`
- Create: `tests/helpers/copy-vault.ts`: `copyVault(): string`, a copy of `tests/fixtures/vault` in a new `mkdtemp` folder
- Test: `tests/settings.test.ts`

**Interfaces:**
- Produces:
  - `type Settings = { monthNote: string; baseCurrency: string; currencies: Record<string, string[]>; rates: { source: 'nbg' }; income: { property: string }; notes: { goals: string[]; debts: string[] } }`.
  - `openVault(dir: string): string`: the absolute vault root; throws `not a vault: <dir> has no .obsidian folder`.
  - `readSettings(root: string): Settings`: throws `no settings: <root>/.budget-planner/settings.json` when the file is missing, else validates every key.
  - `pluginVersionWarning(root: string): string | null`: `null` when `.obsidian/plugins/budget-planner/manifest.json` has the version of `source.json`, else a warning that names both versions, or says that the plugin is not installed.

- [ ] **Step 1: Write the failing tests**

Fixture settings: `monthNote` `Journal/Monthly/{YYYY}-{MM}.md`, `baseCurrency` `GEL`, `currencies` `{ "USD": ["$", "usd"], "EUR": ["€", "eur", "euro"] }`, `rates.source` `nbg`, `income.property` `total`, `notes` `{ "goals": ["Money/Goals.md"], "debts": [] }`. Tests:

- `openVault` on the fixture returns its absolute path; on `os.tmpdir()` it throws `not a vault`.
- `readSettings` on the fixture deep-equals the fixture.
- Each of these, written over the fixture settings, throws one error whose message holds the key: `baseCurrency: "gel"` → `baseCurrency`; `currencies.USD: "$"` → `currencies.USD`; `currencies.usd: ["$"]` → `currencies.usd`; `rates.source: "ecb"` → `rates.source` and `ecb`; `baseCurrency: "EUR"` with source `nbg` → `baseCurrency`; `monthNote: "Monthly.md"` (no `{YYYY}`) → `monthNote`; `notes.goals: ["../x.md"]` → `notes.goals`; `income.property: ""` → `income.property`.
- `pluginVersionWarning` is `null` on the fixture, and names `1.2.8` and `1.3.0` when the manifest says `1.2.8`.

- [ ] **Step 2: Run them to see them fail.** Run: `node --test tests/settings.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement `openVault`, `readSettings` and `pluginVersionWarning`**

Codes match `/^[A-Z]{3}$/`; marks are non-empty strings; a note path or `monthNote` resolved against the root must stay inside it. `settings.example.json` is the fixture settings with `notes` empty.

- [ ] **Step 4: Run the tests.** Expected: PASS.

- [ ] **Step 5: Commit** `feat: read and check the settings of a vault`

---

### Task 3: Month notes

**Files:**
- Create: `skills/budget-planner/scripts/months.ts`, `models/main-block.ts`, `models/month-note.ts`
- Create: fixture notes in `tests/fixtures/vault/Journal/Monthly/`: `2026-08.md`, `2026-09.md`, `2026-10.md`, `2026-12.md`, `2027-01.md` (no `2026-11.md`)
- Test: `tests/months.test.ts`

**Interfaces:**
- Consumes: `budgetBlockRegex`, `parseBudget`, `Settings`.
- Produces:
  - `addMonths(month: string, count: number): string` and `currentMonth(today: Date): string`, months as `YYYY-MM`, local time.
  - `parseMonthArgument(value: string | undefined, today: Date): string`: the next month when `undefined`; throws on a bad format, and on a month before `currentMonth(today)` with `the skill does not change past months`.
  - `monthNotePath(root: string, settings: Settings, month: string): string`.
  - `type MainBlock = { start: number; end: number; code: string }`; `findMainBlock(text: string): MainBlock | null`: the first match, `end` after its closing fence.
  - `type MonthNote = { month: string; path: string; text: string; block: MainBlock; budget: ParsedBudget }`.
  - `findHistory(root: string, settings: Settings, target: string): { source: MonthNote; earlier: MonthNote[] }`: the source is the latest month before `target`, at most 24 back, whose note exists and whose main block has a row; `earlier` is up to 3 such notes before the source, at most 24 back from it, latest first. Throws `no month with a budget in the 24 months before <target>`.

Fixture notes (front matter `total: 4000`, and for 2026-12 `total: 4149` and `total_eur: 1500`; the main block first, then, in 2026-12, a second `budget` block `Subscriptions:` with one row):

| Month | Main block |
| --- | --- |
| 2026-08, 2026-09 | `Fixed:` Rent \| 1300 \| $500; Phone \| 30. `Savings:` Save \| 360 \| 120 euro. `Spending:` Groceries \| 900; Gym \| 60 |
| 2026-10 | the same with no Gym |
| 2026-12 | `Fixed:` [x] Rent \| 1300 \| $500; [x] Phone \| 30. `Savings:` Save \| 360 \| 120 euro. `Spending:` Groceries \| 1000; Birthday gift \| 200 |
| 2027-01 | `total:` empty, an empty `budget` block, as a template gives it |

- [ ] **Step 1: Write the failing tests**

- `addMonths('2026-12', 1) === '2027-01'`, `addMonths('2027-01', -1) === '2026-12'`, `addMonths('2026-03', -24) === '2024-03'`.
- `parseMonthArgument(undefined, new Date(2026, 11, 20)) === '2027-01'`; `'2026-12'` passes on that day; `'2026-11'` throws `past months`; `'2026-13'` throws.
- `findMainBlock` on a note with two blocks returns the first; on a CRLF note it finds the block and `text.slice(start, end)` starts with ```` ```budget ```` and ends with ```` ``` ````.
- `findHistory(root, settings, '2027-01')`: source `2026-12`; earlier months `['2026-10', '2026-09', '2026-08']` (the gap 2026-11 skipped).
- With `monthNote` `Журнал/Monthly {YYYY}-{MM}.md` and the notes copied there, `findHistory` finds the same months.
- With every note removed, `findHistory` throws `no month with a budget`.

- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement the functions in `months.ts`.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: find the month notes and their main blocks`

---

### Task 4: Rates and currency amounts

**Files:**
- Create: `skills/budget-planner/scripts/rates.ts`, `currency.ts`, `models/rates.ts`, `models/comment-amount.ts`
- Create: `tests/fixtures/nbg.json`: a recorded answer of the NBG endpoint with no filter, cut to USD (`rate` 2.5843, `quantity` 1), EUR (2.766, 1) and JPY (1.7, 100), date `2026-12-23T00:00:00.000Z`
- Test: `tests/rates.test.ts`, `tests/currency.test.ts`

**Interfaces:**
- Consumes: `Settings`.
- Produces:
  - `type Rates = { source: 'nbg'; base: 'GEL'; date: string; fetchedOn: string; perUnit: Record<string, number> }`: `date` is the NBG date `YYYY-MM-DD`; `fetchedOn` is the local date of the run.
  - `type FetchJson = (url: string) => Promise<unknown>`.
  - `getRates(options: { root: string; settings: Settings; today: Date; fetchJson: FetchJson; cacheOnly?: boolean }): Promise<{ rates: Rates; warnings: string[] }>`. With `cacheOnly`, it reads `rates.json` and throws `no saved rates` when it is missing. Else it reuses `rates.json` when its `fetchedOn` is today; else it fetches once, checks the answer, and saves it. A thrown fetch, a non-array, an empty list, or no entry for a code of the settings is a failure: it falls back to `rates.json` with the warning `NBG did not answer: rates of <date> from rates.json`, or throws `no rates: allow the network for nbg.gov.ge, then run again`.
  - `type CommentAmount = { kind: 'none' } | { kind: 'amount'; amount: number; code: string } | { kind: 'ambiguous' }`, tagged by `kind`.
  - `readCommentAmount(comment: string, currencies: Settings['currencies']): CommentAmount`.
  - `convertAmount(amount: number, code: string, rates: Rates): number`: `Math.round(amount × perUnit[code])`, `Math.round(amount)` for the base; throws `no rate for <code>`.

- [ ] **Step 1: Write the failing tests**

`readCommentAmount` with the fixture currencies:

| Comment | Result |
| --- | --- |
| `$50`, `50$`, `$640 ✅`, `12.5 usd` | amount 50 / 50 / 640 / 12.5, USD |
| `€120`, `120 euro`, `120 EURO rest`, `900 euro` | amount, EUR |
| `$1,500`, `$1 500`, `1 500 euro` | ambiguous |
| `maybe $40 later`, `eur: 300 + 200`, `120 euros`, `` | none |

`convertAmount(500, 'USD', rates) === 1292`, `convertAmount(120, 'EUR', rates) === 332`, `convertAmount(100, 'JPY', rates) === 2` (1.7 / 100 per yen), `convertAmount(16.6, 'GEL', rates) === 17`.

`getRates` with a stub `fetchJson`: the fixture answer gives `perUnit.USD === 2.5843` and `date === '2026-12-23'`, and saves `rates.json`; a second call on the same day does not call the stub; a stub that throws, one that returns `'<html>'`, `[]`, or the fixture with no EUR entry falls back to the saved file with the warning; the same with no saved file throws `allow the network for nbg.gov.ge`; `cacheOnly` never calls the stub.

- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement `getRates`, `readCommentAmount` and `convertAmount`.** The real `fetchJson` is `(url) => fetch(url, { signal: AbortSignal.timeout(10_000) }).then(...)` with a check of `response.ok`. A mark is matched as text, not as a regex, with no regard to case; a suffix mark must not be followed by a letter.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: fetch NBG rates and read amounts in comments`

---

### Task 5: Carry-over rules

**Files:**
- Create: `skills/budget-planner/scripts/carry-over.ts`, `models/plan-row.ts`, `models/missing-row.ts`
- Test: `tests/carry-over.test.ts`

**Interfaces:**
- Consumes: `ParsedBudget`, `MonthNote`, `Rates`, `readCommentAmount`, `convertAmount`, `NO_CATEGORY_ID`.
- Produces:
  - `type PlanRow = { id: string; categoryId: string; category: string; name: string; amount: number; comment: string; converted: { from: number; code: string; rate: number } | null }`.
  - `type MissingRow = PlanRow & { lastMonth: string }`. Its `categoryId` is the id of the first category of the new block with the same name, or `new:<name>` when there is none.
  - `rowKey(name: string): string`.
  - `amountWarnings(budget: ParsedBudget): string[]`: one warning for each amount cell with a comma or a space between digits, naming the row.
  - `toBudget(rows: PlanRow[], added?: MissingRow[]): ParsedBudget`: the categories in the order of `rows`, by `categoryId`, every row unticked, each added row at the end of its category, and a `new:<name>` category made at the end of the block.
  - `checkBlockShape(note: MonthNote): void`: throws, naming the note path and #57, when rows stand above the first category; or naming #58, when the block has rows and no category line.
  - `carryOver(input: { source: MonthNote; earlier: MonthNote[]; settings: Settings; rates: Rates }): { rows: PlanRow[]; newRowIds: string[]; missingRows: MissingRow[]; warnings: string[] }`. Rows get the ids `r1`, `r2`… in block order; missing rows `m1`, `m2`… in the order of their latest earlier month, then block order.

- [ ] **Step 1: Write the failing tests** with the Task 3 fixture and rates:

- `rowKey(' Rent   Flat. ') === 'rent flat'`, `rowKey('Tax:') === 'tax'`, `rowKey('Новая  Книга.') === 'новая книга'`.
- From source 2026-12: 6 rows, none checked in the output, Rent `amount` 1292 with `converted` `{ from: 500, code: 'USD', rate: 2.5843 }`, Save 332 from 120 EUR, Phone 30 with `converted` `null`.
- `newRowIds` holds only the id of Birthday gift.
- `missingRows` holds Gym: amount 60, category `Spending`, `lastMonth` `2026-09`.
- A row named `Phone.` in the source is not new (its key is `phone`).
- A source amount cell `1 500,50` gives a warning that names the row; a comment `$1,500` gives a warning and the row keeps its amount, with `converted` `null`.
- With `earlier` empty: no new row, no missing row, and the warning `history too short`.
- `checkBlockShape` throws `#57` for `\t[ ] | A | 1\nX:\n\t[ ] | B | 2`, and `#58` for `\t[ ] | A | 1`.
- `toBudget(rows, [gym])` puts Gym last in `Spending`; a missing row whose category is `Health`, which the new block lacks, ends up in a new last category `Health`; `formatBudget(toBudget(rows))` holds no `[x]`.

- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement `rowKey`, `checkBlockShape`, `amountWarnings`, `carryOver` and `toBudget`.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: carry the previous month forward and flag unusual rows`

---

### Task 6: Totals, front matter and the digest

**Files:**
- Create: `skills/budget-planner/scripts/totals.ts`, `front-matter.ts`, `digest.ts`, `models/totals.ts`
- Test: `tests/totals.test.ts`, `tests/front-matter.test.ts`

**Interfaces:**
- Consumes: `ParsedBudget`, `formatMoney`, `Rates`.
- Produces:
  - `type Totals = { categories: { name: string; total: number; display: string }[]; total: number; display: string }`.
  - `budgetTotals(budget: ParsedBudget): Totals`: sums as the plugin's footers do, every row of `budget.rows` for the grand total.
  - `incomeSummary(totals: Totals, income: number | null): { income: number | null; left: number | null; shares: { name: string; percent: number }[] | null }`: `left` is `income − total`; `percent` is `Math.round(total / income × 100)`; `null` with no income or income 0.
  - `readProperty(text: string, name: string): string | null` and `setProperty(text: string, name: string, value: number): string`, inside the front matter that opens the note.
  - `planDigest(parts: { sourceBlock: string; targetText: string | null; rates: Rates }): string`: the first 16 hex characters of a `node:crypto` SHA-256 of `JSON.stringify(parts)`.

- [ ] **Step 1: Write the failing tests**

- Totals of the 2026-12 fixture block: `Fixed` 1330, `Savings` 360, `Spending` 1200, total 2890, display `2,890`.
- `incomeSummary` with income 4000: left 1110, Fixed 33 %; with `null`: all three `null`.
- `readProperty('---\ntotal: 16\ntags: []\n---\n# x', 'total') === '16'`, also with `\r\n` line ends; `total:` with no value gives `null`; a note with no front matter gives `null`; a `total:` line in the body is not read.
- `setProperty` changes an existing line, adds the line at the end of the front matter, or adds a front matter block to a note with none; on a CRLF note it keeps `\r\n` and changes no other byte.
- `planDigest` changes when one character of `targetText` changes, and is equal for equal parts.

- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement the functions.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: count totals and edit front matter properties`

---

### Task 7: The commands `plan`, `summary`, `convert` and the command line

**Files:**
- Create: `skills/budget-planner/scripts/budget.ts`, `commands/plan.ts`, `commands/summary.ts`, `commands/convert.ts`, `models/plan.ts`, `models/summary.ts`, `models/command-context.ts`
- Test: `tests/commands.test.ts`

**Interfaces:**
- Consumes: Tasks 2–6.
- Produces:
  - `type CommandContext = { root: string; settings: Settings; today: Date; fetchJson: FetchJson }`.
  - `type Plan = { target: { month: string; path: string; exists: boolean; hasRows: boolean }; source: { month: string; path: string; income: number | null; incomeOriginal: { amount: number; code: string } | null }; earlierMonths: string[]; rows: PlanRow[]; newRowIds: string[]; missingRows: MissingRow[]; warnings: string[]; rates: Rates; totals: Totals; notes: { goals: { path: string; exists: boolean }[]; debts: { path: string; exists: boolean }[] }; digest: string }`.
  - `buildPlan(context: CommandContext, month: string, options?: { cacheOnly?: boolean }): Promise<Plan>`, which `write` reuses. Its `totals` is `budgetTotals(toBudget(rows))`. The plugin version warning and the rate warnings go into `warnings`. `incomeOriginal` reads `<property>_<code>` for each code of the settings.
  - `type Summary = { month: string; path: string; totals: Totals; income: number | null; left: number | null; shares: { name: string; percent: number }[] | null; warnings: string[] }`.
  - `runSummary(context: CommandContext, month: string): Summary`. The income is the income property of the note, as a number, or `null` with a warning when it is not a number. Its other warnings are `amountWarnings` of the target block.
  - `runConvert(context: CommandContext, amount: number, code: string): Promise<{ amount: number; code: string; base: string; result: number; rate: number; date: string }>`.
  - `budget.ts`: `parseArgs` with the command as the first positional; options `--vault`, `--month`, `--expect`, `--income`, `--income-currency` (default the base), `--drop` and `--add` (multiple), `--replace`. `parseArgs` takes one value for each option, so the income and its currency are two options. It prints the command's result as JSON with two-space indent; any thrown error goes to stderr as `error: <message>`, exit code 1.

- [ ] **Step 1: Write the failing tests** on a `copyVault()` copy, `today` 2026-12-20, the NBG fixture as `fetchJson`:

- `buildPlan(context, '2027-01')`: `target.exists` true, `hasRows` false; `source.month` `2026-12`, `income` from the fixture, `incomeOriginal` `{ amount: 1500, code: 'EUR' }`; `earlierMonths` `['2026-10', '2026-09', '2026-08']`; `rows`, `newRowIds` and `missingRows` as in Task 5; `totals.total` 2854 (1292 + 30 + 332 + 1000 + 200); `notes.goals` `[{ path: 'Money/Goals.md', exists: false }]`; `digest` 16 characters.
- `runSummary` on 2026-12: the totals of Task 6, `income` 4149, `left` 1259.
- `runConvert(context, 100, 'EUR')`: `result` 277, `rate` 2.766, `date` `2026-12-23`.
- The command line, run as a child process with `--vault` on the copy: `plan --month 2026-11` exits 1 with stderr `error: the skill does not change past months`; `convert 100 XYZ` exits 1 with `no rate for XYZ`.

- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement the commands and `budget.ts`.** `buildPlan` calls `checkBlockShape` on the source. The real `fetchJson` comes from `rates.ts`; `budget.ts` builds the context with `openVault(values.vault ?? process.cwd())` and `new Date()`.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: add the plan, summary and convert commands`

---

### Task 8: The command `write`

**Files:**
- Create: `skills/budget-planner/scripts/commands/write.ts`
- Modify: `skills/budget-planner/scripts/budget.ts` (dispatch `write`)
- Test: `tests/write.test.ts`

**Interfaces:**
- Consumes: `buildPlan`, `runSummary`, `toBudget`, `formatBudget`, `parseBudget`, `budgetTotals`, `findMainBlock`, `setProperty`, `convertAmount`.
- Produces: `runWrite(context: CommandContext, input: { month: string; expect: string; income: number; incomeCurrency: string; drop: string[]; add: string[]; replace: boolean }): Promise<Summary>`.

The order inside `runWrite`:

1. `buildPlan` with `cacheOnly`. A digest other than `expect` throws `the notes or the rates changed after the plan: run plan again`.
2. No target note throws `create the note of <month> from your template first`; no main block throws `add an empty budget block to <path>`; a main block with rows and no `replace` throws `the budget of <month> has rows: ask the person, then pass --replace`.
3. An id in `drop` that is not a row id, or in `add` that is not a missing-row id, throws and names the id.
4. `toBudget(kept rows, added rows)`, then the main block replaced with `formatBudget` of it.
5. The income property set to `convertAmount(income, incomeCurrency, rates)`, and `<property>_<code>`, with the code in lower case, to `income` when the currency is not the base.
6. The new text parsed again: the names, amounts, comments, ticks and `budgetTotals` must equal those of the built budget, else throw `self-check failed: nothing written`.
7. The file written, then `runSummary` returned.

- [ ] **Step 1: Write the failing tests** on a `copyVault()` copy:

- A `write` with the plan's digest, income 1500 EUR, `drop` the Birthday gift id and `add` the Gym id: the 2027-01 main block, parsed, has Rent 1292 (comment `$500`), Phone 30, Save 332, Groceries 1000, Gym 60 at the end of `Spending`, no Birthday gift, no tick; `total` is 4149 and `total_eur` 1500; the text after the main block is byte-equal to the text before the write.
- A note with a second `budget` block after the main one: that block stays byte-equal.
- A wrong digest throws `changed after the plan` and leaves the file byte-equal; so do an unknown id, and a target with rows without `replace`. With `replace`, the rows are replaced.
- A `write` makes no call to `fetchJson`.
- An income in GEL writes `total` only.

- [ ] **Step 2: Run them to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement `runWrite`** and its dispatch in `budget.ts`.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: write the carried-over month into its note`

---

### Task 9: `SKILL.md`, the README and the docs

**Files:**
- Create: `skills/budget-planner/SKILL.md`, `README.md`
- Modify: `docs/ARCHITECTURE.md` (the codemap of `scripts/`, the limits of decomposition from the project's own sizes, by `first-file.md` of `craft:architecture`)
- Test: `tests/cli.test.ts`

**Interfaces:**
- Consumes: the command line of Tasks 7 and 8.

- [ ] **Step 1: Write the failing end-to-end test**

As child processes on a `copyVault()` copy, with the rates of `tests/fixtures/nbg.json` saved first as `rates.json` with `fetchedOn` today (so no network): `plan --month 2027-01`, then `write --month 2027-01 --expect <digest> --income 1500 --income-currency EUR --drop <Birthday gift id> --add <Gym id>`, then `summary --month 2027-01`: each exits 0 and prints JSON; the summary `income` is 4149 and its `left` is 4149 minus its total.

- [ ] **Step 2: Run it.** Run: `node --test tests/cli.test.ts`. Expected: PASS, since Tasks 7 and 8 built each command; a FAIL here is a defect of those tasks.

- [ ] **Step 3: Write `SKILL.md`**

Front matter: `name: budget-planner`; a `description` that says it builds or updates the monthly budget of the Obsidian plugin Budget Planner in a vault, and when to use it; `allowed-tools: Bash(node --version) Bash(node "${CLAUDE_SKILL_DIR}/scripts/budget.ts" *)`. The body says that `SKILL_DIR` is the folder of this file (`${CLAUDE_SKILL_DIR}` in Claude Code), and gives the seven steps of the spec's *The flow in `SKILL.md`*, with each command line, the meaning of each JSON field that the model shows, and these rules: the model does no arithmetic, and every number it shows or writes comes from the person or the script; it may point out names that look like the same row with a typo, but it never changes a key or a flag; outside the discussion it writes only the settings file; a target block with rows gets `--replace` only after the person agrees; the advice says that an AI wrote it and that it is no professional advice, and gives no advice on investment products or taxes; on `no rates: allow the network`, it asks the person to allow `nbg.gov.ge`. Setup writes `.budget-planner/settings.json` in the shape of `settings.example.json`, after the person confirms each path.

- [ ] **Step 4: Write the README**: what the skill does, Node 22.18 or later, the install (link or copy `skills/budget-planner` into `~/.claude/skills/budget-planner` and `~/.agents/skills/budget-planner`), how to call it (`/budget-planner`, `$budget-planner`), the settings file, and the template rule of PDR 0004 (an empty `budget` block in the month template).

- [ ] **Step 5: Update `docs/ARCHITECTURE.md`**: the codemap of `scripts/` (`plugin/`, `models/`, `commands/`, the rule modules), and the limits from the code's sizes. Run `invariants.sh`: I-1 and I-2 PASS.

- [ ] **Step 6: Run the check.** `npm run check`. Expected: PASS.

- [ ] **Step 7: Try the skill once** in Claude Code with the folder linked into `~/.claude/skills/`, on a copy of the fixture vault: `/budget-planner` runs the flow to the summary.

- [ ] **Step 8: Commit** `feat: add the skill instructions and the install guide`

---

### Task 10: The watch on the plugin's rules

**Files:**
- Create: `.github/workflows/upstream.yml`

- [ ] **Step 1: Write the workflow**: `schedule` weekly and `workflow_dispatch`; one job on `ubuntu-latest` with `actions/checkout@v7`; one `run:` step with `GH_TOKEN: ${{ github.token }}` and `SOURCE_JSON` defaulting to `skills/budget-planner/scripts/plugin/source.json`. It reads the file with `jq`, gets each file's current blob SHA with `gh api repos/kalinichenko88/obsidian-budget-planner-plugin/contents/<path>?ref=master --jq .sha`, prints each path whose SHA differs, and exits 1 when one differs.

- [ ] **Step 2: Run the step's script locally**, first on `source.json` (expected: exit 0, since `master` has not changed these files since `e712591`), then with `SOURCE_JSON` set to a scratch copy in which one SHA has one character changed (expected: exit 1, and the output names that path). After the push, `gh workflow run upstream.yml` and `gh run watch`: expected success.

- [ ] **Step 3: Commit** `ci: watch the plugin's parse rules for changes`
