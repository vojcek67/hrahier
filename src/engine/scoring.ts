export const BASE_POINTS = 90;
export const MAX_SPEED_BONUS = 10;
export const FULL_BONUS_SECONDS = 2;
export const ZERO_BONUS_SECONDS = 15;

export interface PointsBreakdown {
  basePoints: number;
  speedBonus: number;
  totalPoints: number;
}

export function calculateSpeedBonusRatio(elapsedSeconds: number): number {
  const t = Math.max(0, elapsedSeconds);
  if (t <= FULL_BONUS_SECONDS) return 1;
  if (t >= ZERO_BONUS_SECONDS) return 0;
  return 1 - (t - FULL_BONUS_SECONDS) / (ZERO_BONUS_SECONDS - FULL_BONUS_SECONDS);
}

export function calculateSpeedBonus(elapsedSeconds: number): number {
  return Math.round(MAX_SPEED_BONUS * calculateSpeedBonusRatio(elapsedSeconds));
}

export function calculateAnswerPoints(isCorrect: boolean, elapsedSeconds: number): PointsBreakdown {
  if (!isCorrect) {
    return { basePoints: 0, speedBonus: 0, totalPoints: 0 };
  }
  const speedBonus = calculateSpeedBonus(elapsedSeconds);
  return {
    basePoints: BASE_POINTS,
    speedBonus,
    totalPoints: BASE_POINTS + speedBonus,
  };
}

export function calculateStars(correctCount: number, totalCount: number): 0 | 1 | 2 | 3 {
  if (correctCount <= 0 || totalCount <= 0) return 0;
  const ratio = correctCount / totalCount;
  if (ratio >= 0.85) return 3;
  if (ratio >= 0.55) return 2;
  return 1;
}
