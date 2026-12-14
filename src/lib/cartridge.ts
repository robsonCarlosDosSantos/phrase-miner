// Cartuchos: as mesmas regras do jogo (learning-fun docs/CONTENT_CARTRIDGES.md e
// scripts/data/cartridge_parser.gd), numeração sem renumerar e o cartridge.json final.

import { normalize, targetInText } from './normalize';
import type { CartridgeRecord, MinedWord, WordStatus } from './types';

export const SCHEMA_VERSION = 1;
export const MAX_TITLE_LENGTH = 20;
export const MAX_TEXT_LENGTH = 60;
export const MAX_HINT_LENGTH = 80;
export const ID_PATTERN = /^[a-z0-9]+(_[a-z0-9]+)*$/;

/** As 16 cores oficiais (ART_AND_AUDIO_STYLE.md). */
export const PALETTE: Readonly<Record<string, string>> = {
  ink: '#1a1c2c', plum: '#5d275d', red: '#b13e53', orange: '#ef7d57',
  yellow: '#ffcd75', lime: '#a7f070', green: '#38b764', teal: '#257179',
  navy: '#29366f', blue: '#3b5dc9', sky: '#41a6f6', cyan: '#73eff7',
  white: '#f4f4f4', light_gray: '#94b0c2', gray: '#566c86', dark_gray: '#333c57',
};

/** Cores que ficam bem como cartucho na prateleira do jogo. */
export const CARTRIDGE_COLORS: readonly string[] = [
  PALETTE.teal, PALETTE.blue, PALETTE.plum, PALETTE.red, PALETTE.orange, PALETTE.green, PALETTE.navy, PALETTE.sky,
];

export function charCount(text: string): number {
  return [...text].length;
}

/** "Séries & Filmes" → "series_filmes". Vazio se não sobrar nenhuma letra ou dígito. */
export function slugify(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/** Nome de pasta seguro em macOS, Windows e Linux, a partir do nome do cartucho. */
export function folderName(title: string): string {
  const clean = title.replace(/[\\/:*?"<>|]/g, '').trim();
  return clean.length > 0 ? clean : 'Cartucho';
}

/** Id único entre os existentes: "mining", "mining_2", "mining_3"… */
export function uniqueId(title: string, existing: ReadonlySet<string>): string {
  const base = slugify(title) || 'mining';
  let candidate = base;
  for (let suffix = 2; existing.has(candidate); suffix++) {
    candidate = `${base}_${suffix}`;
  }
  return candidate;
}

/** Nível pela quantidade de palavras: 1 = curta, 2 = média, 3 = longa. */
export function levelFor(sentence: string): number {
  const count = normalize(sentence).length;
  return count <= 4 ? 1 : count <= 8 ? 2 : 3;
}

export function wordStatus(word: MinedWord): WordStatus {
  if (word.cartridgeId !== null) {
    return 'in_cartridge';
  }
  if (word.sentence.trim() === '') {
    return 'needs_sentence';
  }
  if (word.translation.trim() === '') {
    return 'needs_translation';
  }
  return 'ready';
}

/** Problemas que impedem a frase de entrar num cartucho (o jogo recusaria o cartucho inteiro). */
export function phraseProblems(word: MinedWord): string[] {
  const problems: string[] = [];
  const sentence = word.sentence.trim();
  if (sentence === '') {
    problems.push('Falta a frase.');
  } else {
    if (charCount(sentence) > MAX_TEXT_LENGTH) {
      problems.push(`A frase tem ${charCount(sentence)} caracteres (máximo ${MAX_TEXT_LENGTH}).`);
    }
    if (!targetInText(word.word, sentence)) {
      problems.push(`"${word.word.trim()}" não aparece na frase.`);
    }
  }
  if (word.translation.trim() === '') {
    problems.push('Falta a tradução.');
  }
  if (charCount(word.hint.trim()) > MAX_HINT_LENGTH) {
    problems.push(`A dica tem ${charCount(word.hint.trim())} caracteres (máximo ${MAX_HINT_LENGTH}).`);
  }
  return problems;
}

export function cartridgeProblems(record: CartridgeRecord): string[] {
  const problems: string[] = [];
  if (!ID_PATTERN.test(record.id)) {
    problems.push(`O id "${record.id}" tem de estar em snake_case.`);
  }
  const title = record.title.trim();
  if (title === '') {
    problems.push('Falta o nome do cartucho.');
  } else if (charCount(title) > MAX_TITLE_LENGTH) {
    problems.push(`O nome tem ${charCount(title)} caracteres (máximo ${MAX_TITLE_LENGTH}).`);
  }
  if (!Object.values(PALETTE).includes(record.color.toLowerCase())) {
    problems.push(`A cor ${record.color} não é da paleta.`);
  }
  return problems;
}

/**
 * Dá um `n` às palavras novas, a partir de `record.nextN`, sem tocar nas que já têm número.
 * Devolve as palavras atualizadas e o novo `nextN`.
 */
export function assignNumbers(
  record: CartridgeRecord,
  words: readonly MinedWord[],
): { words: MinedWord[]; nextN: number } {
  let next = record.nextN;
  const updated = words.map((word) => {
    if (word.cartridgeId === record.id && word.n !== null) {
      return word;
    }
    const numbered: MinedWord = { ...word, cartridgeId: record.id, n: next };
    next += 1;
    return numbered;
  });
  return { words: updated, nextN: next };
}

export function audioFileName(n: number, slow: boolean): string {
  return `${String(n).padStart(3, '0')}${slow ? '_slow' : ''}.mp3`;
}

export interface CartridgeJson {
  schema_version: number;
  id: string;
  title: string;
  title_pt: string;
  description: string;
  color: string;
  voice_id: string | null;
  phrases: Array<{
    n: number;
    text: string;
    translation: string;
    hint?: string;
    level: number;
    tags: string[];
    target: string;
    source?: string;
  }>;
}

/** O cartridge.json com as frases do cartucho, ordenadas por `n`. */
export function buildCartridgeJson(record: CartridgeRecord, words: readonly MinedWord[]): CartridgeJson {
  const phrases = words
    .filter((word) => word.cartridgeId === record.id && word.n !== null)
    .sort((a, b) => (a.n ?? 0) - (b.n ?? 0))
    .map((word) => {
      const phrase: CartridgeJson['phrases'][number] = {
        n: word.n ?? 0,
        text: word.sentence.trim(),
        translation: word.translation.trim(),
        level: levelFor(word.sentence),
        tags: ['mined'],
        target: word.word.trim(),
      };
      if (word.hint.trim() !== '') {
        phrase.hint = word.hint.trim();
      }
      if (word.source.trim() !== '') {
        phrase.source = word.source.trim();
      }
      return phrase;
    });
  const title = record.title.trim();
  return {
    schema_version: SCHEMA_VERSION,
    id: record.id,
    title,
    title_pt: title,
    description: record.description.trim(),
    color: record.color.toLowerCase(),
    voice_id: record.voiceId,
    phrases,
  };
}
