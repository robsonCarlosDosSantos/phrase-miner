// Cópia de segurança: todas as palavras e cartuchos num só JSON, para passar entre aparelhos.
// O áudio e a chave do ElevenLabs não entram.

import type { CartridgeRecord, MinedWord } from './types';

export const BACKUP_FORMAT = 'phrase-miner-backup';
export const BACKUP_VERSION = 1;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  words: MinedWord[];
  cartridges: CartridgeRecord[];
}

export function makeBackup(words: MinedWord[], cartridges: CartridgeRecord[], now: Date): Backup {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), words, cartridges };
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

function asWord(raw: unknown): MinedWord | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }
  const item = raw as Record<string, unknown>;
  if (text(item.id) === '' || text(item.word).trim() === '') {
    return null;
  }
  const cartridgeId = text(item.cartridgeId);
  return {
    id: text(item.id),
    word: text(item.word),
    sentence: text(item.sentence),
    translation: text(item.translation),
    hint: text(item.hint),
    source: text(item.source),
    note: text(item.note),
    createdAt: text(item.createdAt) || new Date(0).toISOString(),
    cartridgeId: cartridgeId === '' ? null : cartridgeId,
    n: cartridgeId === '' ? null : numberOrNull(item.n),
  };
}

function asCartridge(raw: unknown): CartridgeRecord | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }
  const item = raw as Record<string, unknown>;
  if (text(item.id) === '') {
    return null;
  }
  return {
    id: text(item.id),
    title: text(item.title),
    description: text(item.description),
    color: text(item.color) || '#257179',
    voiceId: text(item.voiceId) || null,
    nextN: numberOrNull(item.nextN) ?? 1,
    createdAt: text(item.createdAt) || new Date(0).toISOString(),
  };
}

export function parseBackup(json: string): { words: MinedWord[]; cartridges: CartridgeRecord[] } {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('O ficheiro não é JSON válido.');
  }
  const record = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  if (record.format !== BACKUP_FORMAT) {
    throw new Error('Não é uma cópia de segurança do Phrase Miner.');
  }
  if (record.version !== BACKUP_VERSION) {
    throw new Error(`Versão ${String(record.version)} desconhecida.`);
  }
  const words = (Array.isArray(record.words) ? record.words : []).map(asWord).filter((w): w is MinedWord => w !== null);
  const cartridges = (Array.isArray(record.cartridges) ? record.cartridges : [])
    .map(asCartridge)
    .filter((c): c is CartridgeRecord => c !== null);
  return { words, cartridges };
}

/**
 * Junta uma cópia ao que já existe. Itens com o mesmo id: fica o de cá, exceto quando o de lá
 * já está num cartucho e o de cá não. O `nextN` de um cartucho fica o maior dos dois.
 */
export function mergeBackup(
  current: { words: MinedWord[]; cartridges: CartridgeRecord[] },
  incoming: { words: MinedWord[]; cartridges: CartridgeRecord[] },
): { words: MinedWord[]; cartridges: CartridgeRecord[]; added: number } {
  const words = new Map(current.words.map((word) => [word.id, word]));
  const slotKey = (word: MinedWord): string => `${word.cartridgeId ?? ''}/${word.n ?? ''}`;
  const taken = new Set(current.words.filter((word) => word.cartridgeId !== null).map(slotKey));
  // Uma frase de lá que ocupa um número já usado cá por outra frase volta a "pronta".
  const free = (word: MinedWord): MinedWord =>
    word.cartridgeId !== null && taken.has(slotKey(word)) ? { ...word, cartridgeId: null, n: null } : word;
  let added = 0;
  for (const word of incoming.words) {
    const mine = words.get(word.id);
    if (mine === undefined) {
      words.set(word.id, free(word));
      added += 1;
    } else if (mine.cartridgeId === null && word.cartridgeId !== null) {
      words.set(word.id, free(word));
    }
  }
  const cartridges = new Map(current.cartridges.map((cartridge) => [cartridge.id, cartridge]));
  for (const cartridge of incoming.cartridges) {
    const mine = cartridges.get(cartridge.id);
    cartridges.set(cartridge.id, mine === undefined ? cartridge : { ...mine, nextN: Math.max(mine.nextN, cartridge.nextN) });
  }
  // Nenhum n pode ficar acima do nextN do seu cartucho.
  for (const word of words.values()) {
    const cartridge = word.cartridgeId === null ? undefined : cartridges.get(word.cartridgeId);
    if (cartridge !== undefined && word.n !== null && word.n >= cartridge.nextN) {
      cartridges.set(cartridge.id, { ...cartridge, nextN: word.n + 1 });
    }
  }
  return { words: [...words.values()], cartridges: [...cartridges.values()], added };
}
