import { describe, expect, it } from 'vitest';
import { normalize, targetInText } from '../src/lib/normalize';

describe('normalize (igual ao TextMatcher do jogo)', () => {
  it('expande contrações, tira pontuação e escreve números', () => {
    expect(normalize("How's it going?")).toEqual(['how', 'is', 'it', 'going']);
    expect(normalize('I’m 3 days LATE!')).toEqual(['i', 'am', 'three', 'days', 'late']);
    expect(normalize('  ')).toEqual([]);
    expect(normalize('It costs 25 bucks')).toEqual(['it', 'costs', '25', 'bucks']);
  });

  it('target tem de aparecer no texto', () => {
    expect(targetInText('stumbled', 'I stumbled on it.')).toBe(true);
    expect(targetInText('give up', "Don't give up now")).toBe(true);
    expect(targetInText('stumble', 'I stumbled on it.')).toBe(false);
    expect(targetInText('', 'I stumbled on it.')).toBe(false);
  });
});
