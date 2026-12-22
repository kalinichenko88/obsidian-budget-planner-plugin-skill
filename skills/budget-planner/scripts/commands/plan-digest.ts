import { createHash } from 'node:crypto';

import type { Rates } from '../models/rates.ts';

export function planDigest(parts: { sourceBlock: string; targetText: string | null; rates: Rates }): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 16);
}
