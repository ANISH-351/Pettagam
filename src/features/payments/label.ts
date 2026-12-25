/** How the history names a receipt: "RCT-2627-0001 · Sakthi Sports Wear". */
export const receiptLabel = (number: string, customer: { name: string }) => `${number} · ${customer.name}`;
