# Product

## What it is, and for whom

An agent skill for Claude Code and Codex. It builds the monthly budgets of the
Obsidian plugin [Budget Planner](https://github.com/kalinichenko88/obsidian-budget-planner-plugin):
`budget` code blocks in monthly notes. It is for a person who keeps one budget
note for each month and spends in more than one currency.

## Direction

The first user is the author. The author stopped keeping monthly budgets
because carrying the rows from one month to the next by hand got too hard.

The current goal: the budget of a new month in a few minutes, with no manual
carry-over and no manual currency conversion.

Success: the author has a budget note for each month from January to March
2027, and no amount in them differs from what the plugin reads.

## What it will not do

- Change the format of the `budget` block. The block stays valid for the plugin
  as it is.
- Edit or delete the notes of past months, or tick a row as paid. A tick is a
  fact that only the person knows.
- Do arithmetic in the model. A script computes each amount and each total.
- Advise on investment products or taxes.
- Connect to a bank or make payments.

## Constraints

- **Data.** On each run, the notes that the skill reads go to the model
  provider of the agent. The skill reads only the notes that it needs, not the
  whole vault. The repository holds no personal data: all test data is made up.
- **Law.** The Anthropic Usage Policy lists personalized advice on investment
  products and on taxes as high-risk use
  (https://www.anthropic.com/legal/aup). The OpenAI Usage Policies restrict
  tools that give other people tailored advice that requires a license
  (https://openai.com/policies/usage-policies/). This is no legal opinion: see
  Q-2.
- **Money.** No paid service. One free request for exchange rates on each run.

## Open questions

### Q-2 Does advice on savings and debts fall under the rules for financial advice?

- Answers: lawyer
- Blocks: advice beyond arithmetic; any promotion of the skill
- Since: 2026-12-23

The product readers named Article 6.1 of Russian Federal Law 39-FZ and the
OpenAI rule on "tailored advice that requires a license".

## Decisions

- [0001 First version: carry the previous month forward](pdr/0001-first-version.md) — accepted; revisit when: the author has no budget note for a month in 2027, or reports that the carry-over still needs manual work
- [0002 Distribution: a public repository that is its own plugin marketplace](pdr/0002-distribution.md) — accepted; revisit when: a person other than the author installs the skill, opens an issue or asks for it in a catalog
- [0003 Currencies: one base currency, rates of the run day](pdr/0003-currencies.md) — accepted; revisit when: a user needs a base currency other than GEL, or the rate source changes or stops
- [0004 The month note: the template gives an empty block, the skill fills it](pdr/0004-month-note.md) — accepted; revisit when: a user asks the skill to create the month note itself
- [0005 Income: the skill asks for it on each run and keeps both amounts](pdr/0005-income.md) — accepted; revisit when: a user has more than one income in a month that must stay apart
- [0006 Advice: numbers from the script, words from the model](pdr/0006-advice.md) — accepted; revisit when: the author wants advice that needs a number that the script does not compute, or Q-2 gets its answer
