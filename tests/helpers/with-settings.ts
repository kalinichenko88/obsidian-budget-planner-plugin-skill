import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { copyVault } from './copy-vault.ts';

export function withSettings(override: Record<string, unknown>, root: string = copyVault()): string {
  const file = join(root, '.budget-planner/settings.json');

  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), ...override }));

  return root;
}
