import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function pluginVersionWarning(root: string): string | null {
  const expected = readVersion(fileURLToPath(new URL('../plugin/source.json', import.meta.url)));
  const manifest = join(root, '.obsidian/plugins/budget-planner/manifest.json');

  if (!existsSync(manifest)) {
    return `the Budget Planner plugin is not installed in this vault (the skill follows ${expected})`;
  }

  const installed = readVersion(manifest);

  if (installed === expected) {
    return null;
  }

  return `the vault has Budget Planner ${installed}, the skill follows ${expected}`;
}

function readVersion(file: string): string {
  const data: unknown = JSON.parse(readFileSync(file, 'utf8'));

  if (typeof data === 'object' && data !== null && 'version' in data && typeof data.version === 'string') {
    return data.version;
  }

  return 'unknown';
}
