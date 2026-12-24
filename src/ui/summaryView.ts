import { getFlagPngFallbackUrl, getFlagSvgUrl } from '../engine/flagQuestionAdapter';
import type { RoundSummary } from '../types';
import { escapeHtml, formatNumber, skPlural } from '../utils/slovak';
import { ICONS, getAchievementIcon } from './icons';

export interface SummaryCallbacks {
  onPlayAgain: () => void;
  onOpenAtlas: () => void;
  onBackToMenu: () => void;
}

export function renderSummaryView(
  summary: RoundSummary,
  callbacks: SummaryCallbacks,
): HTMLElement {
  const section = document.createElement('main');
  section.className = 'view view-summary';

  const accuracy = Math.round((summary.correctCount / Math.max(summary.totalQuestions, 1)) * 100);
  const headline =
    summary.stars === 3
      ? 'Úžasná práca, šampión!'
      : summary.stars === 2
        ? 'Skvelý výsledok, ide ti to super!'
        : summary.stars === 1
          ? 'Dobrý štart! Každé kolo ťa posúva ďalej.'
          : 'Nevadí! Skús ďalšie kolo v pokoji znova.';

  const starsHtml = [0, 1, 2]
    .map(
      (i) =>
        `<span class="summary-star ${i < summary.stars ? 'is-earned' : 'is-empty'}" style="animation-delay: ${i * 140}ms">${ICONS.star}</span>`,
    )
    .join('');

  const newFlagsHtml =
    summary.newlyUnlockedFlags.length > 0
      ? `
      <section class="summary-highlight-card">
        <h2>Nové vlajky v Atlase (${summary.newlyUnlockedFlags.length})</h2>
        <div class="unlocked-strip">
          ${summary.newlyUnlockedFlags
            .map(
              (f) => `
              <div class="unlocked-mini">
                <img
                  src="${escapeHtml(getFlagSvgUrl(f.code))}"
                  data-fallback="${escapeHtml(getFlagPngFallbackUrl(f.code))}"
                  alt="Vlajka ${escapeHtml(f.name)}"
                />
                <span>${escapeHtml(f.name)}</span>
              </div>
            `,
            )
            .join('')}
        </div>
      </section>
    `
      : '';

  const newBadgesHtml =
    summary.newlyEarnedAchievements.length > 0
      ? `
      <section class="summary-highlight-card is-badges">
        <h2>Získal si nové odznaky! 🎉</h2>
        <div class="summary-badges-row">
          ${summary.newlyEarnedAchievements
            .map(
              (ach) => `
              <div class="badge-tile is-unlocked color-${ach.color}">
                <div class="badge-icon">${getAchievementIcon(ach.icon)}</div>
                <div class="badge-info">
                  <strong>${escapeHtml(ach.title)}</strong>
                  <span>${escapeHtml(ach.description)}</span>
                </div>
              </div>
            `,
            )
            .join('')}
        </div>
      </section>
    `
      : '';

  section.innerHTML = `
    <section class="summary-card">
      <div class="summary-game-label">${escapeHtml(summary.game.title)}</div>
      <div class="summary-stars" aria-label="Získané hviezdičky: ${summary.stars} z 3">
        ${starsHtml}
      </div>
      <h1 class="summary-title">${headline}</h1>
      ${summary.isNewBest ? `<div class="record-banner">🏆 Nový osobný rekord!</div>` : ''}

      <div class="summary-metrics">
        <div class="metric-box">
          <span class="metric-label">Správne odpovede</span>
          <strong class="metric-value">${summary.correctCount} / ${summary.totalQuestions}</strong>
          <span class="metric-sub">${accuracy} % úspešnosť</span>
        </div>
        <div class="metric-box is-primary">
          <span class="metric-label">Body v kole</span>
          <strong class="metric-value">${formatNumber(summary.score)} b</strong>
          <span class="metric-sub">${summary.baseTotal} základ + ${summary.bonusTotal} rýchlosť</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">Najdlhšia séria</span>
          <strong class="metric-value">${skPlural(summary.maxRoundStreak, 'odpoveď', 'odpovede', 'odpovedí')}</strong>
          <span class="metric-sub">v tomto kole</span>
        </div>
      </div>

      ${newFlagsHtml}
      ${newBadgesHtml}

      <div class="summary-actions">
        <button id="btn-play-again" class="primary-btn" type="button">Hrať znova</button>
        ${
          summary.game.unlocksFlags
            ? `<button id="btn-open-atlas" class="secondary-btn" type="button">Pozrieť Atlas vlajok</button>`
            : ''
        }
        <button id="btn-back-menu" class="ghost-btn" type="button">Späť do menu</button>
      </div>
    </section>
  `;

  section.querySelectorAll<HTMLImageElement>('img[data-fallback]').forEach((img) => {
    img.addEventListener('error', () => {
      const fb = img.dataset.fallback;
      if (fb && img.src !== fb) img.src = fb;
    }, { once: true });
  });

  section.querySelector('#btn-play-again')?.addEventListener('click', callbacks.onPlayAgain);
  section.querySelector('#btn-open-atlas')?.addEventListener('click', callbacks.onOpenAtlas);
  section.querySelector('#btn-back-menu')?.addEventListener('click', callbacks.onBackToMenu);

  return section;
}
