// Recompensas do minerador (só no Miner; especificação, "Como fica divertido").

export const XP_MINE = 5;
export const XP_IPLUS1 = 10;
export const TROPHIES: ReadonlyArray<{ count: number; name: string; tier: 'bronze' | 'silver' | 'gold' }> = [
  { count: 10, name: 'BRONZE', tier: 'bronze' },
  { count: 50, name: 'PRATA', tier: 'silver' },
  { count: 100, name: 'OURO', tier: 'gold' },
];

export interface MinerStats {
  xp: number;
  /** Dias seguidos a minerar. */
  streak: number;
  /** Último dia (YYYY-MM-DD, hora local) com uma palavra minerada. */
  lastDay: string;
  /** Ids das palavras que já deram o bónus i+1 (para não dar duas vezes). */
  iplus1Awarded: string[];
}

export const EMPTY_STATS: MinerStats = { xp: 0, streak: 0, lastDay: '', iplus1Awarded: [] };

export function localDay(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function dayBefore(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return localDay(new Date(year, month - 1, date - 1));
}

/** Minerar uma palavra: +5 XP e a sequência de dias. */
export function onMined(stats: MinerStats, now: Date): MinerStats {
  const today = localDay(now);
  let streak = stats.streak;
  if (stats.lastDay !== today) {
    streak = stats.lastDay === dayBefore(today) ? streak + 1 : 1;
  }
  return { ...stats, xp: stats.xp + XP_MINE, streak, lastDay: today };
}

/** Sequência mostrada: zera se o último dia foi antes de ontem. */
export function currentStreak(stats: MinerStats, now: Date): number {
  const today = localDay(now);
  return stats.lastDay === today || stats.lastDay === dayBefore(today) ? stats.streak : 0;
}

/** Frase i+1 válida: +10 XP, uma vez por palavra. */
export function onIPlus1(stats: MinerStats, wordId: string): { stats: MinerStats; awarded: boolean } {
  if (stats.iplus1Awarded.includes(wordId)) {
    return { stats, awarded: false };
  }
  return {
    stats: { ...stats, xp: stats.xp + XP_IPLUS1, iplus1Awarded: [...stats.iplus1Awarded, wordId] },
    awarded: true,
  };
}

/** Troféu ganho ao passar de `before` para `after` palavras mineradas, se houver. */
export function trophyReached(before: number, after: number): (typeof TROPHIES)[number] | null {
  return TROPHIES.find((trophy) => before < trophy.count && after >= trophy.count) ?? null;
}

export function minerLevel(xp: number): number {
  return Math.floor(xp / 100) + 1;
}
