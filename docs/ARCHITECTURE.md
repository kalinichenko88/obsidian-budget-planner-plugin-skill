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

The codemap of `scripts/` comes with its first code.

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

## Limits of decomposition

None yet: they come from the project's own sizes, after the first code.

## ADRs

- [0001 Script runtime: TypeScript run by Node with no build step](adr/0001-script-runtime.md)
- [0002 Parse rules: a port of the plugin's rules, not a dependency](adr/0002-parse-rules.md)
