# First version of the budget skill: design

- Date: 2026-12-23
- Status: approved
- Product decisions: [PRODUCT.md](../../PRODUCT.md), PDR [0001](../../pdr/0001-first-version.md), [0002](../../pdr/0002-distribution.md), [0003](../../pdr/0003-currencies.md), [0004](../../pdr/0004-month-note.md), [0005](../../pdr/0005-income.md), [0006](../../pdr/0006-advice.md)

## Intent

The author of the Budget Planner plugin keeps one note for each month, with a
`budget` code block in it. The author stopped doing this because carrying the
rows from one month to the next by hand, and converting the amounts from other
currencies, got too hard. The skill makes the budget of a new month in a few
minutes: it carries the previous month forward, converts the currencies at the
rate of the day, and asks the person only about the rows that look unusual.

The skill runs in Claude Code and in Codex. It lives in a public repository
(PDR 0002), so nothing about one person's vault is in its code.

## Goals

- Build the main `budget` block of a target month from the main block of the
  previous month, with no manual carry-over.
- Recalculate each row that has an amount in another currency, at the rate of
  the run day, rounded to a whole number.
- Mark the rows that need the person's decision: new rows and missing rows.
- Ask for the income of the month, convert it, and keep it in the note in the
  base currency and in its own currency (PDR 0005).
- Write the block into the note of the target month only after the person
  agrees.
- After the write, print the totals and what is left, and then discuss the
  costs with the person (PDR 0006).
- Remember the settings, including the paths of the notes about goals and
  debts, in one file in the vault.

## Non-goals

- Change the format of the `budget` block or anything in the plugin.
- Read the whole vault on each run.
- Advice on investment products or taxes, a bank connection, payments.
- A catalog install (plugin marketplace, skills.sh). This comes later
  (PDR 0002).
- A rate source other than the National Bank of Georgia (PDR 0003).
- Income rows in the main block. The design takes the main block as costs
  and savings; the person gives the income on each run (PDR 0005).
- Create the month note. The person's template does it (PDR 0004).

## Anti-goals

The work fails, even when it runs, if:

- an amount in the written block differs from what the plugin reads, or from
  the converted amount that the person saw;
- the skill overwrites rows in a note that the person edited, without asking;
- the skill changes the note of a past month, or ticks a row as paid;
- personal data goes into the repository: all test data is made up.

## Constraints

- Node 22.18 or later runs `.ts` files with no flag (type stripping). No enums,
  no namespaces with runtime code, no parameter properties; imports need the
  `.ts` extension; `import type` for types; Node ignores `tsconfig.json`
  (https://nodejs.org/api/typescript.html). On an older Node a `.ts` file
  fails before its first line runs, so the script cannot report it.
- Node refuses to strip types under `node_modules`
  (`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`), so the plugin's code cannot
  come in as a dependency.
- The skill folder has no dependencies and no build. A user copies or links
  the folder and it works.
- Claude Code replaces `${CLAUDE_SKILL_DIR}` in the body of `SKILL.md` and in
  `allowed-tools` (https://code.claude.com/docs/en/skills). Codex documents no
  such variable (https://learn.chatgpt.com/docs/build-skills). `SKILL.md`
  must name the script so that both agents find it.
- Claude Code installs a personal skill in `~/.claude/skills/<name>/`, and
  follows a symlink there. Codex reads `~/.agents/skills/<name>/`, and the
  user calls a skill with `$<name>`.
- The sandbox of either agent can block the request for rates. Claude Code
  asks the person before a command connects to an unknown host when its
  sandbox is on (https://code.claude.com/docs/en/sandboxing). Codex has the
  setting `sandbox_workspace_write.network_access`; its default is not stated
  in the docs that were read.
- The parse rules must be the plugin's rules, as they are at version 1.3.0
  (commit e712591) of `kalinichenko88/obsidian-budget-planner-plugin`:
  - the block regex, `src/codeblocks/constants.ts:4`;
  - the parser, `src/codeblocks/BudgetCodeParser.ts`;
  - the row cells, `src/codeblocks/helpers/splitRowCells.ts`;
  - the formatter, `src/codeblocks/BudgetCodeFormatter.ts`;
  - the totals, `src/codeblocks/ui/componets/Table/Footer/Footer.svelte:10`,
    `CategoryFooter/CategoryFooter.svelte:19` and
    `src/codeblocks/ui/helpers/moneyFormatter.ts:1`.
- Two plugin bugs touch these rules: #57 (rows above the first category are
  dropped on the next edit) and #58 (a block with no category line gets a
  `no-category-name:` line).

## Approaches

1. **A skill with one TypeScript script, run by Node, with no dependencies and
   no build.** The script does all the deterministic work; the model runs it,
   shows the result and asks. Picked by the person. The plugin's rules rest on
   JavaScript behaviour (`parseFloat` reads a prefix, padding counts UTF-16
   units, a lookbehind regex), and this keeps it.
2. **The same with a Python 3 script.** Python is on more machines, but the
   plugin's rules then live in two languages, and the JavaScript behaviour
   above must be copied by hand.
3. **A command in the plugin itself, the skill later for advice only.** Works
   with no agent, for all plugin users and on mobile. But the plugin knows
   nothing about monthly notes, the network request needs a disclosure for the
   Obsidian review, and it is not what the person asked for.

An MCP server was dropped: the same logic, a heavier install in both agents,
and the skill is still necessary for the workflow.

## Design

### The repository

```
skills/budget-planner/
  SKILL.md
  package.json            {"type": "module"}, nothing else
  scripts/budget.ts       the command line: plan, write, summary, convert
  scripts/…               the modules that it imports
  settings.example.json
tests/                    *.test.ts and a made-up vault in tests/fixtures/
docs/                     ARCHITECTURE.md, PRODUCT.md, pdr/, adr/, superpowers/
AGENTS.md, CLAUDE.md      instructions for agents; CLAUDE.md links to AGENTS.md
package.json              dev dependencies for the check only
README.md
```

The tests stay out of the skill folder, so a copied skill holds only what
runs. The skill is `skills/budget-planner`. Claude Code calls it
`/budget-planner`, Codex `$budget-planner`. The model can also start it when
the person asks for the budget of a month. This layout is the standard layout
of a Claude Code plugin, so a later catalog install needs only a manifest.

### Settings and state

Both files are in the vault, in the folder `.budget-planner/`. Obsidian does
not show a folder that starts with a dot.

`settings.json`, which the person and the setup step write:

```json
{
  "monthNote": "Journal/Monthly/{YYYY}-{MM}.md",
  "baseCurrency": "GEL",
  "currencies": {
    "USD": ["$", "usd"],
    "EUR": ["€", "eur", "euro"]
  },
  "rates": { "source": "nbg" },
  "income": { "property": "total" },
  "notes": { "goals": [], "debts": [] }
}
```

- `monthNote`: the path of a month note from the vault root, with `{YYYY}` and
  `{MM}`.
- `currencies`: for each currency code, the marks that find it in a comment.
  Marks match with no regard to case.
- `rates.source`: only `nbg` for now, as one function and one comparison, not
  an interface. Another value, or a base currency that the source does not
  cover, stops the script with an error that names the value.
- `income.property`: the property of the month note that holds the income in
  the base currency. The original amount goes into `<property>_<code>` in
  lower case, as `total_eur` (PDR 0005).
- `notes`: the paths of the notes about goals and debts, from the vault root.

The script checks the whole settings file on each run, because the model can
write it: a missing key, a wrong type or a path outside the vault stops the
script with an error that names the key.

`rates.json`, which only the script writes: the last rates that it fetched,
each as base units for one unit of the currency, with their date and source.

The script finds the vault as `--vault <path>`, else the current folder. A
folder with no `.obsidian/` in it is not a vault: the script stops with an
error.

The script reads the version of the plugin in
`.obsidian/plugins/budget-planner/manifest.json`. When it differs from the
version that the copied rules came from, the output has a warning.

### Month notes

- The **target month** is `--month YYYY-MM`, else the calendar month after
  today. A month before the current month stops the script: the skill does not
  change past months.
- The **main block** of a note is its first `budget` block, found with the
  plugin's regex.
- The **target note** comes from the person's template, with an empty main
  block (PDR 0004). When it does not exist, `plan` says so, and the model asks
  the person to create it from the template. When it has no `budget` block,
  `write` stops with an error that says to add an empty one.
- The **source month** is the latest month before the target whose note
  exists and whose main block has at least one row. The script looks back at
  most 24 months. Months with no note are skipped.
- The **earlier months** are the 3 existing month notes before the source
  month, each with a main block that has rows, at most 24 months back from the
  source month.

### Carry-over rules

- The new block has the categories and rows of the source block, in the same
  order, with every tick cleared.
- The key of a row is its name, trimmed, in lower case, with inner whitespace
  collapsed and a trailing `.` or `:` removed. The category is not part of the
  key, because categories get renamed.
- A row is **new** when its key is in the source block and in none of the
  earlier months: maybe a one-off cost.
- A row is **missing** when its key is in at least 2 of the earlier months and
  not in the source block: maybe forgotten. When the person adds it back, it
  takes its amount and comment from the latest earlier month that has it,
  converted again if it has a currency. It goes at the end of the category of
  the same name in the new block, or, when the new block has no such
  category, into a new category with that name at the end of the block.
- An amount cell with a comma or a space between digits gets a **warning**:
  the plugin reads `1 500,50` as `150050`. The parser keeps the raw cell for
  this check.
- A source block that has rows above its first category (#57), or no category
  line (#58), stops `plan` with an error that names the shape and asks the
  person to add a category line to the source note. The plugin itself loses
  or renames such rows on its next edit, so the script does not guess. None of
  the author's 21 main blocks with rows has either shape, so the formatter
  stays an exact port.
- With no earlier month, no row is new: `plan` flags nothing and gives a
  warning that the history is too short. With no source month in 24 months,
  `plan` stops with an error.

The model can point out names that look like the same row with a typo, but it
never changes a key or a flag.

### Currency rules

- A comment that **starts with** an amount and a mark, as `$50`, `50$`,
  `€120`, `120 euro`, is in that currency. The rest of the comment is free text
  and stays. A comment where the amount and the mark come later is not read:
  this keeps a price that the person only mentions from being converted.
- The amount in such a comment is digits with an optional `.` and decimals.
  When a `,` or a space and more digits follow it, as `$1,500`, the script
  does not convert the row and gives a warning.
- The new amount is `round(original × rate)`, a whole number, in the base
  currency. The comment stays as it is.
- The rate is the NBG official rate of the run day, divided by its
  `quantity`, from
  `https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/`, with no
  `currencies` filter: a request with several codes once gave an empty list,
  and a request with no filter answered. At most one request on each run, for
  all the codes; a run on a day that already fetched reuses `rates.json`.
- An error, an empty list, or a list with no entry for a code in the settings
  is a failure. Then `plan` uses `rates.json` and puts a warning with the date
  of those rates into its output. With no `rates.json`, it stops and says that
  the agent must allow the network for `nbg.gov.ge`.

### The script

`node scripts/budget.ts plan [--month YYYY-MM] [--vault <path>]` prints one
JSON object to stdout and changes no file except `rates.json`:

- the paths of the source and the target notes, and whether the target note
  exists and its main block has rows;
- the rows of the new block, each with an id, its category, name, amount and
  comment, and for a converted row its original amount, currency and rate;
- the flags: new rows, missing rows (each with an id, its last category and
  amount), and the warnings;
- the rates, with their date and source;
- the total of each category and the grand total, as the plugin's footer
  counts them and in the plugin's number format;
- the income of the source month: the income property and its
  `<property>_<code>` partner, when the source note has them;
- the paths of the goals and debts notes from the settings, each with whether
  it exists;
- a digest of the source block, the main blocks of the earlier months, the
  target note, the rates and the settings.

`node scripts/budget.ts write --expect <digest> --income <amount> [--income-currency <code>] [--month YYYY-MM] [--vault <path>] [--drop <id>]… [--add <id>]… [--replace]`:

- makes no network request: it reads the rates from `rates.json`;
- builds the same block, drops the rows named in `--drop`, and adds the
  missing rows named in `--add`;
- converts the income into the base currency, rounded to a whole number, and
  writes it into the income property of the target note. For an income in
  another currency, it also writes `<property>_<code>`. It changes a property
  line that exists in the note's front matter, or adds the line at its end, or
  adds a front matter block when the note has none;
- stops when the digest differs from `--expect`: the source, the target or the
  rates changed after the person saw the plan;
- writes the block into the target note, in place of its main block. When the
  main block of the target has rows, it writes only with `--replace`;
- uses the plugin's formatter, so that the block looks as the plugin writes
  it;
- parses the written text again before it saves the file. When the rows,
  the amounts or the totals differ from the plan, it stops and writes nothing;
- then prints the same output as `summary`.

`node scripts/budget.ts summary [--month YYYY-MM] [--vault <path>]` reads the
target note as it is now and changes no file. It prints the total of each
category and the grand total, the income from the income property, what is
left (income minus the grand total), the share of each category in the
income as a whole percent, and the parse warnings.

`node scripts/budget.ts convert <amount> <code> [--vault <path>]` prints the
amount in the base currency, rounded to a whole number, at the rate of the
run day, with the rate and its date. It fetches the rates as `plan` does.

On an error, the script prints one line to stderr and exits with a non-zero
code.

### The flow in `SKILL.md`

1. **Node.** The model runs `node --version` first. Below 22.18 it stops and
   says which version is needed.
2. **Setup**, when `.budget-planner/settings.json` is missing. The model finds
   the notes with `budget` blocks, proposes the `monthNote` pattern, asks for
   the base currency and the marks, finds candidate notes about goals and
   debts by name and tag, and asks the person to confirm each path. Then it
   writes the settings file.
3. **Plan.** The model runs `plan` and shows the result short: the rows that
   changed amount, the flags, the warnings, the rate date, the totals.
4. **Questions**, in one message: the income of the month, with the income of
   the source month as the default; each new row (keep or drop); each missing
   row (add or skip). If the target block has rows, the model shows how they
   differ from the new block and asks before `--replace`.
5. **Write.** The model runs `write` with the digest and the answers.
6. **Summary and advice** (PDR 0006). The model shows the numbers that the
   script printed. It reads the goals and debts notes from the settings and
   relates them to the rows in words, with no number of its own. It says that
   an AI wrote this, and that it is no professional advice. No advice on
   investment products or taxes.
7. **Discussion.** The person and the model discuss the costs. The model
   changes rows of the target block with its edit tool, only as the person
   says. An amount that the person gives in another currency goes through
   `convert`, and the comment keeps the original amount. After each change
   the model runs `summary` and shows its numbers.

The model does no arithmetic: every number that it shows or writes comes from
the person or from the script's output. Outside the discussion, it writes no
file other than the settings file.

### Tests and the check

- `node --test` over `tests/**/*.test.ts`. The tests use the made-up vault in
  `tests/fixtures/` and never call the network: the rate fetch takes a
  replaceable function, or the tests give the rates.
- The parse and format tests take the cases of the plugin's own tests for the
  copied rules, except the hollow and redundant cases that plugin issue #53
  names, and add the cases of #57 and #58.
- The repository's check is the tests and `tsc --noEmit`, with `typescript`
  and `@types/node` as dev dependencies at the repository root. The tsconfig
  turns the Node limits into errors (`erasableSyntaxOnly`,
  `verbatimModuleSyntax`, `allowImportingTsExtensions`). CI runs the same
  check, on the Node major of the author's machine (24): CI never runs below
  it.
- A scheduled CI job compares the blob SHAs of the copied plugin files with
  the plugin's default branch, and fails when one changed. The copy records
  the plugin commit and the SHAs that it came from.

### Install

The README says how to link or copy `skills/budget-planner` into
`~/.claude/skills/` and `~/.agents/skills/`, and that the skill needs Node
22.18 or later. A catalog install comes later (PDR 0002).

## Decided by the person after the builder check

- The month note: PDR 0004. The author's template now holds an empty block.
- The income: PDR 0005.
- The advice and the discussion: PDR 0006.
- The rate source stays NBG direct (PDR 0003). Frankfurter v2 is the first
  candidate for another base currency.

## Left to the builder

- The modules inside `scripts/`, the shape of the JSON output within the
  fields named above, and the digest's method.
- How the tests replace the rate fetch.
- The exact `SKILL.md` text, its `description`, and its `allowed-tools` for
  Claude Code.

## ADRs that the work adds

- 0001 Script runtime: TypeScript run by Node with no build step
- 0002 Parse rules: a port of the plugin's rules, not a dependency. It lists
  the edits that a port needs, so that the next port repeats them: `.ts`
  extensions on imports, ids with no `nanoid`, types with no `svelte/store`,
  only line 4 of `constants.ts`, and a new regex for each scan, because the
  regex has the `g` flag.
