---
name: budget-planner
description: Builds or updates the monthly budget of the Obsidian plugin Budget Planner in a vault. It carries the budget block of the previous month into the note of a new month, converts the amounts in other currencies at the rate of the day, writes the income of the month, and then discusses the costs with the person. Use when the person asks for the budget of a month, wants to start the budget of a new month, or wants to change or discuss the budget of the current or a later month.
allowed-tools: Bash(node --version) Bash(node "${CLAUDE_SKILL_DIR}/scripts/budget.ts" *)
---

# Budget Planner

The person keeps one note for each month in an Obsidian vault. The first
`budget` code block of a note is its main block: the costs and savings of
the month. You build the main block of a new month from the previous month.
A script does each step that needs a number. You run it, show its result,
and ask the person.

## Rules

- Talk with the person in the person's language.
- Do no arithmetic. Each number that you show or write comes from the person
  or from the output of the script. When you need a number that the script
  did not print, run the script.
- Never change the key of a row on your own, or which rows the script gives as new or
  missing. You can point out two names that look like the same row with a
  typo, as a new row `Grocries` and a missing row `Groceries`. The person
  decides. When the person asks for a rename, do it.
- Write no file other than `.budget-planner/settings.json`, except in the
  discussion (step 7). The script writes the month note.
- Never change the note of a past month, and never tick a row as paid.
- When the main block of the target note has rows, pass `--replace` only
  after the person agrees.
- Read only the notes that a step names, not the whole vault.

## The script

`${CLAUDE_SKILL_DIR}` is the folder of this file. Claude Code puts its path
in place of `${CLAUDE_SKILL_DIR}`. In Codex, put the absolute path of the
folder of this `SKILL.md` in its place yourself.

The script takes the vault from the working folder. A vault is a folder that
holds `.obsidian/`. When the working folder is not the vault, add
`--vault "<absolute path of the vault>"` to the command. The path must be
absolute, with no `~`: in quotes, `~` stays as it is, and the script stops
with `not a vault`. Run each command as it is written here, with no `cd`
before it and no pipe after it.

```sh
node "${CLAUDE_SKILL_DIR}/scripts/budget.ts" plan [--month YYYY-MM]
node "${CLAUDE_SKILL_DIR}/scripts/budget.ts" write --expect <digest> --income <amount> [--income-currency <code>] [--month YYYY-MM] [--drop <id>]... [--add <id>]... [--replace]
node "${CLAUDE_SKILL_DIR}/scripts/budget.ts" summary [--month YYYY-MM]
node "${CLAUDE_SKILL_DIR}/scripts/budget.ts" convert <amount> <code>
```

- With no `--month`, the month is the calendar month after today.
- `plan` and `write` refuse a past month. `summary` reads any month.
- Each command prints one JSON object. On an error, it prints one line
  `error: <message>` and exits with code 1. See *Errors*.

## The flow

Steps 1 to 7 build the budget of a month. A month can already have its
budget, and the person can want only to look at it or discuss it, also later
in the month. Then do steps 1 and 2, run
`node "${CLAUDE_SKILL_DIR}/scripts/budget.ts" summary --month <month>`, and
go on with steps 6 and 7. Do the same when the person does not agree to
`--replace` in step 4. `summary` also reads a past month, but in step 7 you
change no row of a past month.

### 1. Node

Run `node --version`. When it is below `v22.18.0`, stop, and tell the person
that the skill needs Node 22.18 or later.

### 2. Setup

Do this step when the vault has no `.budget-planner/settings.json`. Each
command then fails with `error: no settings: <path>`.

1. Find the notes that hold a `budget` code block. From their paths, propose
   the `monthNote` pattern, as `Journal/Monthly/{YYYY}-{MM}.md`. It is the
   path from the vault root, with `{YYYY}` and `{MM}`.
2. Ask for the base currency of the budget. The only rate source now is
   `nbg`, the National Bank of Georgia, and it needs the base currency
   `GEL`. For another base currency, tell the person that the skill does not
   support it yet, and stop.
3. Ask for each other currency that the comments of the rows use, and the
   marks that find it in a comment, as `$` and `usd` for `USD`. The case of a
   mark does not matter.
4. Ask for the income property of the month note: the front matter property
   that holds the income of the month in the base currency. The default is
   `total`.
5. Find candidate notes about goals and debts by their names and tags. Their
   paths are from the vault root.
6. Show each path and each value, and ask the person to confirm each one.
   Then write the file in this shape:

```json
{
  "monthNote": "Journal/Monthly/{YYYY}-{MM}.md",
  "baseCurrency": "GEL",
  "currencies": { "USD": ["$", "usd"], "EUR": ["€", "eur", "euro"] },
  "rates": { "source": "nbg" },
  "income": { "property": "total" },
  "notes": { "goals": [], "debts": [] }
}
```

The script checks the settings on each run. A missing key, a wrong type or
value, or a path outside the vault stops it with an error that names the key:
correct it with the person. A JSON syntax error comes as the message of the JSON
parser, not as `<key>: …`.

### 3. Plan

Run `plan`. Its output:

| Field | Meaning |
| --- | --- |
| `target` | The month to build: `month`, the note's `path`, `exists` (the note is there), `hasRows` (its main block has rows). |
| `source` | The month that the rows come from: `month`, `path`, `income` (the income property, in the base currency, or `null`), `incomeOriginal` (`amount` and `code` of the income in another currency, or `null`). |
| `earlierMonths` | The months before the source that the flags compare with. |
| `rows` | The rows of the new block, in order. Each has `id`, `category`, `name`, `amount`, `comment`, and `converted`: `null`, or for a row in another currency `from` (the original amount), `code` and `rate`. |
| `newRowIds` | The ids of the new rows: rows that no earlier month has. Maybe a one-off cost. |
| `missingRows` | Rows that at least 2 earlier months have and the source does not. Maybe forgotten. Each has the fields of a row, with the `category` of `lastMonth`, the latest month that has it. When its comment starts with an amount and a mark, as `$50` or `120 euro`, its `amount` is converted again at the rates the plan uses (the warnings of the plan say when those are of an earlier day). Every other missing row keeps its amount. An added row goes to the end of the category of that name, or into a new category with that name at the end of the block. |
| `warnings` | The warnings, each as a sentence. |
| `rates` | The rates: `date`, `source`, `base`, and `perUnit` (the base units for one unit of each currency). |
| `totals` | The total of each category (`categories`, each with `name`, `total` and `display`), and the grand total (`total`, `display`). They cover `rows` only, before a drop or an add. |
| `notes` | The notes about `goals` and `debts`, each with its `path` and `exists`. |
| `digest` | The value for `--expect` of `write`. |

When `target.exists` is `false`, ask the person to create the note at
`target.path` from their note template. Then run `plan` again.

Show the plan short:

- the rows that the script converted, which can change amount: each row with
  `converted`, with its name, the original amount and currency, the rate,
  and the new `amount`;
- the new rows and the missing rows;
- each warning;
- the date of the rates, `rates.date`;
- the totals, as their `display` values.

### 4. Questions

Ask in one message:

- the income of the month, as an amount and a currency. Give the income of the
  source month as the default: `source.incomeOriginal` when it is not `null`,
  else `source.income` in the base currency;
- for each new row: keep it or drop it;
- for each missing row: add it or skip it.

When `target.hasRows` is `true`, the target block already has rows. In the
same message, show how its rows in the note at `target.path` differ from
`rows`, and ask whether to replace them.

### 5. Write

Run `write` with the answers:

```sh
node "${CLAUDE_SKILL_DIR}/scripts/budget.ts" write --month <target.month> --expect <digest> --income <amount> --income-currency <code> --drop <id> --add <id>
```

- `--income`: the amount as digits, with an optional `.` and decimals, as
  `1500` or `1500.50`. No group separator: when the form of the amount is not
  clear, ask the person. The income in the base currency is rounded to a
  whole number: `--income 1500.50` in the base currency writes `1501`.
- `--income-currency`: only for an income that is not in the base currency.
- `--drop`: the id of each row of `rows` that the person drops, as a new
  row. `--add`: the id of each missing row that the person adds. Give the
  option once for each id, and leave it out when there is no id.
- `--replace`: only when `target.hasRows` is `true` and the person agreed.
  When the person does not agree, do not run `write`: run `summary` and go on
  with steps 6 and 7, as the start of *The flow* says.

`write` makes no network request: it uses the rates that `plan` saved. It
writes the block into the target note and the income into the income
property, in the base currency and rounded to a whole number. For an income
in another currency, it also writes the original amount, not rounded, into
`<property>_<code>`, as `total_eur`. It prints the same output as
`summary`, so do not run `summary` after it.

### 6. Summary and advice

The output of `summary` and `write`:

| Field | Meaning |
| --- | --- |
| `month`, `path` | The month and its note. |
| `totals` | The total of each category and the grand total, as in `plan`. |
| `income` | The income property of the note, or `null`. |
| `left` | The income minus the grand total, or `null` with no income or an income of 0. |
| `shares` | The share of each category in the income, each as `name` and `percent` (a whole number), or `null` with no income or an income of 0. |
| `warnings` | The warnings, each as a sentence. |

Show the totals, the income, `left` and the shares. Show each warning too:
a warning can say that the income property is not a number, or that the
plugin misreads an amount.

Then read each note that `notes.goals` and `notes.debts` of the settings
file name, and name each one that does not exist. Relate the goals and debts
to the rows in words, with no number of your own. Say that an AI wrote this
advice, and that it is no professional advice. Give no advice on investment
products or taxes.

### 7. Discussion

The person and you discuss the costs. Change rows of the main block of the
month with your edit tool, only as the person says. Change no row of a past
month.

- A category line has no indent and ends with `:`. A row is
  `<tab>[ ] | <name> | <amount> | <comment>` under its category. The padding
  of the cells does not matter.
- For an amount that the person gives in another currency, run
  `node "${CLAUDE_SKILL_DIR}/scripts/budget.ts" convert <amount> <code>`.
  Show each of its `warnings` to the person before you use the result: as
  `NBG did not answer: …`, a warning can say that the rates are older saved
  rates. Write its `result` as the amount. Start the comment with the
  original amount and its mark, as `$50`, so that the next month converts it
  again. Write the original amount as digits with no group separator, the
  same form as `--income`: `$1500`, not `$1,500`. The output of `convert` has
  `amount`, `code`, `base`, `result`, `rate`, `date` and `warnings`.
- After each change, run
  `node "${CLAUDE_SKILL_DIR}/scripts/budget.ts" summary --month <month>`,
  and show its numbers and each of its warnings. `<month>` is the month of
  the discussion: `target.month` after a write.

## Errors

| The error says | Do |
| --- | --- |
| `no settings: <path>` | Do the setup (step 2). |
| A key of the settings, as `monthNote: …` | Correct the settings with the person. |
| A JSON syntax error in `settings.json` (the parser's message). You may have written that file in setup. | Show the message to the person. Fix the file with the person, as for a key error. |
| `no rates: allow the network for nbg.gov.ge, then run again` | Ask the person to allow the network for `nbg.gov.ge` in the agent's sandbox. Then run the same command again. When the network is already allowed, the bank may not answer: ask the person to try again later. |
| `the notes or the rates changed after the plan: run plan again`, or `no saved rates` from `write` (the rates file is gone since the plan) | Run `plan` again, show what changed, and ask again. |
| `create the note of <month> from your template first` | Ask the person to create the note from their template. Then run `plan` again. |
| `<path>: each line of the budget block must be a row (…) or a category (…), and each fence a line of its own, …`, which can end with `The first other line is "<line>"` | Show it to the person. Ask the person to correct the first `budget` block of the note. The opening ```` ```budget ```` and the closing ```` ``` ```` are each a line of their own, with nothing before the opening backticks (no space, tab, `>`, text or a fourth backtick) and nothing but spaces, tabs or more backticks after the closing ones: the block is not in a list item or a callout, and its closing fence is not indented and not missing. Each line between them is a row (a tab, then cells split by the pipe character), a category (a line with no indent that ends with `:`), or blank. The error shows the named line trimmed and cut to about 40 characters, with `…`. For an indented closing fence, the named line is the fence itself. Only a missing closing fence names the text after it. A row indented with spaces shows trimmed, as `[ ] | Rent | 100`: a row must start with a tab. Then run `plan` again, or `summary` when the error came from `summary`: the note changed, so the same `write` stops on the digest. |
| `add an empty budget block to <path>` | Ask the person to add an empty `budget` block to the note, and to their note template. Then run `plan` again. |
| `the budget of <month> has rows: ask the person, then pass --replace` | Show how the rows differ and ask, as in step 4. |
| `… (plugin issue #57) …` or `… (plugin issue #58) …` | Show the error. Ask the person to add a category line in the source note. Then run `plan` again. |
| `no month with a budget in the 24 months before <month>` | Tell the person that the skill needs a month note with rows in its first `budget` block. |
| `<path>: the note has no budget block` (from `summary`) | Tell the person that the month has no budget yet. For a month that is not past, build it with steps 3 to 5. |
| `self-check failed: nothing written` | Tell the person that the script wrote nothing. Do not edit the note yourself. |
| `… the restore failed too: … its text before the write is in <backup>`, or `<backup> holds the text of a note before a failed write: …`. `<backup>` is `<vault>/.budget-planner/backup/<month>.md`. An error with `the restore failed too` starts with a system message, as `EACCES: … '<note>'`: it goes by this row, not by the `EPERM` or `EACCES` row below. | Show it to the person as it is: the month note can have lost text, and `<backup>` holds its text before the write. Do not edit the note or the backup yourself, and do not run `write` again until the person has restored the note when needed and deleted the backup. Then run `plan` again. |
| A failed save of a file in the vault stops the command with the message of the system, as `EPERM` or `EACCES` and the path of the file: `<vault>/.budget-planner/rates.json` for `plan` and `convert`; the month note or `<vault>/.budget-planner/backup/` for `write`, which writes both. A sandbox can cause it: it lets the agent write only in the folder where it started, and `--vault` names another folder. | Ask the person to allow writes to the folder of the vault, or to start the agent in the vault. Then run the same command again. |
| Any other error, as `not a vault: …` | Show it to the person as it is, and change no file. You may give a corrected command, with an absolute `--vault`, and run it again. |
