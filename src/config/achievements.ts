import type { AchievementDef, PlayerProgress, RoundSummary } from '../types';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_quiz',
    title: 'Prvý kvíz',
    description: 'Dokonči svoje prvé kvízové kolo.',
    icon: 'star',
    color: 'amber',
    check: (p) => p.roundsPlayed >= 1,
  },
  {
    id: 'streak_5',
    title: 'Horúca séria 5',
    description: 'Odpovedz správne na 5 otázok po sebe.',
    icon: 'flame',
    color: 'coral',
    check: (p) => p.longestStreak >= 5,
  },
  {
    id: 'streak_10',
    title: '10 správnych po sebe',
    description: 'Neuveriteľná séria 10 správnych odpovedí bez chyby!',
    icon: 'crown',
    color: 'amber',
    check: (p) => p.longestStreak >= 10,
  },
  {
    id: 'perfect_round',
    title: 'Bezchybný výkon',
    description: 'Zodpovedaj všetky otázky v jednom kole správne.',
    icon: 'trophy',
    color: 'emerald',
    check: (p) => p.perfectRounds >= 1,
  },
  {
    id: 'fast_brain',
    title: 'Blesková hlavička',
    description: 'Získaj plný rýchlostný bonus (+10 b) aspoň 10-krát.',
    icon: 'bolt',
    color: 'amber',
    check: (p) => p.fastAnswers >= 10,
  },
  {
    id: 'flags_10',
    title: 'Malý cestovateľ',
    description: 'Odomkni 10 vlajok do svojho Atlasu.',
    icon: 'flag',
    color: 'sky',
    check: (p) => Object.keys(p.unlockedFlags).length >= 10,
  },
  {
    id: 'flags_20',
    title: 'Zberateľ 20 vlajok',
    description: 'Odomkni 20 rôznych krajín v Atlase vlajok.',
    icon: 'flag',
    color: 'sky',
    check: (p) => Object.keys(p.unlockedFlags).length >= 20,
  },
  {
    id: 'flags_50',
    title: 'Svetobežník',
    description: 'Odomkni až 50 vlajok krajín sveta!',
    icon: 'globe',
    color: 'sky',
    check: (p) => Object.keys(p.unlockedFlags).length >= 50,
  },
  {
    id: 'school_star',
    title: 'Školská hviezda',
    description: 'Získaj spolu 30 správnych odpovedí v Školskom megakvíze.',
    icon: 'school',
    color: 'amber',
    check: (p) => (p.games.school?.totalCorrect ?? 0) >= 30,
  },
  {
    id: 'football_expert',
    title: 'Futbalový expert',
    description: 'Získaj spolu 30 správnych odpovedí vo Futbalovom kvíze.',
    icon: 'football',
    color: 'emerald',
    check: (p) => (p.games.football?.totalCorrect ?? 0) >= 30,
  },
  {
    id: 'all_rounder',
    title: 'Všestranný hráč',
    description: 'Odohraj aspoň jedno kolo v každej z 3 hier.',
    icon: 'medal',
    color: 'coral',
    check: (p) =>
      (p.games.school?.roundsPlayed ?? 0) >= 1 &&
      (p.games.flags?.roundsPlayed ?? 0) >= 1 &&
      (p.games.football?.roundsPlayed ?? 0) >= 1,
  },
  {
    id: 'champion_10',
    title: 'Vytrvalý šampión',
    description: 'Odohraj celkovo 10 kompletných kôl.',
    icon: 'crown',
    color: 'emerald',
    check: (p) => p.roundsPlayed >= 10,
  },
];

export function evaluateNewAchievements(
  progress: PlayerProgress,
  lastSummary?: RoundSummary,
): AchievementDef[] {
  const earnedSet = new Set(progress.achievements);
  const newlyEarned: AchievementDef[] = [];

  for (const def of ACHIEVEMENTS) {
    if (earnedSet.has(def.id)) continue;
    if (def.check(progress, lastSummary)) {
      newlyEarned.push(def);
    }
  }

  return newlyEarned;
}
