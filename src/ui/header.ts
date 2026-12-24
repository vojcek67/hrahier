import { getRankInfo } from '../config/ranks';
import type { PlayerProgress } from '../types';
import { escapeHtml, formatNumber } from '../utils/slovak';
import { ICONS } from './icons';

export interface HeaderCallbacks {
  onHome: () => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
}

export function renderHeader(
  progress: PlayerProgress,
  showBackButton: boolean,
  callbacks: HeaderCallbacks,
): HTMLElement {
  const rank = getRankInfo(progress.totalScore);
  const header = document.createElement('header');
  header.className = 'app-header';

  header.innerHTML = `
    <div class="header-inner">
      <div class="header-left">
        <button id="btn-home" class="brand-btn" type="button" aria-label="Späť do hlavného menu">
          ${showBackButton ? `<span class="brand-back">${ICONS.back}</span>` : `<span class="brand-logo">${ICONS.logo}</span>`}
          <span class="brand-text">
            <span class="brand-name">HraHier</span>
            <span class="brand-sub">${showBackButton ? 'Hlavné menu' : 'Kvízy pre šikovných druhákov'}</span>
          </span>
        </button>
      </div>
      <div class="header-right">
        <div class="header-profile" title="Tvoj profil a skóre">
          <span class="header-rank-emoji" aria-hidden="true">${rank.current.emoji}</span>
          <span class="header-profile-info">
            <strong class="header-name">${escapeHtml(progress.playerName)}</strong>
            <span class="header-score">${formatNumber(progress.totalScore)} b</span>
          </span>
        </div>
        <button
          id="btn-sound-toggle"
          class="icon-btn ${progress.settings.muted ? 'is-muted' : ''}"
          type="button"
          aria-label="${progress.settings.muted ? 'Zapnúť zvuk' : 'Stíšiť zvuk'}"
          title="${progress.settings.muted ? 'Zapnúť zvuk' : 'Stíšiť zvuk'}"
        >
          ${progress.settings.muted ? ICONS.soundOff : ICONS.soundOn}
        </button>
        <button
          id="btn-settings"
          class="icon-btn"
          type="button"
          aria-label="Rodičovský kútik a nastavenia"
          title="Nastavenia a rodičovský kútik"
        >
          ${ICONS.settings}
        </button>
      </div>
    </div>
  `;

  header.querySelector('#btn-home')?.addEventListener('click', callbacks.onHome);
  header.querySelector('#btn-sound-toggle')?.addEventListener('click', callbacks.onToggleSound);
  header.querySelector('#btn-settings')?.addEventListener('click', callbacks.onOpenSettings);

  return header;
}
