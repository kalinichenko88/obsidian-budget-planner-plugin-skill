# 0004 The month note: the template gives an empty block, the skill fills it

- Status: accepted
- Level: feature
- Date: 2026-12-23

## Decision

- The person's note template holds an empty `budget` block. The skill fills
  the first `budget` block of the month note with no question when that block
  is empty.
- When that block has rows, the person edited it, so the skill shows how the
  rows differ from the new block and asks before it replaces them.
- When the month note does not exist, the skill asks the person to create it
  from the template, then goes on. The template stays the one source of the
  note's layout.

## Rests on

- A template with a filled block puts rows into each new note, so the skill
  would ask "replace?" every month, and the question would protect nothing
  (builder check, 2026-12-23).
- The author agreed to empty the block of the template (the author,
  2026-12-23).

## Revisit when

A user asks the skill to create the month note itself.

## Options considered

- Keep the filled template; the settings name the template, and the skill
  replaces a block equal to the template's block with no question: one more
  setting and one more comparison.
- The skill creates the note: through the Obsidian CLI
  (`create path=… template=…`), which needs a running Obsidian 1.12.7 or
  later, or as a copy of the template file, which leaves Templater tags such as
  `<% tp.file.creation_date() %>` unrendered.

## Links

PDR 0001
