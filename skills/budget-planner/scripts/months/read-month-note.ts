import { existsSync, readFileSync } from 'node:fs';

import type { MainBlock } from '../models/main-block.ts';
import type { MonthNoteFile } from '../models/month-note-file.ts';
import type { Settings } from '../models/settings.ts';
import { findMainBlock } from './find-main-block.ts';
import { monthNotePath } from './month-note-path.ts';

export function readMonthNote(root: string, settings: Settings, month: string): MonthNoteFile {
  const path = monthNotePath(root, settings, month);
  const text = existsSync(path) ? readFileSync(path, 'utf8') : null;
  const block = text === null ? null : findMainBlock(text);

  if (text !== null && block !== null) {
    checkBlockLines(path, text, block);
  }

  return { path, text, block };
}

const SHOWN_LENGTH = 40;

// The plugin's regex opens a block anywhere in a line and closes it at the next ``` that starts a line.
// An indented or a missing closing fence then runs the block on, over the text after it, to the fence of
// another block. The check refuses any line that is not a row or a category, though the plugin skips such
// a line: in a run-on block, such a line is the person's text that `write` would replace.
function checkBlockLines(path: string, text: string, block: MainBlock): void {
  const opensLine = block.start === 0 || text[block.start - 1] === '\n';
  // More backticks may follow: CommonMark lets a closing fence be longer than the opening one.
  const closesLine = /^`*[^\S\n]*(\n|$)/.test(text.slice(block.end));
  const other = block.code.split(/\r?\n/).find((line) => {
    return !isBlockLine(line);
  });

  if (opensLine && closesLine && other === undefined) {
    return;
  }

  const trimmed = other?.trim() ?? '';
  const shown = trimmed.length > SHOWN_LENGTH ? `${trimmed.slice(0, SHOWN_LENGTH)}…` : trimmed;
  const otherLine = other === undefined ? '' : `. The first other line is "${shown}"`;

  throw new Error(
    `${path}: each line of the budget block must be a row (a tab, then cells split by "|") or a category (it ends with ":"), and each fence a line of its own, with nothing before \`\`\`budget or after the closing \`\`\`${otherLine}`,
  );
}

function isBlockLine(line: string): boolean {
  return line.trim() === '' || (line.startsWith('\t') && line.includes('|')) || line.trimEnd().endsWith(':');
}
