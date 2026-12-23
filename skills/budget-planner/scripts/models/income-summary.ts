export type IncomeSummary = {
  income: number | null;
  left: number | null;
  shares: { name: string; percent: number }[] | null;
};
