// Screen 2: Registro de Participantes (2 a 15, colores únicos obligatorios)
// Granular DOM updates: never re-mounts the screen or resets the name input on interactions.
import { store, COLOR_PALETTE } from '../state.js';
import { sound } from '../audio.js';
import { escapeHtml, openModal, showToast } from '../utils.js';

export function renderSetup(container, ctx) {
  // null = auto random unused color
  let selectedColor = null;

  // Mount static screen structure once
  container.innerHTML = `
    <section class="screen setup-screen">
      <div class="screen-header">
        <span class="screen-kicker">Preparación · 2 a 15 jugadores</span>
        <h2 class="screen-title">¿Quiénes juegan hoy?</h2>
        <p class="screen-subtitle">Cada participante tiene un color único e irrepetible.</p>
      </div>

      <form class="glass-card add-player-form" id="add-player-form" autocomplete="off">
        <div class="input-row">
          <input
            type="text"
            id="player-name-input"
            class="text-input"
            placeholder="Nombre del participante..."
            maxlength="24"
          />
          <button type="submit" class="btn-add" id="btn-add-player">+ Añadir</button>
        </div>

        <div class="color-picker-label">
          <span>Color (opcional · aleatorio si no eliges)</span>
          <span id="selected-color-label">🎲 Aleatorio</span>
        </div>

        <div class="color-swatches" id="add-color-swatches">
          <button
            type="button"
            class="swatch-btn auto-swatch selected"
            data-color="__auto__"
            title="Color aleatorio automático"
            aria-label="Color aleatorio automático"
          ><span class="auto-swatch-emoji" aria-hidden="true">🎲</span></button>
          ${COLOR_PALETTE.map(
            (hex) => `
              <button
                type="button"
                class="swatch-btn"
                style="--swatch-color:${hex}"
                data-color="${hex}"
                aria-label="Color ${hex}"
              ></button>
            `
          ).join('')}
        </div>
      </form>

      <div class="players-list-header">
        <span>Participantes registrados</span>
        <strong id="players-count">0 / 15</strong>
      </div>

      <div class="players-list" id="players-list"></div>

      <div class="sticky-footer">
        <button type="button" class="btn btn-primary" id="btn-start-game" disabled>
          🚀 Comenzar Juego (mín. 2)
        </button>
      </div>
    </section>
  `;

  const form = container.querySelector('#add-player-form');
  const nameInput = container.querySelector('#player-name-input');
  const addBtn = container.querySelector('#btn-add-player');
  const colorLabel = container.querySelector('#selected-color-label');
  const swatchesGrid = container.querySelector('#add-color-swatches');
  const playersCountEl = container.querySelector('#players-count');
  const playersListEl = container.querySelector('#players-list');
  const startGameBtn = container.querySelector('#btn-start-game');

  function updateColorSwatches() {
    const usedColors = store.getUsedColors();
    const isFull = store.state.participants.length >= 15;

    if (selectedColor && usedColors.has(selectedColor)) {
      selectedColor = null;
    }

    colorLabel.style.color = selectedColor || 'var(--gold-bright)';
    colorLabel.textContent = selectedColor ? 'Color elegido' : '🎲 Aleatorio';

    swatchesGrid.querySelectorAll('.swatch-btn').forEach((btn) => {
      const val = btn.dataset.color;
      if (val === '__auto__') {
        btn.classList.toggle('selected', selectedColor === null);
        btn.disabled = isFull;
      } else {
        const taken = usedColors.has(val);
        const isSel = selectedColor === val;
        btn.classList.toggle('taken', taken);
        btn.classList.toggle('selected', isSel);
        btn.disabled = taken || isFull;
        btn.setAttribute('aria-label', `Color ${val}${taken ? ' (ocupado)' : ''}`);
      }
    });
  }

  function updatePlayersList() {
    const players = store.state.participants;
    const isFull = players.length >= 15;

    nameInput.disabled = isFull;
    nameInput.placeholder = isFull
      ? 'Límite de 15 jugadores alcanzado'
      : 'Nombre del participante...';
    addBtn.disabled = isFull;

    playersCountEl.textContent = `${players.length} / 15`;

    if (players.length === 0) {
      playersListEl.innerHTML = `<div class="glass-card empty-hint">Añade al menos 2 familiares o amigos para arrancar la trivia.</div>`;
    } else {
      playersListEl.innerHTML = players
        .map(
          (p) => `
          <div class="player-row" style="--player-color:${p.color}" data-id="${p.id}">
            <button
              type="button"
              class="player-color-trigger"
              data-action="color"
              data-id="${p.id}"
              title="Cambiar color de ${escapeHtml(p.name)}"
              aria-label="Cambiar color de ${escapeHtml(p.name)}"
            ></button>
            <span class="player-name-text">${escapeHtml(p.name)}</span>
            <div class="row-actions">
              <button type="button" class="row-icon-btn" data-action="edit" data-id="${p.id}" aria-label="Editar nombre" title="Editar nombre">✏️</button>
              <button type="button" class="row-icon-btn delete" data-action="delete" data-id="${p.id}" aria-label="Eliminar" title="Eliminar">🗑️</button>
            </div>
          </div>
        `
        )
        .join('');
    }

    startGameBtn.disabled = players.length < 2;
    startGameBtn.textContent =
      players.length >= 2
        ? `🚀 Comenzar Juego (${players.length})`
        : '🚀 Comenzar Juego (mín. 2)';
  }

  // Event listeners attached once
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      showToast('Escribe el nombre del participante.');
      nameInput.focus();
      return;
    }
    const res = store.addParticipant(name, selectedColor);
    if (res.error) {
      showToast(res.error);
      return;
    }
    sound.playSelect();
    nameInput.value = '';
    selectedColor = null;
    updatePlayersList();
    updateColorSwatches();
    if (!nameInput.disabled) nameInput.focus();
  });

  swatchesGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.swatch-btn');
    if (!btn || btn.disabled) return;
    sound.playTick(680);
    const val = btn.dataset.color;
    selectedColor = val === '__auto__' ? null : val;
    // Granular update: preserves whatever is typed in #player-name-input
    updateColorSwatches();
  });

  playersListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.action;
    const player = store.getParticipant(id);
    if (!player) return;

    if (action === 'delete') {
      sound.playSkip();
      store.removeParticipant(id);
      updatePlayersList();
      updateColorSwatches();
      return;
    }

    if (action === 'edit') {
      sound.playTick(600);
      openModal({
        title: 'Editar nombre',
        bodyHtml: `
          <input type="text" id="edit-name-field" class="text-input" value="${escapeHtml(player.name)}" maxlength="24" style="width:100%;" />
        `,
        confirmText: 'Guardar',
        onConfirm: (modalRoot) => {
          const val = modalRoot.querySelector('#edit-name-field').value.trim();
          if (!val) {
            showToast('El nombre no puede estar vacío.');
            return true;
          }
          store.updateParticipant(id, { name: val });
          sound.playSelect();
          // Granular update of just that player's row text
          const row = playersListEl.querySelector(`.player-row[data-id="${id}"]`);
          if (row) {
            row.querySelector('.player-name-text').textContent = val;
            const colorBtn = row.querySelector('.player-color-trigger');
            if (colorBtn) {
              colorBtn.title = `Cambiar color de ${val}`;
              colorBtn.setAttribute('aria-label', `Cambiar color de ${val}`);
            }
          } else {
            updatePlayersList();
          }
        }
      });
      setTimeout(() => {
        const f = document.querySelector('#edit-name-field');
        if (f) {
          f.focus();
          f.select();
        }
      }, 40);
      return;
    }

    if (action === 'color') {
      sound.playTick(640);
      const usedByOthers = store.getUsedColors(id);
      let picked = player.color;

      openModal({
        title: `Color de ${player.name}`,
        bodyHtml: `
          <div class="color-swatches" id="modal-color-swatches" style="grid-template-columns:repeat(5, 1fr);gap:10px;padding:4px 0;">
            ${COLOR_PALETTE.map((hex) => {
              const taken = usedByOthers.has(hex);
              const isSel = hex === picked;
              return `
                <button
                  type="button"
                  class="swatch-btn ${taken ? 'taken' : ''} ${isSel ? 'selected' : ''}"
                  style="--swatch-color:${hex}"
                  data-color="${hex}"
                  ${taken ? 'disabled' : ''}
                ></button>
              `;
            }).join('')}
          </div>
        `,
        confirmText: 'Aplicar color',
        onConfirm: () => {
          const res = store.updateParticipant(id, { color: picked });
          if (res.error) {
            showToast(res.error);
            return true;
          }
          sound.playSelect();
          // Granular update of just that player's row color & swatch availability
          const row = playersListEl.querySelector(`.player-row[data-id="${id}"]`);
          if (row) {
            row.style.setProperty('--player-color', picked);
          } else {
            updatePlayersList();
          }
          updateColorSwatches();
        }
      });

      const modalGrid = document.querySelector('#modal-color-swatches');
      if (modalGrid) {
        modalGrid.addEventListener('click', (ev) => {
          const sw = ev.target.closest('.swatch-btn');
          if (!sw || sw.disabled) return;
          sound.playTick(720);
          picked = sw.dataset.color;
          modalGrid.querySelectorAll('.swatch-btn').forEach((el) => {
            el.classList.toggle('selected', el.dataset.color === picked);
          });
        });
      }
    }
  });

  startGameBtn.addEventListener('click', () => {
    if (store.state.participants.length < 2) return;
    sound.playLock();
    store.startGameFromSetup();
    ctx.navigate('draw');
  });

  // Initial granular sync
  updatePlayersList();
  updateColorSwatches();
}
