// Screen 4: Selección de Categoría (Turno P1, luego Turno P2 + botón Aleatorio Mario Kart)
// Granular DOM updates: switching from P1 to P2 updates the turn banner and badge without re-mounting.
import { store, RANDOM_CHOICE_ID } from '../state.js';
import { sound } from '../audio.js';
import { escapeHtml } from '../utils.js';

export function renderCategorySelect(container, ctx) {
  const round = store.state.round;
  const p1 = store.getParticipant(round.p1Id);
  const p2 = store.getParticipant(round.p2Id);

  if (!p1 || !p2) {
    ctx.navigate('draw');
    return;
  }

  const categories = store.data.categories;

  // Mount static structure once
  container.innerHTML = `
    <section class="screen category-select-screen">
      <div class="turn-banner" id="turn-banner">
        <div class="turn-info">
          <span class="turn-step" id="turn-step"></span>
          <span class="turn-player" id="turn-player"></span>
        </div>
        <span class="color-dot" id="turn-dot" style="width:18px;height:18px;"></span>
      </div>

      <div class="category-grid" id="category-grid">
        ${categories
          .map(
            (cat) => `
            <button
              type="button"
              class="category-card"
              style="--cat-color:${cat.color}"
              data-choice="${cat.id}"
            >
              <span class="p1-picked-tag" style="--p1-color:${p1.color}" hidden>${escapeHtml(p1.name)}</span>
              <span class="cat-icon">${cat.icon}</span>
              <span class="cat-name">${escapeHtml(cat.name)}</span>
              <span class="cat-desc">${escapeHtml(cat.description)}</span>
            </button>
          `
          )
          .join('')}

        <button
          type="button"
          class="category-card random-card"
          style="--cat-color:#FBBF24"
          data-choice="${RANDOM_CHOICE_ID}"
        >
          <span class="p1-picked-tag" style="--p1-color:${p1.color}" hidden>${escapeHtml(p1.name)}</span>
          <span class="cat-icon">🎲</span>
          <span class="cat-name">¡Que Decida el Destino!</span>
          <span class="cat-desc">Categoría aleatoria sorpresa al estilo Mario Kart.</span>
        </button>
      </div>
    </section>
  `;

  const bannerEl = container.querySelector('#turn-banner');
  const stepEl = container.querySelector('#turn-step');
  const playerEl = container.querySelector('#turn-player');
  const dotEl = container.querySelector('#turn-dot');
  const gridEl = container.querySelector('#category-grid');

  function updateTurnUI() {
    const isP1Turn = round.turn !== 'p2';
    const currentPlayer = isP1Turn ? p1 : p2;

    bannerEl.style.setProperty('--player-color', currentPlayer.color);
    stepEl.textContent = isP1Turn
      ? 'Paso 1 de 2 · Elige categoría'
      : 'Paso 2 de 2 · Elige categoría';
    playerEl.textContent = `Turno de ${currentPlayer.name}`;
    dotEl.style.setProperty('--dot-color', currentPlayer.color);

    gridEl.querySelectorAll('.category-card').forEach((card) => {
      const tag = card.querySelector('.p1-picked-tag');
      if (!tag) return;
      tag.hidden = isP1Turn || round.p1Choice !== card.dataset.choice;
    });
  }

  gridEl.addEventListener('click', (e) => {
    const card = e.target.closest('.category-card');
    if (!card) return;
    const choice = card.dataset.choice;
    sound.playSelect();

    if (round.turn !== 'p2') {
      round.p1Choice = choice;
      round.turn = 'p2';
      store.save();
      updateTurnUI();
    } else {
      round.p2Choice = choice;
      round.rouletteDone = false;
      round.winningSlot = null;
      round.resolvedCategoryId = null;
      store.save();
      ctx.navigate('category_roulette');
    }
  });

  updateTurnUI();
}
