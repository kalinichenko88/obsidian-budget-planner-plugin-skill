import type { MainBlock } from './main-block.ts';
import type { ParsedBudget } from './parsed-budget.ts';

export type MonthNote = { month: string; path: string; text: string; block: MainBlock; budget: ParsedBudget };
