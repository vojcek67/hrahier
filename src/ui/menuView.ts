import { ACHIEVEMENTS } from '../config/achievements';
import { GAMES } from '../config/games';
import { getRankInfo } from '../config/ranks';
import type { GameConfig, PlayerProgress } from '../types';
import { escapeHtml, formatNumber, skPlural } from '../utils/slovak';
import { ICONS, getAchievementIcon, getGameIcon } from './icons';

export interface MenuCallbacks {
  onStartGame: (game: GameConfig) => void;
  onOpenAtlas: () => void;
  onOpenSettings: () => void;
}

export function renderMenuView(
  progress: PlayerProgress,
  totalFlagsCount: number,
  callbacks: MenuCallbacks,
): HTMLElement {
  const rank = getRankInfo(progress.totalScore);
  const unlockedFlagsCount = Object.keys(progress.unlockedFlags).length;
  const flagPct = totalFlagsCount > 0 ? Math.round((unlockedFlagsCount / totalFlagsCount) * 100) : 0;
  const earnedSet = new Set(progress.achievements);

  const section = document.createElement('main');
  section.className = 'view view-menu';

  const cardsHtml = GAMES.map((game) => {
    const stats = progress.games[game.id];
    const best = stats?.bestScore ?? 0;
    const roundLen = game.fixedRoundLength ?? progress.settings.roundLength;
    const metaText = game.unlocksFlags
      ? `${unlockedFlagsCount} / ${totalFlagsCount} vlajok · ${roundLen} v kole`
      : `${roundLen} otázok v kole`;

    return `
      <button
        id="card-game-${escapeHtml(game.id)}"
        class="game-card theme-${escapeHtml(game.theme)}"
        type="button"
        data-game-id="${escapeHtml(game.id)}"
      >
        <div class="game-card-top">
          <div class="game-card-icon">${getGameIcon(game.icon)}</div>
          ${game.badgeText ? `<span class="game-card-badge">${escapeHtml(game.badgeText)}</span>` : ''}
        </div>
        <h2 class="game-card-title">${escapeHtml(game.title)}</h2>
        <p class="game-card-sub">${escapeHtml(game.subtitle)}</p>
        <p class="game-card-desc">${escapeHtml(game.description)}</p>
        <div class="game-card-footer">
          <span class="game-meta">${escapeHtml(metaText)}</span>
          <span class="game-best">${best > 0 ? `Najlepšie: ${formatNumber(best)} b` : 'Poď hrať!'}</span>
        </div>
      </button>
    `;
  }).join('');

  const atlasCardHtml = `
    <button id="card-atlas" class="game-card theme-rose" type="button">
      <div class="game-card-top">
        <div class="game-card-icon">${ICONS.atlas}</div>
        <span class="game-card-badge">${unlockedFlagsCount} / ${totalFlagsCount}</span>
      </div>
      <h2 class="game-card-title">Môj atlas vlajok</h2>
      <p class="game-card-sub">Tvoja osobná zbierka odhalených krajín</p>
      <p class="game-card-desc">Každá správne uhádnutá vlajka sa ti navždy odomkne aj s hlavným mestom a zaujímavosťou.</p>
      <div class="atlas-mini-progress">
        <div class="progress-track">
          <div class="progress-fill fill-rose" style="width: ${flagPct}%"></div>
        </div>
        <span class="game-best">${flagPct} % odhalených</span>
      </div>
    </button>
  `;

  const badgesHtml = ACHIEVEMENTS.map((ach) => {
    const unlocked = earnedSet.has(ach.id);
    return `
      <div class="badge-tile ${unlocked ? `is-unlocked color-${ach.color}` : 'is-locked'}" title="${escapeHtml(ach.description)}">
        <div class="badge-icon">${getAchievementIcon(ach.icon)}</div>
        <div class="badge-info">
          <strong>${escapeHtml(ach.title)}</strong>
          <span>${escapeHtml(ach.description)}</span>
        </div>
      </div>
    `;
  }).join('');

  section.innerHTML = `
    <section class="hero-card">
      <div class="hero-greeting">
        <div class="hero-rank-badge" aria-hidden="true">${rank.current.emoji}</div>
        <div>
          <h1 class="hero-title">
            <span class="hero-greeting-line">Ahoj, <span class="hero-name">${escapeHtml(progress.playerName)}</span>!</span>
            <button id="btn-edit-name" class="inline-edit-btn" type="button" aria-label="Zmeniť meno" title="Zmeniť meno">
              ${ICONS.edit}
            </button>
          </h1>
          <p class="hero-rank-line">
            Úroveň: <strong>${escapeHtml(rank.current.title)}</strong>
            ${
              rank.next
                ? `· ešte <strong>${formatNumber(rank.pointsToNext)}</strong> b do úrovne ${escapeHtml(rank.next.title)}`
                : '· si úplný vrcholný majster! 🎉'
            }
          </p>
          <div class="progress-track hero-progress" aria-label="Postup na ďalšiu úroveň">
            <div class="progress-fill fill-amber" style="width: ${rank.progressPct}%"></div>
          </div>
        </div>
      </div>
      <div class="hero-stats">
        <div class="stat-pill">
          <span class="stat-label">Celkové skóre</span>
          <strong class="stat-value">${formatNumber(progress.totalScore)}</strong>
        </div>
        <div class="stat-pill">
          <span class="stat-label">Najdlhšia séria</span>
          <strong class="stat-value">${skPlural(progress.longestStreak, 'odpoveď', 'odpovede', 'odpovedí')}</strong>
        </div>
        <div class="stat-pill">
          <span class="stat-label">Odhalené vlajky</span>
          <strong class="stat-value">${unlockedFlagsCount} / ${totalFlagsCount}</strong>
        </div>
      </div>
    </section>

    <section class="section-block" aria-labelledby="games-heading">
      <h2 id="games-heading" class="section-title">Vyber si hru alebo zbierku</h2>
      <div class="cards-grid">
        ${cardsHtml}
        ${atlasCardHtml}
      </div>
    </section>

    <section class="section-block" aria-labelledby="badges-heading">
      <div class="section-heading-row">
        <h2 id="badges-heading" class="section-title">Moje odznaky</h2>
        <span class="section-counter">${earnedSet.size} / ${ACHIEVEMENTS.length} získaných</span>
      </div>
      <div class="badges-grid">
        ${badgesHtml}
      </div>
    </section>
  `;

  section.querySelectorAll<HTMLButtonElement>('[data-game-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.gameId;
      const game = GAMES.find((g) => g.id === id);
      if (game) callbacks.onStartGame(game);
    });
  });

  section.querySelector('#card-atlas')?.addEventListener('click', callbacks.onOpenAtlas);
  section.querySelector('#btn-edit-name')?.addEventListener('click', callbacks.onOpenSettings);

  return section;
}
