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

  if (text !== null && block !== null && !fencesStandAlone(text, block)) {
    throw new Error(
      `${path}: each fence of the budget block must be a line of its own: nothing before \`\`\`budget, nothing after the closing \`\`\`, and no fence inside the block`,
    );
  }

  return { path, text, block };
}

// The plugin's regex opens a block anywhere in a line and closes it at the next ``` that starts a line.
// An indented or a missing closing fence then runs the block on to the fence of another block.
function fencesStandAlone(text: string, block: MainBlock): boolean {
  const opensLine = block.start === 0 || text[block.start - 1] === '\n';
  const restOfClosingLine = /^[^\n]*/.exec(text.slice(block.end))?.[0] ?? '';
  const fenceInside = block.code.split('\n').some((line) => {
    return line.trimStart().startsWith('```');
  });

  return opensLine && restOfClosingLine.trim() === '' && !fenceInside;
}
