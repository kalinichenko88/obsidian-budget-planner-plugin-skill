export type Settings = {
  monthNote: string;
  baseCurrency: string;
  currencies: Record<string, string[]>;
  rates: { source: 'nbg' };
  income: { property: string };
  notes: { goals: string[]; debts: string[] };
};
