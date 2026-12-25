/** How the history names an invoice: "INV-2627-0001 · Sakthi Sports Wear". */
export const invoiceLabel = (invoice: { number: string; customer: { name: string } }): string =>
  `${invoice.number} · ${invoice.customer.name}`;
