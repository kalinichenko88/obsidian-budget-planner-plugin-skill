# 0001 Script runtime: TypeScript run by Node with no build step

- Status: accepted
- Date: 2026-12-23

## Context

The skill needs one script that does every deterministic step. The plugin's
rules rest on JavaScript behaviour: `parseFloat` reads a prefix, padding
counts UTF-16 units, and a regex uses a lookbehind. The skill must install
by copy, with no dependency and no build.

## Options considered

- TypeScript run by Node, no dependencies, no build: keeps the plugin's
  JavaScript behaviour; Node 22.18 and later runs `.ts` files by itself.
- A Python 3 script: Python is on more machines, but the rules then live in
  two languages and the JavaScript behaviour must be copied by hand.
- A command in the plugin itself: works with no agent, but the plugin knows
  nothing about monthly notes and the network request needs a disclosure.
- An MCP server: the same logic with a heavier install in both agents.

## Decision

We will write the script in TypeScript and run it with Node, with no build
step. Node strips the types. The skill folder has no dependency; the tests and
the type check stay in the repository root.

## Consequences

Good: one language for the plugin's rules and the script; nothing to build or
install.
Bad: Node 22.18 or later is required; the code may use only the syntax that
Node strips (no `enum`, no runtime `namespace`, no parameter properties).

## Invariants

I-1 and I-2 hold this decision.

## Confirmation

`npm run check` (`tsc --noEmit` with `erasableSyntaxOnly`, and the tests run
by Node); `invariants.sh`.
