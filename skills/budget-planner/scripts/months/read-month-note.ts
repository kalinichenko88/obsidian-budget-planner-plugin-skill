import { existsSync, readFileSync } from 'node:fs';

import type { MonthNoteFile } from '../models/month-note-file.ts';
import type { Settings } from '../models/settings.ts';
import { findMainBlock } from './find-main-block.ts';
import { monthNotePath } from './month-note-path.ts';

export function readMonthNote(root: string, settings: Settings, month: string): MonthNoteFile {
  const path = monthNotePath(root, settings, month);
  const text = existsSync(path) ? readFileSync(path, 'utf8') : null;

  return { path, text, block: text === null ? null : findMainBlock(text) };
}
