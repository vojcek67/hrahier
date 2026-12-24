import './styles/main.css';
import { getGameById } from './config/games';
import { SoundEngine } from './engine/audio';
import { launchConfetti } from './engine/confetti';
import { QuizEngine } from './engine/quizEngine';
import { loadProgress, resetProgress, saveProgress } from './engine/storage';
import type { FlagItem, GameConfig, OptionIndex, PlayerProgress, RoundState, RoundSummary } from './types';
import { renderAtlasView } from './ui/atlasView';
import { renderHeader } from './ui/header';
import { renderMenuView } from './ui/menuView';
import { renderQuizView } from './ui/quizView';
import { openSettingsModal } from './ui/settingsModal';
import { renderSummaryView } from './ui/summaryView';

type ViewMode = 'menu' | 'quiz' | 'summary' | 'atlas';

const root = document.getElementById('app')!;
const engine = new QuizEngine();
let progress: PlayerProgress = loadProgress();
const sound = new SoundEngine(progress.settings.muted);

let currentView: ViewMode = 'menu';
let currentRound: RoundState | null = null;
let lastSummary: RoundSummary | null = null;
let cachedFlags: FlagItem[] = [];
let activeQuizCleanup: (() => void) | null = null;

function clearActiveQuizListeners(): void {
  if (activeQuizCleanup) {
    activeQuizCleanup();
    activeQuizCleanup = null;
  }
}

function renderShell(content: HTMLElement, showBack: boolean): void {
  root.innerHTML = '';
  const header = renderHeader(progress, showBack, {
    onHome: () => {
      sound.playTap();
      if (currentView === 'quiz' && currentRound && currentRound.answers.length > 0 && currentRound.currentIndex < currentRound.questions.length) {
        goToMenu();
        return;
      }
      goToMenu();
    },
    onToggleSound: () => {
      const nextMuted = !progress.settings.muted;
      progress.settings.muted = nextMuted;
      sound.setMuted(nextMuted);
      saveProgress(progress);
      if (!nextMuted) sound.playTap();
      rerenderHeaderOnly();
    },
    onOpenSettings: () => {
      sound.playTap();
      openSettingsModal(progress, {
        onSaveName: (name) => {
          progress.playerName = name;
          saveProgress(progress);
          refreshCurrentView();
        },
        onChangeRoundLength: (len) => {
          progress.settings.roundLength = len;
          saveProgress(progress);
          if (currentView === 'menu') refreshCurrentView();
        },
        onImportProgress: (imported) => {
          progress = imported;
          sound.setMuted(progress.settings.muted);
          goToMenu();
        },
        onResetProgress: () => {
          progress = resetProgress();
          sound.setMuted(progress.settings.muted);
          goToMenu();
        },
        onClose: () => {
          // Keep current view state
        },
      });
    },
  });

  root.appendChild(header);
  root.appendChild(content);
}

function rerenderHeaderOnly(): void {
  const oldHeader = root.querySelector('.app-header');
  if (!oldHeader) return;
  const newHeader = renderHeader(progress, currentView !== 'menu', {
    onHome: () => {
      sound.playTap();
      goToMenu();
    },
    onToggleSound: () => {
      const nextMuted = !progress.settings.muted;
      progress.settings.muted = nextMuted;
      sound.setMuted(nextMuted);
      saveProgress(progress);
      if (!nextMuted) sound.playTap();
      rerenderHeaderOnly();
    },
    onOpenSettings: () => {
      sound.playTap();
      openSettingsModal(progress, {
        onSaveName: (name) => {
          progress.playerName = name;
          saveProgress(progress);
          refreshCurrentView();
        },
        onChangeRoundLength: (len) => {
          progress.settings.roundLength = len;
          saveProgress(progress);
          if (currentView === 'menu') refreshCurrentView();
        },
        onImportProgress: (imported) => {
          progress = imported;
          sound.setMuted(progress.settings.muted);
          goToMenu();
        },
        onResetProgress: () => {
          progress = resetProgress();
          sound.setMuted(progress.settings.muted);
          goToMenu();
        },
        onClose: () => {},
      });
    },
  });
  oldHeader.replaceWith(newHeader);
}

function renderLoading(message: string): void {
  const el = document.createElement('main');
  el.className = 'view view-loading';
  el.innerHTML = `
    <div class="loading-card">
      <div class="loading-spinner" aria-hidden="true"></div>
      <p>${message}</p>
    </div>
  `;
  renderShell(el, true);
}

function renderError(message: string): void {
  const el = document.createElement('main');
  el.className = 'view view-loading';
  el.innerHTML = `
    <div class="loading-card">
      <p class="error-text">${message}</p>
      <button id="btn-error-home" class="primary-btn" type="button">Späť do menu</button>
    </div>
  `;
  el.querySelector('#btn-error-home')?.addEventListener('click', () => goToMenu());
  renderShell(el, true);
}

function refreshCurrentView(): void {
  if (currentView === 'menu') {
    goToMenu();
  } else if (currentView === 'atlas') {
    void goToAtlas();
  } else {
    rerenderHeaderOnly();
  }
}

function goToMenu(): void {
  clearActiveQuizListeners();
  currentView = 'menu';
  currentRound = null;
  const totalFlagsCount = cachedFlags.length > 0 ? cachedFlags.length : 195;
  const menu = renderMenuView(progress, totalFlagsCount, {
    onStartGame: (game) => {
      sound.playTap();
      void startGame(game);
    },
    onOpenAtlas: () => {
      sound.playTap();
      void goToAtlas();
    },
    onOpenSettings: () => {
      document.getElementById('btn-settings')?.click();
    },
  });
  renderShell(menu, false);
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

async function startGame(game: GameConfig): Promise<void> {
  clearActiveQuizListeners();
  renderLoading(`Pripravujem ${game.title}...`);

  try {
    currentRound = await engine.startRound(game, progress);
    currentView = 'quiz';
    showCurrentQuestion();
  } catch (err) {
    console.error(err);
    renderError('Nepodarilo sa načítať dáta hry. Skontroluj pripojenie a skús to znova.');
  }
}

function showCurrentQuestion(): void {
  if (!currentRound) {
    goToMenu();
    return;
  }
  clearActiveQuizListeners();
  const round = currentRound;

  const handle = renderQuizView(round, {
    onAnswer: (optionIndex: OptionIndex, elapsedSeconds: number) => {
      const record = engine.submitAnswer(round, optionIndex, elapsedSeconds, progress);
      if (record.newlyUnlockedFlag) {
        sound.playFlagUnlock();
      } else if (record.isCorrect) {
        sound.playCorrect();
      } else {
        sound.playWrong();
      }
      return record;
    },
    onNext: () => {
      sound.playTap();
      const hasMore = engine.advanceQuestion(round);
      if (hasMore) {
        showCurrentQuestion();
      } else {
        finishCurrentRound(round);
      }
    },
    onAbort: () => goToMenu(),
  });

  activeQuizCleanup = handle.cleanup;
  renderShell(handle.element, true);
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

function finishCurrentRound(round: RoundState): void {
  clearActiveQuizListeners();
  const summary = engine.finishRound(round, progress, true);
  lastSummary = summary;
  currentView = 'summary';

  sound.playRoundComplete(summary.stars);
  if (summary.stars >= 2 || summary.isNewBest) {
    launchConfetti();
  }

  const summaryEl = renderSummaryView(summary, {
    onPlayAgain: () => {
      sound.playTap();
      void startGame(summary.game);
    },
    onOpenAtlas: () => {
      sound.playTap();
      void goToAtlas();
    },
    onBackToMenu: () => {
      sound.playTap();
      goToMenu();
    },
  });

  renderShell(summaryEl, true);
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

async function goToAtlas(): Promise<void> {
  clearActiveQuizListeners();
  currentView = 'atlas';
  renderLoading('Otváram Môj atlas vlajok...');

  try {
    if (cachedFlags.length === 0) {
      const flagsGame = getGameById('flags');
      cachedFlags = await engine.loadFlags(flagsGame?.dataUrl ?? './data/flags.json');
    }
    const atlasEl = renderAtlasView(cachedFlags, progress, {
      onPlayFlags: () => {
        sound.playTap();
        const flagsGame = getGameById('flags');
        if (flagsGame) void startGame(flagsGame);
      },
    });
    renderShell(atlasEl, true);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  } catch (err) {
    console.error(err);
    renderError('Nepodarilo sa načítať Atlas vlajok.');
  }
}

async function bootstrap(): Promise<void> {
  // Show menu immediately, then fetch exact flag count in background
  goToMenu();
  try {
    const flagsGame = getGameById('flags');
    cachedFlags = await engine.loadFlags(flagsGame?.dataUrl ?? './data/flags.json');
    if (
      currentView === 'menu' &&
      !lastSummary &&
      cachedFlags.length !== 195 &&
      !document.querySelector('.modal-backdrop')
    ) {
      goToMenu();
    }
  } catch {
    // Fallback count 195 stays displayed until user opens Atlas
  }
}

void bootstrap();
