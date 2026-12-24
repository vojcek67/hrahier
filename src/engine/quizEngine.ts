import { evaluateNewAchievements } from '../config/achievements';
import type {
  AnswerRecord,
  FlagItem,
  GameConfig,
  OptionIndex,
  PlayerProgress,
  Question,
  RoundState,
  RoundSummary,
} from '../types';
import { adaptFlagsToQuestions } from './flagQuestionAdapter';
import { selectQuestions } from './questionSelector';
import { BASE_POINTS, MAX_SPEED_BONUS, calculateAnswerPoints, calculateStars } from './scoring';
import { recordRoundResult, saveProgress } from './storage';

export class QuizEngine {
  private readonly questionCache = new Map<string, Question[]>();
  private flagsCache: FlagItem[] | null = null;
  private readonly recentUpdateByRound = new WeakMap<RoundState, string[]>();

  public async loadFlags(dataUrl = './data/flags.json'): Promise<FlagItem[]> {
    if (this.flagsCache) return this.flagsCache;
    const response = await fetch(dataUrl);
    if (!response.ok) {
      throw new Error(`Nepodarilo sa načítať vlajky (${response.status})`);
    }
    const items = (await response.json()) as FlagItem[];
    this.flagsCache = items;
    return items;
  }

  public async loadGameQuestions(game: GameConfig): Promise<Question[]> {
    if (game.dataType === 'flags') {
      const flags = await this.loadFlags(game.dataUrl);
      return adaptFlagsToQuestions(flags);
    }
    const cached = this.questionCache.get(game.dataUrl);
    if (cached) return cached;

    const response = await fetch(game.dataUrl);
    if (!response.ok) {
      throw new Error(`Nepodarilo sa načítať otázky pre hru ${game.title} (${response.status})`);
    }
    const questions = (await response.json()) as Question[];
    this.questionCache.set(game.dataUrl, questions);
    return questions;
  }

  public async startRound(game: GameConfig, progress: PlayerProgress): Promise<RoundState> {
    const pool = await this.loadGameQuestions(game);
    const roundLength = game.fixedRoundLength ?? progress.settings.roundLength;
    const recentIds = progress.recentQuestionIds[game.id] ?? [];

    const { selected, updatedRecentIds } = selectQuestions(pool, roundLength, recentIds, {
      shuffleOptions: game.dataType !== 'flags',
      balanceCategories: game.dataType !== 'flags',
    });

    const flagsByCode = new Map<string, FlagItem>();
    if (game.unlocksFlags) {
      const flags = await this.loadFlags(game.dataUrl);
      for (const f of flags) flagsByCode.set(f.code, f);
    }

    const round: RoundState = {
      game,
      questions: selected,
      currentIndex: 0,
      questionStartedAt: performance.now(),
      answers: [],
      score: 0,
      baseTotal: 0,
      bonusTotal: 0,
      roundStreak: progress.currentStreak,
      maxRoundStreak: 0,
      flagsByCode,
      knownUnlockedFlags: new Set(Object.keys(progress.unlockedFlags)),
    };

    this.recentUpdateByRound.set(round, updatedRecentIds);
    return round;
  }

  public submitAnswer(
    round: RoundState,
    optionIndex: OptionIndex,
    elapsedSeconds: number,
    progress?: PlayerProgress,
  ): AnswerRecord {
    const question = round.questions[round.currentIndex];
    const isCorrect = optionIndex === question.correctIndex;
    const breakdown = calculateAnswerPoints(isCorrect, elapsedSeconds);

    let newlyUnlockedFlag: FlagItem | undefined;
    if (isCorrect && round.game.unlocksFlags && question.flagCode) {
      const code = question.flagCode.toLowerCase();
      if (!round.knownUnlockedFlags.has(code)) {
        round.knownUnlockedFlags.add(code);
        newlyUnlockedFlag = round.flagsByCode.get(code);
      }
      // Persist immediately so mid-round exit keeps the discovered flag in Atlas
      if (progress) {
        const existing = progress.unlockedFlags[code];
        if (existing) {
          existing.count += 1;
        } else {
          progress.unlockedFlags[code] = {
            count: 1,
            firstUnlockedAt: new Date().toISOString(),
          };
        }
        saveProgress(progress);
      }
    }

    if (isCorrect) {
      round.roundStreak += 1;
      round.maxRoundStreak = Math.max(round.maxRoundStreak, round.roundStreak);
    } else {
      round.roundStreak = 0;
    }

    round.score += breakdown.totalPoints;
    round.baseTotal += breakdown.basePoints;
    round.bonusTotal += breakdown.speedBonus;

    const record: AnswerRecord = {
      questionId: question.id,
      question: question.question,
      category: question.category,
      selectedIndex: optionIndex,
      correctIndex: question.correctIndex,
      isCorrect,
      elapsedSeconds,
      basePoints: breakdown.basePoints,
      speedBonus: breakdown.speedBonus,
      totalPoints: breakdown.totalPoints,
      explanation: question.explanation,
      flagCode: question.flagCode,
      newlyUnlockedFlag,
    };

    round.answers.push(record);
    return record;
  }

  public advanceQuestion(round: RoundState): boolean {
    if (round.currentIndex + 1 >= round.questions.length) {
      return false;
    }
    round.currentIndex += 1;
    round.questionStartedAt = performance.now();
    return true;
  }

  public finishRound(
    round: RoundState,
    progress: PlayerProgress,
    flagsAlreadyPersisted = false,
  ): RoundSummary {
    const totalQuestions = round.questions.length;
    const correctCount = round.answers.filter((a) => a.isCorrect).length;
    const fastAnswersInRound = round.answers.filter(
      (a) => a.isCorrect && a.speedBonus === MAX_SPEED_BONUS,
    ).length;
    const correctFlagCodes = flagsAlreadyPersisted
      ? []
      : round.answers.filter((a) => a.isCorrect && a.flagCode).map((a) => a.flagCode!);
    const newlyUnlockedFlags = round.answers
      .map((a) => a.newlyUnlockedFlag)
      .filter((f): f is FlagItem => Boolean(f));

    const stars = calculateStars(correctCount, totalQuestions);
    const updatedRecentIds =
      this.recentUpdateByRound.get(round) ?? progress.recentQuestionIds[round.game.id] ?? [];

    const draftSummary: Omit<RoundSummary, 'isNewBest' | 'previousBest' | 'newlyEarnedAchievements'> = {
      game: round.game,
      score: round.score,
      maxPossibleScore: totalQuestions * (BASE_POINTS + MAX_SPEED_BONUS),
      baseTotal: round.baseTotal,
      bonusTotal: round.bonusTotal,
      correctCount,
      totalQuestions,
      stars,
      maxRoundStreak: round.maxRoundStreak,
      newlyUnlockedFlags,
    };

    const { previousBest, isNewBest } = recordRoundResult(
      progress,
      draftSummary,
      fastAnswersInRound,
      updatedRecentIds,
      round.roundStreak,
      correctFlagCodes,
    );

    const summary: RoundSummary = {
      ...draftSummary,
      previousBest,
      isNewBest,
      newlyEarnedAchievements: [],
    };

    const newlyEarned = evaluateNewAchievements(progress, summary);
    summary.newlyEarnedAchievements = newlyEarned;
    for (const ach of newlyEarned) {
      progress.achievements.push(ach.id);
    }

    saveProgress(progress);
    return summary;
  }
}
