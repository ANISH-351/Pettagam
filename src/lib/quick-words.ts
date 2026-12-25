/**
 * The text after tapping a ready word: it fills an empty box and replaces another ready word, but
 * is added to anything typed by hand.
 */
export function withWord(text: string, word: string, words: readonly string[]): string {
  const typed = text.trim();
  if (typed === "" || words.includes(typed)) return word;
  if (typed.toLowerCase().includes(word.toLowerCase())) return text;
  return `${typed.replace(/[.,;:\s]+$/, "")}, ${word}`;
}
