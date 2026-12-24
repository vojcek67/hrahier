import { getCategoryLabel } from '../config/games';
import {
  BASE_POINTS,
  MAX_SPEED_BONUS,
  calculateSpeedBonus,
  calculateSpeedBonusRatio,
} from '../engine/scoring';
import type { AnswerRecord, OptionIndex, RoundState } from '../types';
import { escapeHtml, formatNumber, skPlural } from '../utils/slovak';
import { ICONS } from './icons';

const LETTERS = ['A', 'B', 'C', 'D'] as const;

export interface QuizViewCallbacks {
  onAnswer: (optionIndex: OptionIndex, elapsedSeconds: number) => AnswerRecord;
  onNext: () => void;
  onAbort: () => void;
}

export interface QuizViewHandle {
  element: HTMLElement;
  cleanup: () => void;
}

export function renderQuizView(
  round: RoundState,
  callbacks: QuizViewCallbacks,
): QuizViewHandle {
  const question = round.questions[round.currentIndex];
  const total = round.questions.length;
  const currentNum = round.currentIndex + 1;
  const progressPct = Math.round(((currentNum - 1) / total) * 100);
  const categoryLabel = getCategoryLabel(round.game, question.category);

  const section = document.createElement('main');
  section.className = `view view-quiz theme-${escapeHtml(round.game.theme)}`;

  const mediaHtml =
    question.media?.type === 'flag'
      ? `
      <div class="flag-stage">
        <div class="flag-frame">
          <img
            id="quiz-flag-img"
            class="flag-image"
            src="${escapeHtml(question.media.src)}"
            alt="Vlajka krajiny"
            loading="eager"
            decoding="async"
          />
          <div id="quiz-flag-fallback" class="flag-offline-fallback" hidden>
            <span class="flag-fallback-icon">${ICONS.globe}</span>
            <span>Obrázok vlajky sa nepodarilo načítať. Skontroluj pripojenie.</span>
          </div>
        </div>
      </div>
    `
      : '';

  const optionsHtml = question.options
    .map(
      (opt, idx) => `
      <button
        id="option-btn-${idx}"
        class="option-btn"
        type="button"
        data-option-index="${idx}"
      >
        <span class="option-letter">${LETTERS[idx]}</span>
        <span class="option-text">${escapeHtml(opt)}</span>
        <span class="option-state" aria-hidden="true"></span>
      </button>
    `,
    )
    .join('');

  section.innerHTML = `
    <div class="quiz-topbar">
      <div class="quiz-progress-block">
        <div class="quiz-progress-labels">
          <span class="quiz-counter">Otázka <strong>${currentNum}</strong> / ${total}</span>
          <span class="quiz-game-tag">${escapeHtml(round.game.title)}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill fill-${escapeHtml(round.game.theme)}" style="width: ${progressPct}%"></div>
        </div>
      </div>
      <div class="quiz-live-stats">
        <div class="live-chip chip-score" aria-label="Body v tomto kole">
          ${ICONS.star}
          <span id="live-round-score">${formatNumber(round.score)} b</span>
        </div>
        <div class="live-chip chip-streak ${round.roundStreak > 0 ? 'is-active' : ''}" aria-label="Séria správnych odpovedí">
          ${ICONS.flame}
          <span id="live-round-streak">${round.roundStreak}</span>
        </div>
      </div>
    </div>

    <div class="speed-bonus-panel" aria-live="off">
      <div class="speed-bonus-head">
        <span class="speed-bonus-icon" aria-hidden="true">${ICONS.bolt}</span>
        <span id="speed-bonus-text" class="speed-bonus-text">
          Rýchlostný bonus: <strong>+${MAX_SPEED_BONUS} b</strong> · základ ${BASE_POINTS} b zostáva vždy
        </span>
      </div>
      <div class="speed-bar-track">
        <div id="speed-bar-fill" class="speed-bar-fill" style="width: 100%"></div>
      </div>
    </div>

    <article class="question-card">
      <div class="question-meta">
        <span class="category-chip">${escapeHtml(categoryLabel)}</span>
      </div>
      <h1 class="question-text">${escapeHtml(question.question)}</h1>
      ${mediaHtml}
      <div class="options-grid" role="group" aria-label="Možnosti odpovede">
        ${optionsHtml}
      </div>
      <div id="feedback-box" class="feedback-box" hidden aria-live="polite"></div>
    </article>
  `;

  // Graceful image fallback (SVG -> PNG -> friendly message)
  const flagImg = section.querySelector<HTMLImageElement>('#quiz-flag-img');
  const flagFallback = section.querySelector<HTMLElement>('#quiz-flag-fallback');
  if (flagImg && question.media) {
    let triedPng = false;
    flagImg.addEventListener('error', () => {
      if (!triedPng && question.media) {
        triedPng = true;
        flagImg.src = question.media.fallbackSrc;
      } else {
        flagImg.hidden = true;
        if (flagFallback) flagFallback.hidden = false;
      }
    });
  }

  let answered = false;
  let timerId: number | null = null;

  const speedText = section.querySelector<HTMLElement>('#speed-bonus-text');
  const speedFill = section.querySelector<HTMLElement>('#speed-bar-fill');
  const liveScore = section.querySelector<HTMLElement>('#live-round-score');
  const liveStreak = section.querySelector<HTMLElement>('#live-round-streak');
  const streakChip = section.querySelector<HTMLElement>('.chip-streak');
  const feedbackBox = section.querySelector<HTMLElement>('#feedback-box');
  const optionButtons = Array.from(section.querySelectorAll<HTMLButtonElement>('.option-btn'));

  const updateSpeedIndicator = () => {
    if (answered) return;
    const elapsed = Math.max(0, (performance.now() - round.questionStartedAt) / 1000);
    const bonus = calculateSpeedBonus(elapsed);
    const ratio = calculateSpeedBonusRatio(elapsed);

    if (speedFill) {
      speedFill.style.width = `${Math.round(ratio * 100)}%`;
      speedFill.classList.toggle('is-calm', bonus === 0);
    }
    if (speedText) {
      if (bonus > 0) {
        speedText.innerHTML = `Rýchlostný bonus: <strong>+${bonus} b</strong> · základ ${BASE_POINTS} b zostáva vždy`;
      } else {
        speedText.innerHTML = `Premýšľaj v pokoji – za správnu odpoveď máš stále plných <strong>+${BASE_POINTS} b</strong>!`;
      }
    }
  };

  timerId = window.setInterval(updateSpeedIndicator, 150);

  const stopTimer = () => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  };

  const handleSelect = (optionIndex: OptionIndex) => {
    if (answered) return;
    answered = true;
    stopTimer();

    const elapsedSeconds = Math.max(0, (performance.now() - round.questionStartedAt) / 1000);
    const record = callbacks.onAnswer(optionIndex, elapsedSeconds);

    optionButtons.forEach((btn, idx) => {
      btn.disabled = true;
      const stateEl = btn.querySelector<HTMLElement>('.option-state');
      if (idx === record.correctIndex) {
        btn.classList.add('is-correct');
        if (stateEl) stateEl.innerHTML = ICONS.check;
      } else if (idx === optionIndex && !record.isCorrect) {
        btn.classList.add('is-wrong');
        if (stateEl) stateEl.innerHTML = ICONS.cross;
      } else {
        btn.classList.add('is-dimmed');
      }
    });

    if (liveScore) liveScore.textContent = `${formatNumber(round.score)} b`;
    if (liveStreak) liveStreak.textContent = String(round.roundStreak);
    if (streakChip) streakChip.classList.toggle('is-active', round.roundStreak > 0);

    if (feedbackBox) {
      const isLast = currentNum >= total;
      const flagToast = record.newlyUnlockedFlag
        ? `<div class="flag-unlock-toast">
             <span class="toast-emoji" aria-hidden="true">🎉</span>
             <span><strong>Nová vlajka v zbierke!</strong> Odomkol si krajinu <strong>${escapeHtml(record.newlyUnlockedFlag.name)}</strong> v Atlase vlajok!</span>
           </div>`
        : '';

      const pointsDetail = record.isCorrect
        ? `<div class="points-pill is-correct">
             +${record.basePoints} základ ${record.speedBonus > 0 ? `+ ${record.speedBonus} rýchlosť` : ''} = <strong>+${skPlural(record.totalPoints, 'bod', 'body', 'bodov')}</strong>
           </div>`
        : `<div class="points-pill is-wrong">Nevadí, nabudúce to určite vyjde!</div>`;

      feedbackBox.hidden = false;
      feedbackBox.className = `feedback-box ${record.isCorrect ? 'is-correct' : 'is-wrong'}`;
      feedbackBox.innerHTML = `
        <div class="feedback-content">
          <div class="feedback-header">
            <strong class="feedback-title">${record.isCorrect ? 'Výborne, správna odpoveď!' : 'Skoro! Toto je správne:'}</strong>
            ${pointsDetail}
          </div>
          ${flagToast}
          <p class="feedback-explanation">${escapeHtml(record.explanation)}</p>
        </div>
        <button id="btn-next-question" class="primary-btn" type="button">
          ${isLast ? 'Zobraziť výsledok 🏆' : 'Ďalej →'}
        </button>
      `;

      const nextBtn = feedbackBox.querySelector<HTMLButtonElement>('#btn-next-question');
      nextBtn?.addEventListener('click', callbacks.onNext);
      nextBtn?.focus({ preventScroll: true });
    }
  };

  optionButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => handleSelect(idx as OptionIndex));
  });

  const onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    if (document.querySelector('.modal-backdrop')) return;

    if (!answered) {
      const keyMap: Record<string, OptionIndex> = {
        '1': 0, a: 0, A: 0,
        '2': 1, b: 1, B: 1,
        '3': 2, c: 2, C: 2,
        '4': 3, d: 3, D: 3,
      };
      if (e.key in keyMap) {
        e.preventDefault();
        handleSelect(keyMap[e.key]);
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (target?.id !== 'btn-next-question') {
        e.preventDefault();
        callbacks.onNext();
      }
    }
  };

  window.addEventListener('keydown', onKeyDown);

  return {
    element: section,
    cleanup: () => {
      stopTimer();
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
