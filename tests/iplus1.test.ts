import { describe, expect, it } from 'vitest';
import { baseForms, checkSentence, isKnown } from '../src/lib/iplus1';

const known = new Set(['coffee', 'stumble', 'store', 'cheap']);

describe('i+1', () => {
  it('formas base simples', () => {
    expect(baseForms('stumbled')).toContain('stumble');
    expect(baseForms('stopped')).toContain('stop');
    expect(baseForms('running')).toContain('run');
    expect(baseForms('cities')).toContain('city');
    expect(isKnown('stumbling', known)).toBe(true);
    expect(isKnown('coffees', known)).toBe(true);
  });

  it('só a palavra-alvo é nova: i+1', () => {
    const result = checkSentence('I bought a cheap coffee at the store.', 'bought', known);
    expect(result).toEqual({ verdict: 'i+1', unknown: [], targetFound: true });
  });

  it('mostra a outra palavra nova (i+2) e i+3 ou mais', () => {
    expect(checkSentence('The barista was grumpy.', 'grumpy', known)).toEqual({
      verdict: 'i+2', unknown: ['barista'], targetFound: true,
    });
    expect(checkSentence('Quaint barista seemed grumpy.', 'grumpy', known).verdict).toBe('i+3');
  });

  it('nomes próprios e números com dígitos não contam', () => {
    const result = checkSentence('Yesterday I met Gandalf in Lisbon at 25 past.', 'past', known);
    expect(result.unknown).toEqual([]);
    expect(result.verdict).toBe('i+1');
  });

  it('a primeira palavra em maiúscula conta como palavra', () => {
    expect(checkSentence('Grumpy people stumble.', 'stumble', known).unknown).toEqual(['grumpy']);
  });

  it('alvo que não aparece', () => {
    const result = checkSentence('I like coffee.', 'stumbled', known);
    expect(result.targetFound).toBe(false);
    expect(result.verdict).toBe('i+0');
  });
});
