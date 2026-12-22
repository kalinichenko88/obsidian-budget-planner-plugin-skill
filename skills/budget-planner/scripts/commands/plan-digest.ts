import { createHash } from 'node:crypto';

import type { Rates } from '../models/rates.ts';
import type { Settings } from '../models/settings.ts';

export type PlanDigestParts = {
  sourceBlock: string;
  earlierBlocks: { month: string; code: string }[];
  targetText: string | null;
  rates: Rates;
  settings: Settings;
};

export function planDigest(parts: PlanDigestParts): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 16);
}
