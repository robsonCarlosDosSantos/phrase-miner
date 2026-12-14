import { describe, expect, it } from 'vitest';
import {
  assignNumbers, buildCartridgeJson, cartridgeProblems, folderName, levelFor, phraseProblems, slugify, uniqueId,
  wordStatus,
} from '../src/lib/cartridge';
import type { CartridgeRecord, MinedWord } from '../src/lib/types';

function word(overrides: Partial<MinedWord> = {}): MinedWord {
  return {
    id: 'w1', word: 'stumbled', sentence: 'I stumbled on it.', translation: 'Encontrei por acaso.', hint: '',
    source: '', note: '', createdAt: '2026-12-14T10:00:00.000Z', cartridgeId: null, n: null, ...overrides,
  };
}

const record: CartridgeRecord = {
  id: 'mining', title: 'Mineração', description: '', color: '#257179', voiceId: null, nextN: 1,
  createdAt: '2026-12-14T10:00:00.000Z',
};

describe('cartucho', () => {
  it('id e pasta a partir do nome', () => {
    expect(slugify('Séries & Filmes')).toBe('series_filmes');
    expect(uniqueId('Mineração', new Set(['mineracao', 'mineracao_2']))).toBe('mineracao_3');
    expect(uniqueId('!!!', new Set())).toBe('mining');
    expect(folderName('A/B: C?')).toBe('AB C');
  });

  it('estado e problemas da frase', () => {
    expect(wordStatus(word({ sentence: '' }))).toBe('needs_sentence');
    expect(wordStatus(word({ translation: ' ' }))).toBe('needs_translation');
    expect(wordStatus(word())).toBe('ready');
    expect(wordStatus(word({ cartridgeId: 'mining', n: 1 }))).toBe('in_cartridge');
    expect(phraseProblems(word())).toEqual([]);
    expect(phraseProblems(word({ word: 'stumble' }))).toEqual(['"stumble" não aparece na frase.']);
    expect(phraseProblems(word({ sentence: 'x'.repeat(61) + ' stumbled' })).length).toBe(1);
  });

  it('problemas do cartucho iguais às regras do jogo', () => {
    expect(cartridgeProblems(record)).toEqual([]);
    expect(cartridgeProblems({ ...record, id: 'Bad Id', title: 'x'.repeat(21), color: '#123456' })).toHaveLength(3);
  });

  it('numera só as frases novas, a partir de nextN, sem renumerar', () => {
    const old = word({ id: 'a', cartridgeId: 'mining', n: 1 });
    const fresh = [word({ id: 'b' }), word({ id: 'c' })];
    const result = assignNumbers({ ...record, nextN: 2 }, [old, ...fresh]);
    expect(result.words.map((w) => w.n)).toEqual([1, 2, 3]);
    expect(result.nextN).toBe(4);
  });

  it('cartridge.json com target, source e nível', () => {
    const words = [
      word({ id: 'b', cartridgeId: 'mining', n: 2, word: 'gist', sentence: 'I got the gist of the whole story today.', source: 'Podcast' }),
      word({ id: 'a', cartridgeId: 'mining', n: 1, hint: 'Achar sem procurar.' }),
      word({ id: 'z' }),
    ];
    const json = buildCartridgeJson(record, words);
    expect(json.title_pt).toBe('Mineração');
    expect(json.phrases.map((p) => p.n)).toEqual([1, 2]);
    expect(json.phrases[0]).toEqual({
      n: 1, text: 'I stumbled on it.', translation: 'Encontrei por acaso.', hint: 'Achar sem procurar.', level: 1,
      tags: ['mined'], target: 'stumbled',
    });
    expect(json.phrases[1].source).toBe('Podcast');
    expect(json.phrases[1].level).toBe(3);
    expect(levelFor('one two three four five six')).toBe(2);
  });
});
