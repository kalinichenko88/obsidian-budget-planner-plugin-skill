export function budgetBlockRegex(): RegExp {
  return /```budget\s*\r?\n([\s\S]*?)^```/gm;
}
