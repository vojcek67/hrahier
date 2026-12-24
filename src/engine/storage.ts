import type { GameStats, PlayerProgress, RoundSummary, UnlockedFlagInfo } from '../types';

export const STORAGE_KEY = 'hrahier_progress_v1';
const EXPORT_PREFIX = 'HRAHIER1:';

let memoryFallback: string | null = null;

export function createDefaultProgress(): PlayerProgress {
  return {
    version: 1,
    playerName: 'Malý génius',
    totalScore: 0,
    longestStreak: 0,
    currentStreak: 0,
    roundsPlayed: 0,
    totalCorrect: 0,
    totalAnswered: 0,
    fastAnswers: 0,
    perfectRounds: 0,
    games: {},
    recentQuestionIds: {},
    unlockedFlags: {},
    achievements: [],
    settings: {
      roundLength: 10,
      muted: false,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toNonNegInt(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}

export function sanitizeProgress(raw: unknown): PlayerProgress {
  const base = createDefaultProgress();
  if (!isRecord(raw)) return base;

  const games: Record<string, GameStats> = {};
  if (isRecord(raw.games)) {
    for (const [key, val] of Object.entries(raw.games)) {
      if (!isRecord(val)) continue;
      games[key] = {
        bestScore: toNonNegInt(val.bestScore),
        roundsPlayed: toNonNegInt(val.roundsPlayed),
        totalCorrect: toNonNegInt(val.totalCorrect),
        totalAnswered: toNonNegInt(val.totalAnswered),
      };
    }
  }

  const recentQuestionIds: Record<string, string[]> = {};
  if (isRecord(raw.recentQuestionIds)) {
    for (const [key, val] of Object.entries(raw.recentQuestionIds)) {
      if (Array.isArray(val)) {
        recentQuestionIds[key] = val.filter((id): id is string => typeof id === 'string').slice(-350);
      }
    }
  }

  const unlockedFlags: Record<string, UnlockedFlagInfo> = {};
  if (isRecord(raw.unlockedFlags)) {
    for (const [code, val] of Object.entries(raw.unlockedFlags)) {
      if (!/^[a-z]{2}$/i.test(code) || !isRecord(val)) continue;
      unlockedFlags[code.toLowerCase()] = {
        count: Math.max(1, toNonNegInt(val.count, 1)),
        firstUnlockedAt:
          typeof val.firstUnlockedAt === 'string'
            ? val.firstUnlockedAt
            : new Date().toISOString(),
      };
    }
  }

  const roundLenRaw = isRecord(raw.settings) ? Number(raw.settings.roundLength) : 10;
  const roundLength: 10 | 15 | 20 =
    roundLenRaw === 15 ? 15 : roundLenRaw === 20 ? 20 : 10;
  const muted = isRecord(raw.settings) ? Boolean(raw.settings.muted) : false;

  const rawName = typeof raw.playerName === 'string' ? raw.playerName.trim() : '';
  const playerName = rawName.length > 0 ? rawName.slice(0, 24) : base.playerName;

  const achievements = Array.isArray(raw.achievements)
    ? [...new Set(raw.achievements.filter((id): id is string => typeof id === 'string'))]
    : [];

  return {
    version: 1,
    playerName,
    totalScore: toNonNegInt(raw.totalScore),
    longestStreak: toNonNegInt(raw.longestStreak),
    currentStreak: toNonNegInt(raw.currentStreak),
    roundsPlayed: toNonNegInt(raw.roundsPlayed),
    totalCorrect: toNonNegInt(raw.totalCorrect),
    totalAnswered: toNonNegInt(raw.totalAnswered),
    fastAnswers: toNonNegInt(raw.fastAnswers),
    perfectRounds: toNonNegInt(raw.perfectRounds),
    games,
    recentQuestionIds,
    unlockedFlags,
    achievements,
    settings: {
      roundLength,
      muted,
    },
  };
}

export function loadProgress(): PlayerProgress {
  try {
    const raw =
      typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return createDefaultProgress();
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    if (memoryFallback) {
      try {
        return sanitizeProgress(JSON.parse(memoryFallback));
      } catch {
        return createDefaultProgress();
      }
    }
    return createDefaultProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  const serialized = JSON.stringify(progress);
  memoryFallback = serialized;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, serialized);
    }
  } catch {
    // Fallback already stored in memory
  }
}

export function resetProgress(): PlayerProgress {
  const fresh = createDefaultProgress();
  saveProgress(fresh);
  return fresh;
}

export function recordRoundResult(
  progress: PlayerProgress,
  summary: Omit<RoundSummary, 'isNewBest' | 'previousBest' | 'newlyEarnedAchievements'>,
  fastAnswersInRound: number,
  updatedRecentIds: string[],
  finalStreak: number,
  correctFlagCodes: string[],
): { previousBest: number; isNewBest: boolean } {
  const gameId = summary.game.id;
  const existingGame: GameStats = progress.games[gameId] ?? {
    bestScore: 0,
    roundsPlayed: 0,
    totalCorrect: 0,
    totalAnswered: 0,
  };

  const previousBest = existingGame.bestScore;
  const isNewBest = summary.score > previousBest;

  progress.totalScore += summary.score;
  progress.roundsPlayed += 1;
  progress.totalCorrect += summary.correctCount;
  progress.totalAnswered += summary.totalQuestions;
  progress.fastAnswers += fastAnswersInRound;
  if (summary.correctCount === summary.totalQuestions && summary.totalQuestions > 0) {
    progress.perfectRounds += 1;
  }
  progress.currentStreak = finalStreak;
  progress.longestStreak = Math.max(progress.longestStreak, summary.maxRoundStreak, finalStreak);

  progress.games[gameId] = {
    bestScore: isNewBest ? summary.score : previousBest,
    roundsPlayed: existingGame.roundsPlayed + 1,
    totalCorrect: existingGame.totalCorrect + summary.correctCount,
    totalAnswered: existingGame.totalAnswered + summary.totalQuestions,
  };

  progress.recentQuestionIds[gameId] = updatedRecentIds;

  const nowIso = new Date().toISOString();
  for (const code of correctFlagCodes) {
    const key = code.toLowerCase();
    const prev = progress.unlockedFlags[key];
    if (prev) {
      prev.count += 1;
    } else {
      progress.unlockedFlags[key] = {
        count: 1,
        firstUnlockedAt: nowIso,
      };
    }
  }

  return { previousBest, isNewBest };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function exportProgressCode(progress: PlayerProgress): string {
  const json = JSON.stringify(progress);
  const bytes = new TextEncoder().encode(json);
  return `${EXPORT_PREFIX}${bytesToBase64(bytes)}`;
}

export function importProgressCode(
  code: string,
): { ok: true; progress: PlayerProgress } | { ok: false; error: string } {
  const trimmed = code.trim();
  if (!trimmed) {
    return { ok: false, error: 'Najprv vlož kód s uloženým postupom.' };
  }
  if (!trimmed.startsWith(EXPORT_PREFIX)) {
    return { ok: false, error: 'Neplatný kód – musí začínať textom HRAHIER1:' };
  }
  try {
    const payload = trimmed.slice(EXPORT_PREFIX.length);
    const bytes = base64ToBytes(payload);
    const json = new TextDecoder().decode(bytes);
    const parsed: unknown = JSON.parse(json);
    if (!isRecord(parsed) || parsed.version !== 1) {
      return { ok: false, error: 'Tento kód neobsahuje platný postup HraHier.' };
    }
    const sanitized = sanitizeProgress(parsed);
    saveProgress(sanitized);
    return { ok: true, progress: sanitized };
  } catch {
    return { ok: false, error: 'Kód sa nepodarilo prečítať. Skontroluj, či je skopírovaný celý.' };
  }
}
