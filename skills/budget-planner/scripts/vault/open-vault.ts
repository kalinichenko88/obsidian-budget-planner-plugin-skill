import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

export function openVault(dir: string): string {
  const root = resolve(dir);

  if (!existsSync(join(root, '.obsidian'))) {
    throw new Error(`not a vault: ${dir} has no .obsidian folder`);
  }

  return root;
}
