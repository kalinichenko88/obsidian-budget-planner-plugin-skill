export type Rates = {
  source: 'nbg';
  base: 'GEL';
  date: string;
  fetchedOn: string;
  perUnit: Record<string, number>;
};
