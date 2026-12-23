import { existsSync, readFileSync } from 'node:fs';

import type { MonthNoteFile } from '../models/month-note-file.ts';
import type { Settings } from '../models/settings.ts';
import { findMainBlock } from './find-main-block.ts';
import { monthNotePath } from './month-note-path.ts';

export function readMonthNote(root: string, settings: Settings, month: string): MonthNoteFile {
  const path = monthNotePath(root, settings, month);
  const text = existsSync(path) ? readFileSync(path, 'utf8') : null;
  const block = text === null ? null : findMainBlock(text);

  // The plugin's regex closes a block only at a fence that starts a line: an opening
  // fence after spaces or `>` runs on to the next such fence, as that of another block.
  if (text !== null && block !== null && block.start > 0 && text[block.start - 1] !== '\n') {
    throw new Error(`${path}: the budget block must start a line, not after spaces or >`);
  }

  return { path, text, block };
}
