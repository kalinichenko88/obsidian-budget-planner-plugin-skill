import type { MainBlock } from '../models/main-block.ts';
import { budgetBlockRegex } from '../plugin/block-regex.ts';

export function findMainBlock(text: string): MainBlock | null {
  const match = budgetBlockRegex().exec(text);

  if (!match) {
    return null;
  }

  return { start: match.index, end: match.index + match[0].length, code: match[1] ?? '' };
}
