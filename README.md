# Budget Planner skill

An agent skill for Claude Code and Codex that builds the monthly budgets of
the Obsidian plugin
[Budget Planner](https://github.com/kalinichenko88/obsidian-budget-planner-plugin):
`budget` code blocks in monthly notes. It is for a person who keeps one
budget note for each month and spends in more than one currency.

Carrying the rows from one month to the next by hand, and converting the
amounts from other currencies, is hard work. The skill makes the budget of a
new month in a few minutes:

- It carries the first `budget` block of the latest month that has rows (up to
  24 months back) into the note of the new month, with every tick cleared.
- It converts each row whose comment starts with an amount in another
  currency, as `$500` or `120 euro`, at the official rate of the National
  Bank of Georgia of the day, rounded to a whole number. The comment stays.
- It flags new rows (none of the 3 earlier months with a budget has them,
  maybe a one-off cost) and missing rows (at least 2 of those months have
  them, the source month does not), and asks you about each one.
- It asks for the income of the month and writes it into a property of the
  note, in the base currency and in its own currency.
- It writes the block only after you agree. Then it shows the totals, what is
  left of the income, and the share of each category.
- Then you discuss the costs with it. An AI writes this advice, and it is no
  professional advice. It gives no advice on investment products or taxes.

A script computes each amount and each total, with the parse rules of
Budget Planner 1.3.0. The model does no arithmetic.

## Requirements

- Node 22.18 or later. It runs the TypeScript script with no build.
- Claude Code or Codex.
- An Obsidian vault with one note for each month.
- The base currency GEL: the only rate source now is the National Bank of
  Georgia.

## Install

The repository is its own plugin marketplace for Claude Code and Codex.

Claude Code:

```sh
claude plugin marketplace add kalinichenko88/obsidian-budget-planner-plugin-skill
claude plugin install budget-planner@budget-planner
```

Codex:

```sh
codex plugin marketplace add kalinichenko88/obsidian-budget-planner-plugin-skill
codex plugin add budget-planner@budget-planner
```

## Update

An installed plugin updates at a release, when the plugin's `version`
changes, not at each push to `main`. The releases and their changes are in
[CHANGELOG.md](CHANGELOG.md).

Claude Code: background auto-update is off for third-party marketplaces; turn
it on under `/plugin` → Marketplaces → `budget-planner`, or update by hand:

```sh
claude plugin marketplace update budget-planner
claude plugin update budget-planner@budget-planner
```

Codex:

```sh
codex plugin marketplace upgrade budget-planner
codex plugin add budget-planner@budget-planner
```

## The month note

Your note template holds an empty `budget` block:

````markdown
```budget
```
````

The skill fills the first `budget` block of the month note. When that block
already has rows, the skill shows how they differ from the new block and asks
before it replaces them. When the note of the month does not exist, the skill
asks you to create it from your template.

The block's fences must each be a line of their own, and each line between
them a row or a category, as the plugin writes them; the skill refuses any
other block, so that a write never replaces text of yours. It writes the note
in place, and keeps a copy of the note's text in `.budget-planner/backup/`
until the write is done.

## Use

Start the agent in the vault folder, then call the skill:

- Claude Code: `/budget-planner:budget-planner`, or `/budget-planner` when
  no other command has that name
- Codex: `$budget-planner:budget-planner`

The agent can also start it when you ask for the budget of a month. With no
month named, the skill builds the month after the current one.

## Settings

The skill keeps its settings in `.budget-planner/settings.json` in the vault.
Obsidian does not show a folder whose name starts with a dot. On the first
run, the skill proposes each setting, and writes the file after you confirm
each one. The shape is in
[settings.example.json](skills/budget-planner/settings.example.json).

| Key | Meaning |
| --- | --- |
| `monthNote` | The path of a month note from the vault root, with `{YYYY}` and `{MM}`. |
| `baseCurrency` | The currency of the budget: `GEL`. |
| `currencies` | For each currency code, the marks that find it in a comment, as `["$", "usd"]`. The case of a mark does not matter. |
| `rates.source` | `nbg`, the National Bank of Georgia. |
| `income.property` | The property of the month note that holds the income in the base currency. An income in another currency also goes into `<property>_<code>`, as `total_eur`. |
| `notes.goals`, `notes.debts` | The paths of your notes about goals and debts, from the vault root. The skill reads them for its advice. |

## Rates

The script asks the National Bank of Georgia for the rates at most once on
each run (`nbg.gov.ge`), and keeps the last rates in
`.budget-planner/rates.json`. A second run on the same day uses the saved
rates. When the bank does not answer, the script uses the saved rates and
shows their date. The sandbox of your agent can block the request: then allow
the network for `nbg.gov.ge`.

## Your data

On each run, the notes that the skill reads go to the model provider of your
agent. The skill reads only the notes that it needs, not the whole vault.

## Development

```sh
npm install
npm run check
```

`npm run check` runs the type check and the tests. The tests use a made-up
vault in `tests/fixtures/` and make no network request. The structure is in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and the product decisions in
[docs/PRODUCT.md](docs/PRODUCT.md).

To try your edits in the agent at once, link the skill folder of the clone
into the skills folder of your agent in place of the plugin. Uninstall the
plugin first, so that the agent does not have the skill twice. Run the lines
from the root of the clone.

```sh
mkdir -p ~/.claude/skills ~/.agents/skills
ln -sfn "$PWD/skills/budget-planner" ~/.claude/skills/budget-planner
ln -sfn "$PWD/skills/budget-planner" ~/.agents/skills/budget-planner
```

A release is `/release` in Claude Code, started in the clone. It moves the
`version` in `skills/.claude-plugin/plugin.json`, writes the section of
[CHANGELOG.md](CHANGELOG.md), tags `vX.Y.Z` and publishes a GitHub release.

## License

[MIT](LICENSE)
