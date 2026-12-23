import { describe, expect, it } from 'vitest';
import { newWordsFromCases, parseCaseWords } from './caseWords';
import type { MinedWord } from './types';

const FILE = JSON.stringify({
  version: 1,
  count: 3,
  words: [
    { word: 'Muffin', case: 'Missing Laptop', sentence: 'Table 4. One coffee, one muffin.' },
    { word: 'muffin', case: 'Missing Laptop', sentence: '' },
    { word: 'napkin', case: 'Missing Laptop' },
  ],
});

describe('case_words.json', () => {
  it('lê as palavras sem repetir', () => {
    const words = parseCaseWords(FILE);
    expect(words.map((w) => w.word)).toEqual(['muffin', 'napkin']);
    expect(words[0].sentence).toContain('muffin');
  });

  it('recusa outro ficheiro', () => {
    expect(() => parseCaseWords('{"version": 1, "words": "x"}')).toThrow();
    expect(() => parseCaseWords('{"version": 2, "words": []}')).toThrow('Versão');
    expect(() => parseCaseWords('nope')).toThrow('JSON');
  });

  it('cria só as palavras novas, com o caso e a frase', () => {
    const existing = [{ word: 'Napkin' } as MinedWord];
    let next = 0;
    const words = newWordsFromCases(existing, parseCaseWords(FILE), new Date('2026-12-23T12:00:00Z'), () => `id${next++}`);
    expect(words).toHaveLength(1);
    expect(words[0]).toMatchObject({
      id: 'id0', word: 'muffin', sentence: '', source: 'Phrase Quest: Missing Laptop',
      note: 'Visto em: Table 4. One coffee, one muffin.', cartridgeId: null, n: null,
    });
  });
});
