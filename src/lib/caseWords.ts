// Lê o case_words.json que o Phrase Quest grava (CartridgeLibrary.write_case_words): as palavras
// que o jogador guardou ao ler as pistas de um caso, com o caso e a frase onde apareceram.
// {"version": 1, "count": <n>, "words": [{"word": "...", "case": "...", "sentence": "..."}]}

import type { MinedWord } from './types';

export const CASE_WORDS_VERSION = 1;

export interface CaseWord {
  readonly word: string;
  readonly caseTitle: string;
  readonly sentence: string;
}

export function parseCaseWords(text: string): CaseWord[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('O ficheiro não é JSON válido.');
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error('O ficheiro não é um case_words.json.');
  }
  const record = data as Record<string, unknown>;
  if (record.version !== CASE_WORDS_VERSION) {
    throw new Error(`Versão ${String(record.version)} desconhecida (esperada ${CASE_WORDS_VERSION}).`);
  }
  if (!Array.isArray(record.words)) {
    throw new Error('O campo "words" tem de ser uma lista.');
  }
  const out: CaseWord[] = [];
  for (const item of record.words) {
    if (typeof item !== 'object' || item === null) continue;
    const entry = item as Record<string, unknown>;
    const word = typeof entry.word === 'string' ? entry.word.trim().toLowerCase() : '';
    if (word === '' || out.some((w) => w.word === word)) continue;
    out.push({
      word,
      caseTitle: typeof entry.case === 'string' ? entry.case : '',
      sentence: typeof entry.sentence === 'string' ? entry.sentence : '',
    });
  }
  return out;
}

/** Palavras do jogo que ainda não estão no Miner, já como MinedWord (falta a frase i+1). */
export function newWordsFromCases(
  existing: readonly MinedWord[],
  incoming: readonly CaseWord[],
  now: Date,
  makeId: () => string,
): MinedWord[] {
  const known = new Set(existing.map((w) => w.word.trim().toLowerCase()));
  return incoming
    .filter((item) => !known.has(item.word))
    .map((item) => ({
      id: makeId(),
      word: item.word,
      sentence: '',
      translation: '',
      hint: '',
      source: item.caseTitle === '' ? 'Phrase Quest' : `Phrase Quest: ${item.caseTitle}`,
      note: item.sentence === '' ? '' : `Visto em: ${item.sentence}`,
      createdAt: now.toISOString(),
      cartridgeId: null,
      n: null,
    }));
}
