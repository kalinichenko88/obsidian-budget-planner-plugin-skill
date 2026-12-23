# 0006 Advice: numbers from the script, words from the model

- Status: accepted
- Level: feature
- Date: 2026-12-23

## Decision

- After the block is written, a script prints the total of each category, the
  grand total, what is left of the income, and the share of each category in
  the income.
- The model reads the notes about goals and debts that the settings name, and
  relates them to the rows in words. It shows no number that the script did
  not print.
- Then the person and the model discuss the costs. The model changes rows only
  as the person says. An amount in another currency goes through the script,
  and after each change the script prints the totals again.
- The advice says that an AI wrote it, and that it is no professional advice.
  No advice on investment products or taxes (`PRODUCT.md`).

## Rests on

- The author's flow: give the income, get the note, then discuss the costs
  with the agent (the author, 2026-12-23).
- Model arithmetic is not reliable
  (https://giesbusiness.illinois.edu/news/2026/01/19/from-chatgpt-3.5-to-4.0--follow-up-study-finds-better-math--same-financial-risks).
- The Anthropic Usage Policy lists personalized advice on investment products
  and on taxes as high-risk use (https://www.anthropic.com/legal/aup).

## Revisit when

The author wants advice that needs a number that the script does not compute,
or Q-2 in `PRODUCT.md` gets its answer.

## Options considered

- Totals only, with no words from the model: it does not use the notes about
  goals and debts that the person asked the skill to remember.
- Free advice from the model: its numbers are not reliable, and it runs into
  the rules on financial advice (Q-2).

## Links

PDR 0001, PDR 0005
