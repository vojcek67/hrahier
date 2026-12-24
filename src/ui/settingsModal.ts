import { exportProgressCode, importProgressCode } from '../engine/storage';
import type { PlayerProgress } from '../types';
import { escapeHtml } from '../utils/slovak';
import { ICONS } from './icons';

export interface SettingsCallbacks {
  onSaveName: (name: string) => void;
  onChangeRoundLength: (length: 10 | 15 | 20) => void;
  onImportProgress: (progress: PlayerProgress) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function openSettingsModal(
  progress: PlayerProgress,
  callbacks: SettingsCallbacks,
): () => void {
  const existing = document.querySelector('.modal-backdrop');
  if (existing) existing.remove();

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'settings-title');

  const exportCode = exportProgressCode(progress);

  backdrop.innerHTML = `
    <div class="modal-card">
      <div class="modal-head">
        <div>
          <h2 id="settings-title">Rodičovský kútik a nastavenia</h2>
          <p class="modal-sub">Uprav meno, dĺžku kola alebo si zazálohuj postup dieťaťa.</p>
        </div>
        <button id="btn-close-modal" class="icon-btn" type="button" aria-label="Zavrieť nastavenia">
          ${ICONS.close}
        </button>
      </div>

      <div class="modal-section">
        <label class="field-label" for="input-player-name">Meno hráča</label>
        <div class="input-row">
          <input
            id="input-player-name"
            class="text-input"
            type="text"
            maxlength="24"
            value="${escapeHtml(progress.playerName)}"
            placeholder="Napr. Miško alebo Ema"
          />
          <button id="btn-save-name" class="secondary-btn" type="button">Uložiť</button>
        </div>
        <div id="name-status" class="status-note" aria-live="polite"></div>
      </div>

      <div class="modal-section">
        <span class="field-label">Počet otázok v jednom kole</span>
        <p class="field-hint">Platí pre Školský megakvíz a Futbalový kvíz. Hádanie vlajok má vždy 15 vlajok.</p>
        <div class="segmented-row" role="group" aria-label="Počet otázok">
          ${([10, 15, 20] as const)
            .map(
              (len) => `
              <button
                class="seg-btn ${progress.settings.roundLength === len ? 'is-active' : ''}"
                type="button"
                data-round-len="${len}"
              >
                ${len} otázok
              </button>
            `,
            )
            .join('')}
        </div>
      </div>

      <div class="modal-section">
        <span class="field-label">Export postupu (prenos na iné zariadenie)</span>
        <textarea id="export-code-area" class="code-textarea" readonly rows="3">${escapeHtml(exportCode)}</textarea>
        <div class="btn-row">
          <button id="btn-copy-code" class="secondary-btn" type="button">Skopírovať kód</button>
          <span id="copy-status" class="status-note" aria-live="polite"></span>
        </div>
      </div>

      <div class="modal-section">
        <label class="field-label" for="import-code-area">Import postupu zo zálohovacieho kódu</label>
        <textarea
          id="import-code-area"
          class="code-textarea"
          rows="2"
          placeholder="Sem vlož kód začínajúci textom HRAHIER1:..."
        ></textarea>
        <div class="btn-row">
          <button id="btn-import-code" class="secondary-btn" type="button">Načítať postup</button>
          <span id="import-status" class="status-note" aria-live="polite"></span>
        </div>
      </div>

      <div class="modal-section is-danger">
        <span class="field-label">Reset celého postupu</span>
        <p class="field-hint">Vymaže body, série, odznaky aj všetky odomknuté vlajky v Atlase.</p>
        <div id="reset-controls" class="btn-row">
          <button id="btn-reset-ask" class="danger-btn" type="button">Resetovať postup</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);

  const close = () => {
    window.removeEventListener('keydown', onEsc);
    backdrop.remove();
    callbacks.onClose();
  };

  const onEsc = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };

  window.addEventListener('keydown', onEsc);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  backdrop.querySelector('#btn-close-modal')?.addEventListener('click', close);

  // Save player name
  const nameInput = backdrop.querySelector<HTMLInputElement>('#input-player-name')!;
  const nameStatus = backdrop.querySelector<HTMLElement>('#name-status')!;
  const saveNameAction = () => {
    const cleaned = nameInput.value.trim().slice(0, 24) || 'Malý génius';
    nameInput.value = cleaned;
    callbacks.onSaveName(cleaned);
    nameStatus.textContent = 'Meno uložené!';
    nameStatus.className = 'status-note is-ok';
    const exportArea = backdrop.querySelector<HTMLTextAreaElement>('#export-code-area');
    if (exportArea) exportArea.value = exportProgressCode({ ...progress, playerName: cleaned });
  };
  backdrop.querySelector('#btn-save-name')?.addEventListener('click', saveNameAction);
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveNameAction();
  });

  // Round length buttons
  const segBtns = Array.from(backdrop.querySelectorAll<HTMLButtonElement>('[data-round-len]'));
  segBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const len = Number(btn.dataset.roundLen) as 10 | 15 | 20;
      callbacks.onChangeRoundLength(len);
      segBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  // Copy export code
  const copyStatus = backdrop.querySelector<HTMLElement>('#copy-status')!;
  const exportArea = backdrop.querySelector<HTMLTextAreaElement>('#export-code-area')!;
  backdrop.querySelector('#btn-copy-code')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(exportArea.value);
      copyStatus.textContent = 'Kód je skopírovaný!';
      copyStatus.className = 'status-note is-ok';
    } catch {
      exportArea.select();
      copyStatus.textContent = 'Kód je označený – stlač Ctrl+C.';
      copyStatus.className = 'status-note';
    }
  });

  // Import code
  const importArea = backdrop.querySelector<HTMLTextAreaElement>('#import-code-area')!;
  const importStatus = backdrop.querySelector<HTMLElement>('#import-status')!;
  backdrop.querySelector('#btn-import-code')?.addEventListener('click', () => {
    const result = importProgressCode(importArea.value);
    if (!result.ok) {
      importStatus.textContent = result.error;
      importStatus.className = 'status-note is-err';
      return;
    }
    callbacks.onImportProgress(result.progress);
    importStatus.textContent = 'Postup úspešne načítaný!';
    importStatus.className = 'status-note is-ok';
    setTimeout(close, 650);
  });

  // Two-step reset confirmation
  const resetBox = backdrop.querySelector<HTMLElement>('#reset-controls')!;
  const bindInitialReset = () => {
    resetBox.innerHTML = `<button id="btn-reset-ask" class="danger-btn" type="button">Resetovať postup</button>`;
    resetBox.querySelector('#btn-reset-ask')?.addEventListener('click', () => {
      resetBox.innerHTML = `
        <button id="btn-reset-confirm" class="danger-btn is-confirm" type="button">Naozaj všetko zmazať?</button>
        <button id="btn-reset-cancel" class="ghost-btn" type="button">Zrušiť</button>
      `;
      resetBox.querySelector('#btn-reset-confirm')?.addEventListener('click', () => {
        callbacks.onResetProgress();
        close();
      });
      resetBox.querySelector('#btn-reset-cancel')?.addEventListener('click', bindInitialReset);
    });
  };
  bindInitialReset();

  return close;
}
