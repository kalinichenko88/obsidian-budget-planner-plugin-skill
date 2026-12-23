import { cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function copyVault(): string {
  const dir = mkdtempSync(join(tmpdir(), 'vault-'));

  cpSync(new URL('../fixtures/vault', import.meta.url), dir, { recursive: true });

  return dir;
}
