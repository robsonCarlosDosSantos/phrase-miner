// Estado da aplicação: carrega tudo do IndexedDB e grava cada mudança.

import { useCallback, useEffect, useState } from 'preact/hooks';
import { mergeBackup } from '../lib/backup';
import { assignNumbers } from '../lib/cartridge';
import { audioKey, MinerDb } from '../lib/db';
import { EMPTY_STATS, onIPlus1, onMined, trophyReached, type MinerStats } from '../lib/rewards';
import type { CartridgeRecord, MinedWord } from '../lib/types';
import { DEFAULT_MODEL_ID } from '../lib/elevenlabs';
import { type CaseWord, newWordsFromCases } from '../lib/caseWords';

export interface VoiceConfig {
  apiKey: string;
  voiceId: string;
  modelId: string;
}

export const EMPTY_VOICE: VoiceConfig = { apiKey: '', voiceId: '', modelId: DEFAULT_MODEL_ID };

export interface Known {
  words: string[];
  day: number;
  importedAt: string;
}

export interface Reward {
  /** Texto curto que salta no ecrã ("+5 XP"). */
  text: string;
  /** Troféu novo, se houver. */
  trophy: string | null;
  kind: 'mine' | 'iplus1' | 'cartridge';
  key: number;
}

export interface State {
  ready: boolean;
  words: MinedWord[];
  cartridges: CartridgeRecord[];
  audio: Set<string>;
  stats: MinerStats;
  voice: VoiceConfig;
  known: Known;
  reward: Reward | null;
}

const EMPTY_KNOWN: Known = { words: [], day: 0, importedAt: '' };

export function newId(): string {
  return crypto.randomUUID();
}

export function useStore() {
  const [db, setDb] = useState<MinerDb | null>(null);
  const [state, setState] = useState<State>({
    ready: false, words: [], cartridges: [], audio: new Set(), stats: EMPTY_STATS, voice: EMPTY_VOICE,
    known: EMPTY_KNOWN, reward: null,
  });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const opened = await MinerDb.open();
      const [words, cartridges, audio, stats, voice, known] = await Promise.all([
        opened.allWords(), opened.allCartridges(), opened.audioKeys(), opened.get('stats', EMPTY_STATS),
        opened.get('voice', EMPTY_VOICE), opened.get('known', EMPTY_KNOWN),
      ]);
      if (cancelled) {
        opened.close();
        return;
      }
      setDb(opened);
      setState((s) => ({ ...s, ready: true, words, cartridges, audio: new Set(audio), stats, voice, known }));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const reward = useCallback((text: string, kind: Reward['kind'], trophy: string | null = null) => {
    setState((s) => ({ ...s, reward: { text, kind, trophy, key: Date.now() } }));
  }, []);

  const saveWords = useCallback(async (changed: MinedWord[]) => {
    if (db === null) return;
    await db.putWords(changed);
    setState((s) => {
      const byId = new Map(s.words.map((w) => [w.id, w]));
      for (const word of changed) byId.set(word.id, word);
      return { ...s, words: [...byId.values()] };
    });
  }, [db]);

  const saveStats = useCallback(async (stats: MinerStats) => {
    if (db === null) return;
    await db.set('stats', stats);
    setState((s) => ({ ...s, stats }));
  }, [db]);

  /** Minerar uma palavra: grava, +5 XP, sequência, troféu. */
  const mine = useCallback(async (fields: Pick<MinedWord, 'word' | 'sentence' | 'source' | 'note'>) => {
    const word: MinedWord = {
      id: newId(), word: fields.word.trim(), sentence: fields.sentence.trim(), source: fields.source.trim(),
      note: fields.note.trim(), translation: '', hint: '', createdAt: new Date().toISOString(), cartridgeId: null, n: null,
    };
    const before = state.words.length;
    await saveWords([word]);
    await saveStats(onMined(state.stats, new Date()));
    const trophy = trophyReached(before, before + 1);
    reward('+5 XP', 'mine', trophy === null ? null : trophy.name);
    return word;
  }, [state.words.length, state.stats, saveWords, saveStats, reward]);

  /** Guardar a edição de uma palavra. Se a frase mudou e já tem áudio, o áudio velho sai. */
  const updateWord = useCallback(async (word: MinedWord, isIPlus1: boolean) => {
    if (db === null) return;
    const old = state.words.find((w) => w.id === word.id);
    if (old !== undefined && old.cartridgeId !== null && old.n !== null && old.sentence.trim() !== word.sentence.trim()) {
      const keys = [audioKey(old.cartridgeId, old.n, false), audioKey(old.cartridgeId, old.n, true)];
      for (const key of keys) await db.deleteAudio(key);
      setState((s) => ({ ...s, audio: new Set([...s.audio].filter((k) => !keys.includes(k))) }));
    }
    await saveWords([word]);
    if (isIPlus1) {
      const result = onIPlus1(state.stats, word.id);
      if (result.awarded) {
        await saveStats(result.stats);
        reward('+10 XP  i+1', 'iplus1');
      }
    }
  }, [db, state.words, state.stats, saveWords, saveStats, reward]);

  const deleteWord = useCallback(async (id: string) => {
    if (db === null) return;
    await db.deleteWord(id);
    setState((s) => ({ ...s, words: s.words.filter((w) => w.id !== id) }));
  }, [db]);

  const saveCartridge = useCallback(async (record: CartridgeRecord) => {
    if (db === null) return;
    await db.putCartridges([record]);
    setState((s) => ({ ...s, cartridges: [...s.cartridges.filter((c) => c.id !== record.id), record] }));
  }, [db]);

  /** Acrescenta frases prontas ao cartucho, com números novos. */
  const addToCartridge = useCallback(async (record: CartridgeRecord, words: MinedWord[]) => {
    const numbered = assignNumbers(record, words);
    await saveWords(numbered.words);
    await saveCartridge({ ...record, nextN: numbered.nextN });
    reward(`+${words.length} NO CARTUCHO`, 'cartridge');
  }, [saveWords, saveCartridge, reward]);

  const putAudio = useCallback(async (key: string, blob: Blob) => {
    if (db === null) return;
    await db.putAudio(key, blob);
    setState((s) => ({ ...s, audio: new Set([...s.audio, key]) }));
  }, [db]);

  const getAudio = useCallback(async (key: string) => (db === null ? undefined : db.getAudio(key)), [db]);

  const saveVoice = useCallback(async (voice: VoiceConfig) => {
    if (db === null) return;
    await db.set('voice', voice);
    setState((s) => ({ ...s, voice }));
  }, [db]);

  const saveKnown = useCallback(async (known: Known) => {
    if (db === null) return;
    await db.set('known', known);
    setState((s) => ({ ...s, known }));
  }, [db]);

  const importBackup = useCallback(async (incoming: { words: MinedWord[]; cartridges: CartridgeRecord[] }) => {
    if (db === null) return 0;
    const merged = mergeBackup({ words: state.words, cartridges: state.cartridges }, incoming);
    await db.putWords(merged.words);
    await db.putCartridges(merged.cartridges);
    setState((s) => ({ ...s, words: merged.words, cartridges: merged.cartridges }));
    return merged.added;
  }, [db, state.words, state.cartridges]);

  /** Palavras guardadas nos casos do jogo (case_words.json). Devolve quantas entraram. */
  const importCaseWords = useCallback(async (incoming: CaseWord[]) => {
    const added = newWordsFromCases(state.words, incoming, new Date(), newId);
    if (added.length > 0) await saveWords(added);
    return added.length;
  }, [state.words, saveWords]);

  return {
    state, mine, updateWord, deleteWord, saveCartridge, addToCartridge, putAudio, getAudio, saveVoice, saveKnown,
    importBackup, importCaseWords, reward,
  };
}

export type Store = ReturnType<typeof useStore>;
