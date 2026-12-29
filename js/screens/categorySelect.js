// Screen 4: Selección de Categoría (Turno P1, luego Turno P2 + botón Aleatorio Mario Kart)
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

  function render() {
    const isP1Turn = round.turn !== 'p2';
    const currentPlayer = isP1Turn ? p1 : p2;
    const categories = store.data.categories;

    container.innerHTML = `
      <section class="screen category-select-screen">
        <div class="turn-banner" style="--player-color:${currentPlayer.color}">
          <div class="turn-info">
            <span class="turn-step">${isP1Turn ? 'Paso 1 de 2 · Elige categoría' : 'Paso 2 de 2 · Elige categoría'}</span>
            <span class="turn-player">Turno de ${escapeHtml(currentPlayer.name)}</span>
          </div>
          <span class="color-dot" style="--dot-color:${currentPlayer.color};width:18px;height:18px;"></span>
        </div>

        <div class="category-grid" id="category-grid">
          ${categories
            .map((cat) => {
              const p1PickedThis = !isP1Turn && round.p1Choice === cat.id;
              return `
                <button
                  type="button"
                  class="category-card"
                  style="--cat-color:${cat.color}"
                  data-choice="${cat.id}"
                >
                  ${p1PickedThis ? `<span class="p1-picked-tag" style="--p1-color:${p1.color}">${escapeHtml(p1.name)}</span>` : ''}
                  <span class="cat-icon">${cat.icon}</span>
                  <span class="cat-name">${escapeHtml(cat.name)}</span>
                  <span class="cat-desc">${escapeHtml(cat.description)}</span>
                </button>
              `;
            })
            .join('')}

          <button
            type="button"
            class="category-card random-card"
            style="--cat-color:#FBBF24"
            data-choice="${RANDOM_CHOICE_ID}"
          >
            ${
              !isP1Turn && round.p1Choice === RANDOM_CHOICE_ID
                ? `<span class="p1-picked-tag" style="--p1-color:${p1.color}">${escapeHtml(p1.name)}</span>`
                : ''
            }
            <span class="cat-icon">🎲</span>
            <span class="cat-name">¡Que Decida el Destino!</span>
            <span class="cat-desc">Categoría aleatoria sorpresa al estilo Mario Kart.</span>
          </button>
        </div>
      </section>
    `;

    container.querySelector('#category-grid').addEventListener('click', (e) => {
      const card = e.target.closest('.category-card');
      if (!card) return;
      const choice = card.dataset.choice;
      sound.playSelect();

      if (isP1Turn) {
        round.p1Choice = choice;
        round.turn = 'p2';
        store.save();
        render();
      } else {
        round.p2Choice = choice;
        round.rouletteDone = false;
        round.winningSlot = null;
        round.resolvedCategoryId = null;
        store.save();
        ctx.navigate('category_roulette');
      }
    });
  }

  render();
}
