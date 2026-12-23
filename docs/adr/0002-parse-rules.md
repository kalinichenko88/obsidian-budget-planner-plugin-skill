# 0002 Parse rules: a port of the plugin's rules, not a dependency

- Status: accepted
- Date: 2026-12-23

## Context

The script must read and write `budget` blocks exactly as the Budget Planner
plugin does. The plugin is not a library. Its rules sit in a few files of its
source, version 1.3.0, commit `e7125917ecbcd8f232c47bc99684e5e3c19e660b`.

## Options considered

- A dependency on the plugin: Node refuses to strip types of files under
  `node_modules`, and the skill must have no dependency.
- A git submodule: the install by copy does not bring it, and the files
  import Svelte stores and `nanoid`.
- A vendoring script that copies the files at build time: needs a build step,
  against ADR 0001.
- New rules written from the format: the two sets of rules can drift apart.
- A port of the rules, with a record of their source: a small, reviewed copy.

## Decision

We will port the plugin's rules by hand and change only these points:

- imports carry the `.ts` extension;
- ids come from a counter local to each `parseBudget` call (`c1`, `r1`), not
  from `nanoid`;
- the parser class becomes the function `parseBudget`;
- a row also keeps `rawAmount`, the trimmed amount cell;
- the types come from `models/parsed-budget.ts`, not from `svelte/store`;
- the block regex is wrapped in `budgetBlockRegex()`, so each call returns a
  new regex with `lastIndex` 0;
- the `moneyFormatter` const is wrapped in the function `formatMoney()`;
- `split-row-cells.ts` moves its constants, and `format-budget.ts` its type
  `Line`, below the export;
- `parse-budget.ts` and `format-budget.ts` put the body of each one-line `if`
  of the plugin in braces, on its own line.

Every other rule stays as it is, also the behaviour of plugin issues #57 and
#58. `scripts/plugin/source.json` records the repository, the version, the
commit, and the blob SHA of the seven source files.

## Consequences

Good: the script and the plugin read and write the same text; the port runs
under Node with no dependency.
Bad: a change in the plugin must be ported by hand.

## Invariants

I-1 holds this decision.

## Confirmation

The tests in `tests/plugin-port.test.ts`, and a scheduled CI watch that
compares the blob SHAs of `source.json` with the plugin's default branch.
