export type ParsedBudget = {
  categories: Map<string, string>;
  rows: Map<string, ParsedRow[]>;
};

export type ParsedRow = {
  id: string;
  checked: boolean;
  name: string;
  amount: number;
  rawAmount: string;
  comment: string;
};
