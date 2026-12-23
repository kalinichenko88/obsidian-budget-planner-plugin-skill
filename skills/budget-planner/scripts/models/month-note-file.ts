import type { MainBlock } from './main-block.ts';

export type MonthNoteFile = { path: string; text: string | null; block: MainBlock | null };
