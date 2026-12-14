// Lê o known_words.json que o Phrase Quest grava (scripts/data/known_words.gd):
// {"version": 1, "day": <dia>, "count": <n>, "words": ["..."]}.

export const KNOWN_WORDS_VERSION = 1;

export interface KnownWordsFile {
  readonly day: number;
  readonly words: string[];
}

export function parseKnownWords(text: string): KnownWordsFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('O ficheiro não é JSON válido.');
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error('O ficheiro não é um known_words.json.');
  }
  const record = data as Record<string, unknown>;
  if (record.version !== KNOWN_WORDS_VERSION) {
    throw new Error(`Versão ${String(record.version)} desconhecida (esperada ${KNOWN_WORDS_VERSION}).`);
  }
  if (!Array.isArray(record.words) || !record.words.every((word) => typeof word === 'string')) {
    throw new Error('O campo "words" tem de ser uma lista de palavras.');
  }
  const words = [...new Set((record.words as string[]).map((word) => word.trim().toLowerCase()))].filter(
    (word) => word !== '',
  );
  return { day: typeof record.day === 'number' ? record.day : 0, words };
}
