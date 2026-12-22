# 0003 Currencies: one base currency, rates of the run day

- Status: accepted
- Level: project
- Date: 2026-12-23

## Decision

- A budget is kept in one base currency. The settings of the skill name it.
- A row in another currency keeps its original amount in the comment, as
  `$50` or `120 euro`. The settings list each currency with the marks that
  find it in a comment.
- On each run, a script recalculates the amount of such a row into the base
  currency by the rate of the run day, and rounds it to a whole number. The
  comment stays as it is.
- The settings name the source of the rates. The first source is the official
  rate of the National Bank of Georgia, for the base currency GEL. A script
  fetches it. The script keeps the last rate that it fetched, and uses it with
  a warning when the source does not answer.
- The code holds nothing about currencies: the base currency, the currencies,
  their marks and the rate source are all settings.

## Rests on

- The author keeps the budget in one currency, earns in a second and pays rent
  and subscriptions in a third (the author, 2026-12-23). The author's notes
  already keep the original amount in the comment.
- The endpoint
  `https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/?currencies=USD,EUR`
  answered with the rates of 2026-12-23 and needs no key. It is the API of the
  bank's site: no documentation for it was found. A request with two codes
  once gave an empty list three times, while a request with no `currencies`
  filter answered (architecture reader, 2026-12-22T20:45Z).

## Revisit when

A user needs a base currency other than GEL, or the NBG endpoint changes or
stops.

## Options considered

- A rate that the person types into the settings each month: no network, but
  it is the manual work that the skill removes.
- The rate of the person's bank: closer to the real cost, but a script must
  read the bank's site, and that breaks most often.
- A rate that the model finds on the web: a different result on each run.
- Frankfurter v2 (`api.frankfurter.dev/v2`): no key, any base currency, and
  NBG as one of its providers. Not taken now: a middleman whose operator and
  limits were not checked, and it gave the rate one day behind NBG on
  2026-12-23. It is the first candidate when a user needs another base
  currency.
