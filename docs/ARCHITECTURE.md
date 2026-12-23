# Architecture

## Bird's-eye view

An agent skill for Claude Code and Codex. The model talks to the person and
runs one script; the script does every deterministic step: it reads the month
notes of an Obsidian vault with the parse rules of the Budget Planner plugin,
carries the budget forward, converts currencies at the rate of the day, and
writes the new block. The product decisions are in [PRODUCT.md](PRODUCT.md);
the design of the first version is in
`superpowers/specs/2026-12-23-first-version-design.md`.

## Codemap

- `skills/budget-planner/`: the skill as a user installs it. `SKILL.md` holds
  the flow for the model; `scripts/` holds the script and its modules. No
  tests, no dependencies, no build.
- `tests/`: the tests of the script, and a made-up vault in `tests/fixtures/`.
- `docs/`: this file, the product decisions (`PRODUCT.md`, `pdr/`), the ADRs
  (`adr/`), and the specs and plans (`superpowers/`).

In `skills/budget-planner/scripts/`:

- `budget.ts`: the command line. It reads the arguments, runs one command,
  and prints its JSON, or one line `error: <message>`.
- `commands/`: one file for each command (`plan`, `write`, `summary`,
  `convert`), the digest that `write` compares with the plan, and the read of
  a number property of a note.
- `plugin/`: the port of the plugin's parse rules, one file for each file of
  the plugin. `source.json` records the plugin's version, commit and the blob
  SHA of each copied file.
- `models/`: the types that two files or more use, one type for each file.
- The rule modules, one folder for each area:
  - `vault/`: open a vault, read and check the settings, compare the
    plugin's version;
  - `months/`: the month argument, the path of a month note, the main block,
    and the source and earlier months;
  - `carry-over/`: the key of a row, the new and missing rows, the warnings,
    and the new block;
  - `currency/`: the rates from the National Bank of Georgia and
    `rates.json`, an amount in a comment, and the conversion;
  - `totals/`: the totals as the plugin's footer counts them, and the share
    of each category in the income;
  - `front-matter/`: read and set a property of a note.

## Modules

One module: the skill. Its public interface is the command line of
`scripts/budget.ts` (`plan`, `write`, `summary`, `convert`), which `SKILL.md`
calls.

## Layers

- The edge: `SKILL.md` (the model's flow) and the command line of
  `scripts/budget.ts`. The command line reads the arguments and prints JSON;
  it holds no rule of the product.
- The logic: the carry-over and currency rules.
- The data: the vault files (the month notes, `.budget-planner/settings.json`,
  `.budget-planner/rates.json`) and the request for rates.

## Cross-cutting concerns

- **The plugin's parse rules.** The script holds a port of the plugin's rules,
  not a dependency. A scheduled CI job compares the copied files with the
  plugin's default branch.
- **Personal data.** Nothing from a person's vault goes into the repository.
  All test data is made up.
- **Money arithmetic.** Only the script computes amounts and totals. The model
  shows the numbers that the script printed.

## Invariants

- **I-1.** The skill folder imports no package: each import is a relative
  path or a `node:` module.
  Check: grep `from ['"]([^.n]|n[^o]|no[^d]|nod[^e]|node[^:])` in `skills/`.
- **I-2.** The skill folder holds no test.
  Check: grep `node:test` in `skills/`.
- **I-3.** The repository holds no personal data: test data and examples are
  made up.
- **I-4.** No code file in `skills/` or `tests/` has more than 150 lines.
  Check: lines 150 in `skills/` `tests/`.
- **I-5.** No folder in `skills/` or `tests/` holds more than 12 code files
  of its own.
  Check: files 12 in `skills/` `tests/`.

## Limits of decomposition

I-4 and I-5 are the limits, from the project's own sizes on 2026-12-23: 90%
of the 61 code files had at most 132 lines, and 11 of the 12 folders held at
most 11 code files of their own. Each limit is a signal, not a gate: a file
or a folder past it gets its jobs counted. `models/` is past I-5 by its rule
of one type for each file.

## ADRs

- [0001 Script runtime: TypeScript run by Node with no build step](adr/0001-script-runtime.md)
- [0002 Parse rules: a port of the plugin's rules, not a dependency](adr/0002-parse-rules.md)
