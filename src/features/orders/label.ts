/** How the history names an order: "SO-2627-0001 · Sakthi Sports Wear". */
export const orderLabel = (order: { number: string; customer: { name: string } }): string =>
  `${order.number} · ${order.customer.name}`;
