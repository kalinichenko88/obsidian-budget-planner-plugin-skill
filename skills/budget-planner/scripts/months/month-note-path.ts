import { join } from 'node:path';

import type { Settings } from '../models/settings.ts';

export function monthNotePath(root: string, settings: Settings, month: string): string {
  const [year = '', number = ''] = month.split('-');

  return join(root, settings.monthNote.replace('{YYYY}', year).replace('{MM}', number));
}
