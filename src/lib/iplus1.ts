// Verificação i+1: uma frase é i+1 quando a única palavra desconhecida é a palavra-alvo.
// Só avisa, nunca bloqueia (especificação, "Verificação i+1").

import { COMMON_WORDS } from './commonWords';
import { normalize, splitWords, tokenize } from './normalize';

export type Verdict = 'i+0' | 'i+1' | 'i+2' | 'i+3';

export interface CheckResult {
  readonly verdict: Verdict;
  /** Palavras novas além do alvo (normalizadas, sem repetidas). */
  readonly unknown: string[];
  /** O alvo aparece na frase. */
  readonly targetFound: boolean;
}

/** Formas base simples: "stumbled" e "stumble" contam como a mesma palavra quando possível. */
export function baseForms(word: string): string[] {
  const forms = new Set<string>([word]);
  const add = (form: string): void => {
    if (form.length >= 2) {
      forms.add(form);
    }
  };
  const rules: Array<[string, string[]]> = [
    ['ies', ['y']],
    ['ied', ['y']],
    ['ing', ['', 'e']],
    ['ed', ['', 'e']],
    ['es', ['', 'e']],
    ['s', ['']],
    ['ly', ['']],
    ['er', ['', 'e']],
    ['est', ['', 'e']],
  ];
  for (const [suffix, replacements] of rules) {
    if (word.length > suffix.length + 1 && word.endsWith(suffix)) {
      const stem = word.slice(0, -suffix.length);
      for (const replacement of replacements) {
        add(stem + replacement);
      }
      // Consoante dobrada: "stopped" → "stop", "running" → "run".
      if ((suffix === 'ing' || suffix === 'ed') && stem.length >= 3 && stem.at(-1) === stem.at(-2)) {
        add(stem.slice(0, -1));
      }
    }
  }
  return [...forms];
}

export function isKnown(word: string, known: ReadonlySet<string>): boolean {
  if (COMMON_WORDS.has(word) || known.has(word)) {
    return true;
  }
  return baseForms(word).some((form) => COMMON_WORDS.has(form) || known.has(form));
}

/** Nomes próprios (maiúscula fora do início da frase) e números com dígitos não contam. */
function ignoredOwners(sentence: string): Set<number> {
  const ignored = new Set<number>();
  const words = splitWords(sentence);
  words.forEach((raw, index) => {
    const letters = raw.replace(/[^\p{L}\p{N}]/gu, '');
    if (/\d/.test(letters)) {
      ignored.add(index);
      return;
    }
    const startsSentence = index === 0 || /[.!?:]["')\]]?$/.test(words[index - 1]);
    const first = letters.charAt(0);
    if (!startsSentence && first !== '' && first === first.toUpperCase() && first !== first.toLowerCase()) {
      ignored.add(index);
    }
  });
  return ignored;
}

export function checkSentence(sentence: string, target: string, known: ReadonlySet<string>): CheckResult {
  const targetWords = new Set(normalize(target));
  const tokens = tokenize(sentence);
  const sentenceWords = new Set(tokens.map((token) => token.word));
  const targetFound = targetWords.size > 0 && [...targetWords].every((word) => sentenceWords.has(word));
  const ignored = ignoredOwners(sentence);
  const unknown: string[] = [];
  for (const token of tokens) {
    if (targetWords.has(token.word) || ignored.has(token.owner) || unknown.includes(token.word)) {
      continue;
    }
    if (!isKnown(token.word, known)) {
      unknown.push(token.word);
    }
  }
  const newCount = unknown.length + (targetFound ? 1 : 0);
  const verdict: Verdict = newCount === 0 ? 'i+0' : newCount === 1 ? 'i+1' : newCount === 2 ? 'i+2' : 'i+3';
  return { verdict, unknown, targetFound };
}
