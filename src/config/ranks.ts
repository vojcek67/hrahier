import type { RankDef, RankInfo } from '../types';

export const RANKS: RankDef[] = [
  { id: 'curious', title: 'Zvedavec', minScore: 0, emoji: '🌱' },
  { id: 'explorer', title: 'Malý bádateľ', minScore: 500, emoji: '🧭' },
  { id: 'pupil', title: 'Šikovný žiak', minScore: 1500, emoji: '📘' },
  { id: 'master', title: 'Školský majster', minScore: 3500, emoji: '🎓' },
  { id: 'world', title: 'Majster sveta', minScore: 7000, emoji: '🌍' },
  { id: 'superstar', title: 'Superhviezda', minScore: 12000, emoji: '⭐' },
  { id: 'genius', title: 'Génius', minScore: 20000, emoji: '🏆' },
];

export function getRankInfo(totalScore: number): RankInfo {
  let current = RANKS[0];
  let next: RankDef | null = RANKS[1] ?? null;

  for (let i = 0; i < RANKS.length; i += 1) {
    if (totalScore >= RANKS[i].minScore) {
      current = RANKS[i];
      next = RANKS[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      current,
      next: null,
      progressPct: 100,
      pointsToNext: 0,
    };
  }

  const span = next.minScore - current.minScore;
  const gained = totalScore - current.minScore;
  const progressPct = Math.max(0, Math.min(100, Math.round((gained / span) * 100)));

  return {
    current,
    next,
    progressPct,
    pointsToNext: Math.max(0, next.minScore - totalScore),
  };
}
