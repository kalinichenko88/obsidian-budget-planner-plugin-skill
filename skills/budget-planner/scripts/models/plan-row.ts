export type PlanRow = {
  id: string;
  categoryId: string;
  category: string;
  name: string;
  amount: number;
  comment: string;
  converted: { from: number; code: string; rate: number } | null;
};
