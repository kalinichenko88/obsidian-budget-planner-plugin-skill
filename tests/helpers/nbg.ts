import { readFileSync } from 'node:fs';

export const nbg: unknown = JSON.parse(readFileSync(new URL('../fixtures/nbg.json', import.meta.url), 'utf8'));
