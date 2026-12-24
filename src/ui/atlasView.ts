import { getFlagPngFallbackUrl, getFlagSvgUrl } from '../engine/flagQuestionAdapter';
import type { FlagItem, PlayerProgress } from '../types';
import { escapeHtml } from '../utils/slovak';
import { ICONS } from './icons';

const CONTINENTS = [
  'Všetky',
  'Európa',
  'Ázia',
  'Afrika',
  'Severná Amerika',
  'Južná Amerika',
  'Oceánia',
] as const;

type StatusFilter = 'all' | 'unlocked' | 'locked';

export interface AtlasCallbacks {
  onPlayFlags: () => void;
}

export function renderAtlasView(
  flags: FlagItem[],
  progress: PlayerProgress,
  callbacks: AtlasCallbacks,
): HTMLElement {
  const section = document.createElement('main');
  section.className = 'view view-atlas';

  let activeContinent = 'Všetky';
  let activeStatus: StatusFilter = 'all';

  const totalCount = flags.length;
  const unlockedCount = flags.filter((f) => Boolean(progress.unlockedFlags[f.code])).length;
  const pct = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  section.innerHTML = `
    <section class="atlas-hero">
      <div class="atlas-hero-main">
        <div>
          <h1 class="atlas-title">Môj atlas vlajok</h1>
          <p class="atlas-subtitle">Uhádni vlajky v hre Hádanie vlajok a objavuj postupne všetky krajiny sveta!</p>
        </div>
        <button id="btn-atlas-play" class="primary-btn" type="button">Hrať Hádanie vlajok</button>
      </div>
      <div class="atlas-progress-box">
        <div class="atlas-progress-labels">
          <strong>${unlockedCount} / ${totalCount} odhalených vlajok</strong>
          <span>${pct} % sveta objaveného</span>
        </div>
        <div class="progress-track atlas-track">
          <div class="progress-fill fill-sky" style="width: ${pct}%"></div>
        </div>
      </div>
    </section>

    <div class="atlas-controls">
      <div id="continent-filters" class="filter-row" role="tablist" aria-label="Filter podľa kontinentu"></div>
      <div id="status-filters" class="status-pills" role="group" aria-label="Filter podľa stavu">
        <button class="status-pill is-active" data-status="all" type="button">Všetky</button>
        <button class="status-pill" data-status="unlocked" type="button">Odhalené (${unlockedCount})</button>
        <button class="status-pill" data-status="locked" type="button">Neodhalené (${totalCount - unlockedCount})</button>
      </div>
    </div>

    <div id="atlas-grid" class="atlas-grid"></div>
  `;

  const continentBox = section.querySelector<HTMLElement>('#continent-filters')!;
  const gridBox = section.querySelector<HTMLElement>('#atlas-grid')!;
  const statusBtns = Array.from(section.querySelectorAll<HTMLButtonElement>('.status-pill'));

  const renderContinents = () => {
    continentBox.innerHTML = CONTINENTS.map((cont) => {
      const subset = cont === 'Všetky' ? flags : flags.filter((f) => f.continent === cont);
      const subUnlocked = subset.filter((f) => Boolean(progress.unlockedFlags[f.code])).length;
      const isActive = cont === activeContinent;
      return `
        <button
          class="continent-chip ${isActive ? 'is-active' : ''}"
          type="button"
          role="tab"
          aria-selected="${isActive}"
          data-continent="${escapeHtml(cont)}"
        >
          <span>${escapeHtml(cont)}</span>
          <small>${subUnlocked}/${subset.length}</small>
        </button>
      `;
    }).join('');

    continentBox.querySelectorAll<HTMLButtonElement>('[data-continent]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeContinent = btn.dataset.continent ?? 'Všetky';
        renderContinents();
        renderGrid();
      });
    });
  };

  const renderGrid = () => {
    const filtered = flags.filter((f) => {
      if (activeContinent !== 'Všetky' && f.continent !== activeContinent) return false;
      const isUnlocked = Boolean(progress.unlockedFlags[f.code]);
      if (activeStatus === 'unlocked' && !isUnlocked) return false;
      if (activeStatus === 'locked' && isUnlocked) return false;
      return true;
    });

    if (filtered.length === 0) {
      gridBox.innerHTML = `
        <div class="atlas-empty">
          <span aria-hidden="true">🧭</span>
          <p>Pre tento filter zatiaľ nemáš žiadne vlajky. Skús iný filter alebo si zahraj Hádanie vlajok!</p>
        </div>
      `;
      return;
    }

    // Strictly hide name & flag image for locked entries (only silhouette + ??? in DOM)
    gridBox.innerHTML = filtered
      .map((f) => {
        const info = progress.unlockedFlags[f.code];
        if (!info) {
          return `
            <article class="flag-card is-locked" aria-label="Neodhalená vlajka">
              <div class="flag-silhouette">
                <span class="lock-icon">${ICONS.lock}</span>
                <span class="mystery-marks">???</span>
              </div>
              <div class="flag-card-body">
                <span class="flag-continent">${escapeHtml(f.continent)}</span>
                <strong class="flag-name">???</strong>
                <p class="flag-locked-hint">Uhádni túto vlajku v kvíze a odomkne sa!</p>
              </div>
            </article>
          `;
        }

        return `
          <article class="flag-card is-unlocked">
            <div class="flag-card-media">
              <img
                src="${escapeHtml(getFlagSvgUrl(f.code))}"
                data-fallback="${escapeHtml(getFlagPngFallbackUrl(f.code))}"
                alt="Vlajka krajiny ${escapeHtml(f.name)}"
                loading="lazy"
                decoding="async"
              />
              <span class="guess-count" title="Počet správnych uhádnutí">✓ ${info.count}×</span>
            </div>
            <div class="flag-card-body">
              <span class="flag-continent">${escapeHtml(f.continent)}</span>
              <strong class="flag-name">${escapeHtml(f.name)}</strong>
              <span class="flag-capital">Hlavné mesto: ${escapeHtml(f.capital)}</span>
              <p class="flag-fact">${escapeHtml(f.fact)}</p>
            </div>
          </article>
        `;
      })
      .join('');

    gridBox.querySelectorAll<HTMLImageElement>('img[data-fallback]').forEach((img) => {
      img.addEventListener('error', () => {
        const fb = img.dataset.fallback;
        if (fb && img.src !== fb) img.src = fb;
      }, { once: true });
    });
  };

  statusBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeStatus = (btn.dataset.status as StatusFilter) ?? 'all';
      statusBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      renderGrid();
    });
  });

  section.querySelector('#btn-atlas-play')?.addEventListener('click', callbacks.onPlayFlags);

  renderContinents();
  renderGrid();

  return section;
}
