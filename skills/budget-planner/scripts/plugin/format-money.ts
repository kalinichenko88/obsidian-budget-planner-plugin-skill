export function formatMoney(value: number): string {
  return moneyFormatter.format(value);
}

const moneyFormatter = new Intl.NumberFormat('en-US', {
  style: 'decimal',
});
