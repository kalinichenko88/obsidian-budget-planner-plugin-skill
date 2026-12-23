# 0003 Settings and state: in each vault, in `.budget-planner/`

- Status: accepted
- Date: 2026-12-23

## Context

The script reads two files on each run. The settings hold the month note
pattern, the currencies and their marks, the income property and the notes
about goals and debts; the person and the setup step write them. The rates
cache holds the last rates from the National Bank of Georgia; only the script
writes it, and `write` reads it in place of the network. One install of the
skill can serve several vaults, and each vault has its own notes and
currencies. The source of this decision is the section *Settings and state*
of `docs/superpowers/specs/2026-12-23-first-version-design.md`.

## Options considered

- The skill folder: a reinstall or an update of the skill loses the files,
  and one install serves several vaults with one set of settings.
- The plugin's own `data.json` in `.obsidian/plugins/budget-planner/`: the
  skill would write into the data of another program, and the plugin owns its
  schema.
- A dot folder in the vault, `.budget-planner/`: the files travel with the
  vault, each vault has its own settings, and Obsidian does not show a folder
  that starts with a dot.

## Decision

We will keep the settings in `<vault>/.budget-planner/settings.json` and the
rates cache in `<vault>/.budget-planner/rates.json`.

## Consequences

Good: a copy or a sync of the vault brings its settings and rates with it;
each vault has its own settings; the data of the plugin stays the plugin's.
Bad: the change is costly to undo: a move of the files to another place needs
a migration of each vault.

## Invariants

None.

## Confirmation

The tests: `tests/settings.test.ts` reads the settings of the fixture vault
from `.budget-planner/settings.json`, and `tests/rates.test.ts` reads and
saves `.budget-planner/rates.json`.
