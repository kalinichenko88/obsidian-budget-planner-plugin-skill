# 0005 Income: the skill asks for it on each run and keeps both amounts

- Status: accepted
- Level: feature
- Date: 2026-12-23

## Decision

- At the start of each run, the skill asks the person for the income of the
  month, as an amount and a currency. It shows the income of the previous
  month as the default.
- A script converts the income into the base currency at the rate of the run
  (PDR 0003), rounded to a whole number, and writes it into a property of the
  month note. The settings name the property; the default is `total`.
- When the income is in another currency, the script also keeps the original
  amount, in the property `<name>_<code>` in lower case, as `total_eur`, so the
  history keeps the amount that was paid.

## Rests on

- The author's notes already keep the income of the month in the property
  `total`, mostly in the base currency, and the author is paid in another
  currency (the author, 2026-12-23).
- For the history, the author wants the income kept in the currency of the
  pay too (the author, 2026-12-23).

## Revisit when

A user has more than one income in a month that must stay apart.

## Options considered

- An income in the settings: it changes from month to month, so the person
  would edit the settings each month.
- No income in the first version: then the skill cannot say what is left
  (PDR 0006).

## Links

PDR 0003, PDR 0006
