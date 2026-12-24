export type OptionIndex = 0 | 1 | 2 | 3;

export type GameTheme = 'amber' | 'sky' | 'emerald' | 'rose' | 'teal';

export interface QuestionMedia {
  type: 'flag';
  code: string;
  src: string;
  fallbackSrc: string;
  countryName: string;
}

export interface Question {
  id: string;
  category: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: OptionIndex;
  explanation: string;
  media?: QuestionMedia;
  flagCode?: string;
}

export interface FlagItem {
  code: string;
  name: string;
  continent: string;
  capital: string;
  fact: string;
}

export interface GameConfig {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  badgeText?: string;
  icon: 'school' | 'flags' | 'football' | 'star' | 'globe' | 'book';
  theme: GameTheme;
  dataUrl: string;
  dataType: 'questions' | 'flags';
  fixedRoundLength?: number;
  unlocksFlags?: boolean;
  categories?: Record<string, string>;
}

export interface GameStats {
  bestScore: number;
  roundsPlayed: number;
  totalCorrect: number;
  totalAnswered: number;
}

export interface UnlockedFlagInfo {
  count: number;
  firstUnlockedAt: string;
}

export interface PlayerSettings {
  roundLength: 10 | 15 | 20;
  muted: boolean;
}

export interface PlayerProgress {
  version: 1;
  playerName: string;
  totalScore: number;
  longestStreak: number;
  currentStreak: number;
  roundsPlayed: number;
  totalCorrect: number;
  totalAnswered: number;
  fastAnswers: number;
  perfectRounds: number;
  games: Record<string, GameStats>;
  recentQuestionIds: Record<string, string[]>;
  unlockedFlags: Record<string, UnlockedFlagInfo>;
  achievements: string[];
  settings: PlayerSettings;
}

export interface AnswerRecord {
  questionId: string;
  question: string;
  category: string;
  selectedIndex: OptionIndex;
  correctIndex: OptionIndex;
  isCorrect: boolean;
  elapsedSeconds: number;
  basePoints: number;
  speedBonus: number;
  totalPoints: number;
  explanation: string;
  flagCode?: string;
  newlyUnlockedFlag?: FlagItem;
}

export interface RoundState {
  game: GameConfig;
  questions: Question[];
  currentIndex: number;
  questionStartedAt: number;
  answers: AnswerRecord[];
  score: number;
  baseTotal: number;
  bonusTotal: number;
  roundStreak: number;
  maxRoundStreak: number;
  flagsByCode: Map<string, FlagItem>;
  knownUnlockedFlags: Set<string>;
}

export interface RoundSummary {
  game: GameConfig;
  score: number;
  maxPossibleScore: number;
  baseTotal: number;
  bonusTotal: number;
  correctCount: number;
  totalQuestions: number;
  stars: 0 | 1 | 2 | 3;
  maxRoundStreak: number;
  isNewBest: boolean;
  previousBest: number;
  newlyUnlockedFlags: FlagItem[];
  newlyEarnedAchievements: AchievementDef[];
}

export interface RankDef {
  id: string;
  title: string;
  minScore: number;
  emoji: string;
}

export interface RankInfo {
  current: RankDef;
  next: RankDef | null;
  progressPct: number;
  pointsToNext: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: 'medal' | 'flame' | 'flag' | 'globe' | 'trophy' | 'bolt' | 'star' | 'school' | 'football' | 'crown';
  color: 'amber' | 'sky' | 'emerald' | 'coral';
  check: (progress: PlayerProgress, lastSummary?: RoundSummary) => boolean;
}
