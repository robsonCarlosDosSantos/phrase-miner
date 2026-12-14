import { describe, expect, it } from 'vitest';
import { makeBackup, mergeBackup, parseBackup } from '../src/lib/backup';
import { parseKnownWords } from '../src/lib/knownWords';
import type { CartridgeRecord, MinedWord } from '../src/lib/types';

function word(id: string, overrides: Partial<MinedWord> = {}): MinedWord {
  return {
    id, word: id, sentence: '', translation: '', hint: '', source: '', note: '',
    createdAt: '2026-12-14T10:00:00.000Z', cartridgeId: null, n: null, ...overrides,
  };
}

const cart: CartridgeRecord = {
  id: 'mining', title: 'Mineração', description: '', color: '#257179', voiceId: null, nextN: 3,
  createdAt: '2026-12-14T10:00:00.000Z',
};

describe('cópia de segurança', () => {
  it('ida e volta', () => {
    const backup = makeBackup([word('a')], [cart], new Date('2026-12-14T12:00:00Z'));
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.words).toEqual([word('a')]);
    expect(parsed.cartridges).toEqual([cart]);
  });

  it('recusa outros ficheiros e ignora itens inválidos', () => {
    expect(() => parseBackup('{"format":"x"}')).toThrow('Não é uma cópia');
    expect(() => parseBackup('nope')).toThrow('JSON');
    const parsed = parseBackup(JSON.stringify({ format: 'phrase-miner-backup', version: 1, words: [{ id: 'x' }, 3], cartridges: [] }));
    expect(parsed.words).toEqual([]);
  });

  it('junta sem perder nada e sem números repetidos', () => {
    const current = { words: [word('a'), word('b', { cartridgeId: 'mining', n: 1 })], cartridges: [cart] };
    const incoming = {
      words: [
        word('a', { cartridgeId: 'mining', n: 2 }),
        word('c', { cartridgeId: 'mining', n: 1 }),
        word('d', { cartridgeId: 'mining', n: 7 }),
      ],
      cartridges: [{ ...cart, nextN: 2 }],
    };
    const merged = mergeBackup(current, incoming);
    const byId = new Map(merged.words.map((w) => [w.id, w]));
    expect(merged.added).toBe(2);
    expect(byId.get('a')?.n).toBe(2);
    expect(byId.get('c')?.cartridgeId).toBeNull();
    expect(merged.cartridges[0].nextN).toBe(8);
  });
});

describe('known_words.json do jogo', () => {
  it('lê o formato do jogo', () => {
    const file = parseKnownWords('{"version":1,"day":20434,"count":2,"words":["going","How"," "]}');
    expect(file).toEqual({ day: 20434, words: ['going', 'how'] });
  });

  it('recusa versões e formatos errados', () => {
    expect(() => parseKnownWords('{"version":2,"words":[]}')).toThrow('Versão');
    expect(() => parseKnownWords('{"version":1,"words":[1]}')).toThrow('lista');
    expect(() => parseKnownWords('[')).toThrow('JSON');
  });
});
