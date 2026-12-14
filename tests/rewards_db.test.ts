import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { audioKey, MinerDb } from '../src/lib/db';
import { currentStreak, EMPTY_STATS, onIPlus1, onMined, trophyReached } from '../src/lib/rewards';

describe('recompensas', () => {
  it('XP e sequência de dias', () => {
    let stats = onMined(EMPTY_STATS, new Date(2026, 11, 13, 9));
    stats = onMined(stats, new Date(2026, 11, 13, 22));
    expect(stats).toMatchObject({ xp: 10, streak: 1, lastDay: '2026-12-13' });
    stats = onMined(stats, new Date(2026, 11, 14, 8));
    expect(stats.streak).toBe(2);
    expect(currentStreak(stats, new Date(2026, 11, 15))).toBe(2);
    expect(currentStreak(stats, new Date(2026, 11, 16))).toBe(0);
    expect(onMined(stats, new Date(2026, 11, 17)).streak).toBe(1);
    expect(onMined({ ...stats, lastDay: '2026-11-30', streak: 4 }, new Date(2026, 11, 1)).streak).toBe(5);
  });

  it('bónus i+1 só uma vez por palavra e troféus', () => {
    const first = onIPlus1(EMPTY_STATS, 'w');
    expect(first).toMatchObject({ awarded: true, stats: { xp: 10 } });
    expect(onIPlus1(first.stats, 'w').awarded).toBe(false);
    expect(trophyReached(9, 10)?.name).toBe('BRONZE');
    expect(trophyReached(10, 11)).toBeNull();
  });
});

describe('IndexedDB', () => {
  it('guarda palavras, áudio e valores', async () => {
    const db = await MinerDb.open('test-db');
    await db.putWords([{
      id: 'a', word: 'gist', sentence: '', translation: '', hint: '', source: '', note: '',
      createdAt: '2026-12-14T10:00:00.000Z', cartridgeId: null, n: null,
    }]);
    expect((await db.allWords()).map((w) => w.word)).toEqual(['gist']);
    await db.putAudio(audioKey('mining', 1, true), new Blob(['x']));
    expect(await db.audioKeys()).toEqual(['mining/001_slow.mp3']);
    expect(await db.get('stats', EMPTY_STATS)).toEqual(EMPTY_STATS);
    await db.set('stats', { ...EMPTY_STATS, xp: 5 });
    expect((await db.get('stats', EMPTY_STATS)).xp).toBe(5);
    await db.deleteWord('a');
    expect(await db.allWords()).toEqual([]);
    db.close();
  });
});
