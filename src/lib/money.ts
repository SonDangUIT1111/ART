const vnd = new Intl.NumberFormat("vi-VN");

/** 2430000 → "2.430.000đ" */
export function formatVnd(amount: number): string {
  return `${vnd.format(amount)}đ`;
}
