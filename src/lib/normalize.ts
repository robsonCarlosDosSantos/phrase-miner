// Normalização de texto igual à do Phrase Quest (scripts/speech/text_matcher.gd), para que o
// known_words.json do jogo e a verificação i+1 do Miner falem das mesmas palavras.

export const CONTRACTIONS: Readonly<Record<string, string>> = {
  "i'm": 'i am', "you're": 'you are', "it's": 'it is', "that's": 'that is', "what's": 'what is',
  "how's": 'how is', "let's": 'let us', "don't": 'do not', "doesn't": 'does not', "didn't": 'did not',
  "can't": 'can not', cannot: 'can not', "won't": 'will not', "i'll": 'i will', "you'll": 'you will',
  "i've": 'i have', "i'd": 'i would', gonna: 'going to', wanna: 'want to', gotta: 'got to',
  "y'all": 'you all',
};

export const NUMBER_WORDS: readonly string[] = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen', 'twenty',
];

/** Uma palavra normalizada e a palavra original de onde veio (índice em `splitWords`). */
export interface Token {
  readonly word: string;
  readonly owner: number;
}

export function splitWords(text: string): string[] {
  return text.trim().split(' ').filter((part) => part.length > 0);
}

/** Mantém letras e dígitos (e o apóstrofo, se `keepApostrophe`). */
function stripPunctuation(word: string, keepApostrophe: boolean): string {
  let out = '';
  for (const character of word) {
    const isLetter = character.toLowerCase() !== character.toUpperCase();
    const isDigit = character >= '0' && character <= '9';
    if (isLetter || isDigit || (keepApostrophe && character === "'")) {
      out += character;
    }
  }
  return out;
}

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  splitWords(text).forEach((raw, owner) => {
    let word = raw.toLowerCase().replaceAll('’', "'").replaceAll('‘', "'");
    word = stripPunctuation(word, true);
    const expanded = CONTRACTIONS[word] ?? word;
    for (const piece of expanded.split(' ')) {
      let clean = stripPunctuation(piece, false);
      if (/^\d+$/.test(clean) && Number(clean) < NUMBER_WORDS.length) {
        clean = NUMBER_WORDS[Number(clean)];
      }
      if (clean.length > 0) {
        tokens.push({ word: clean, owner });
      }
    }
  });
  return tokens;
}

export function normalize(text: string): string[] {
  return tokenize(text).map((token) => token.word);
}

/** Igual a CartridgeParser.target_in_text: todas as palavras do alvo aparecem no texto. */
export function targetInText(target: string, text: string): boolean {
  const targetWords = normalize(target);
  if (targetWords.length === 0) {
    return false;
  }
  const textWords = new Set(normalize(text));
  return targetWords.every((word) => textWords.has(word));
}
