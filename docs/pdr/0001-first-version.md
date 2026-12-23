# 0001 First version: carry the previous month forward

- Status: accepted
- Level: project
- Date: 2026-12-23

## Updates

- 2026-12-23 the author's request to install the skill as craft installs: Decision. Was: "Wider advice, installs through a catalog, and changes to the plugin's format come after the first version is in use."

## Decision

We will make the first version for one workflow: build the budget of a new
month from the budget of the previous month.

- The skill takes the whole main `budget` block of the previous month, clears
  every tick, and recalculates the amounts in other currencies (PDR 0003).
- A script marks two kinds of rows for the person: rows that no earlier month
  has (one-off costs), and rows that earlier months have but the previous month
  does not (maybe forgotten). The person decides on each one.
- A script computes every amount and every total, with the parse rules of the
  plugin. The model reads, explains and asks.
- The skill writes only into the note of the new month.

Advice in the first version uses only numbers that a script computes
(PDR 0006). Wider advice and changes to the plugin's format come after the
first version is in use. The install is in PDR 0002.

## Rests on

- The author stopped keeping monthly budgets because carrying the rows over by
  hand got too hard (the author, 2026-12-23).
- The block format has no month, no "mandatory" mark and no row id
  (`src/codeblocks/BudgetCodeParser.ts` in the plugin). A row that repeats
  across months is a candidate, not a fact (both product readers, 2026-12-23).
- Other tools do the same with rules that a person confirms: YNAB Auto-Assign
  (https://support.ynab.com/en_us/auto-assign-a-guide-r1gBNbBJo) and the goal
  templates of Actual Budget
  (https://actualbudget.org/docs/experimental/goal-templates).

## Revisit when

The author has no budget note for a month in 2027, or reports that the
carry-over still needs manual work.

## Options considered

- Mandatory rows from repeats in N of the last M months (the first idea of the
  product readers): the author's recent months were copies of one template, so
  this returns the template and loses the one-off rows of the previous month.
- Only the categories that the settings name: the other categories must be
  typed again, and a renamed category breaks the carry-over.
- Instructions only, with the model reading and writing the blocks: model
  arithmetic is not reliable
  (https://giesbusiness.illinois.edu/news/2026/01/19/from-chatgpt-3.5-to-4.0--follow-up-study-finds-better-math--same-financial-risks).
- Do nothing and keep the note template: the template does not update the
  amounts, and the author stopped budgeting with it.

## Links

PDR 0003, PDR 0004, PDR 0005, PDR 0006
