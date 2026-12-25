/** " Polo   T-shirt " → "Polo T-shirt" */
export const singleSpaces = (text: string) => text.replace(/\s+/g, " ").trim();

/** Names that differ only in capitals or spaces are the same name. */
export const nameKey = (name: string) => singleSpaces(name).toLocaleLowerCase("en-IN");
