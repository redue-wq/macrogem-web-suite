// Shared word matching for taxon resolution and result filtering.
// iNaturalist autocomplete often returns inflected common names ("Butterflies"
// for "butterfly"), so compare stemmed forms as well as raw prefixes.

export const splitWords = (value) =>
  String(value ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

export const stem = (word) => {
  if (word.length <= 3) return word;
  if (word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (
    word.endsWith("xes") ||
    word.endsWith("shes") ||
    word.endsWith("ches") ||
    word.endsWith("sses")
  ) {
    return word.slice(0, -2);
  }
  if (word.endsWith("es") && word.length > 4) return word.slice(0, -2);
  if (word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
};

export const wordHits = (word, token) =>
  word === token ||
  stem(word) === stem(token) ||
  word.startsWith(token) ||
  (token.length >= 3 && token.startsWith(word));

export const covers = (words, tokens) =>
  tokens.length > 0 && tokens.every((token) => words.some((word) => wordHits(word, token)));

export const headMatches = (head, tokens) =>
  tokens.some((token) => stem(head) === stem(token));

// True when iNat's matched_term is just another inflection/spelling of the
// query ("tree" -> "tree", "butterfly" -> "Butterfly"), not a longer phrase
// with extra words ("tree" -> "Tree Squirrels").
export const matchedExactly = (matched, tokens) => {
  const words = splitWords(matched);
  return (
    words.length > 0 &&
    words.every((word) => tokens.some((token) => stem(word) === stem(token))) &&
    tokens.every((token) => words.some((word) => stem(word) === stem(token)))
  );
};
