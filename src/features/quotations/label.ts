/** How the history names a quotation: "QT-2627-0001 · Kongu School Uniforms". */
export const quoteLabel = (quotation: { number: string; customer: { name: string } }): string =>
  `${quotation.number} · ${quotation.customer.name}`;
