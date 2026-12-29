// Screen 7a: Pantalla intermedia de ganador de ronda
import { store } from '../state.js';
import { sound } from '../audio.js';
import { escapeHtml } from '../utils.js';

export function renderRoundWinner(container, ctx) {
  const round = store.state.round;
  const winner = store.getParticipant(round.roundWinnerId);
  const loser = store.getParticipant(round.roundLoserId);

  if (!winner) {
    ctx.navigate('draw');
    return;
  }

  const active = store.getActiveParticipants();
  const winnersCount = store.state.winnersOrder.length;
  const isGameOver = active.length <= 1;

  // Trigger celebratory fireworks burst on entry
  ctx.fireworks.celebrate(winner.color);

  container.innerHTML = `
    <section class="screen round-winner-screen">
      <div class="screen-header">
        <span class="screen-kicker">Ronda ${round.number} completada</span>
        <h2 class="screen-title">¡Tenemos ganador de ronda!</h2>
      </div>

      <div class="glass-card winner-hero" style="--player-color:${winner.color}">
        <div class="trophy-burst">🏆</div>
        <h3 class="winner-name-big">${escapeHtml(winner.name)}</h3>
        <span class="player-pill" style="--player-color:${winner.color}">
          <span class="color-dot" style="--dot-color:${winner.color}"></span>
          Clasificado #${winner.wonOrder}
        </span>
        <p class="screen-subtitle" style="max-width:320px;">
          <strong>${escapeHtml(winner.name)}</strong> entra a la lista de ganadores y <strong>ya no jugará más rondas</strong>.
        </p>
        ${
          loser
            ? `<p style="margin:0;font-size:0.82rem;color:var(--text-muted);">
                ${escapeHtml(loser.name)} suma 1 derrota (total: ${loser.losses})${
                  round.roundSkipped > 0
                    ? ` · Ambos suman +${round.roundSkipped} ${round.roundSkipped === 1 ? 'saltada' : 'saltadas'}`
                    : ''
                }
              </p>`
            : ''
        }
      </div>

      <div class="status-stats">
        <div class="stat-box">
          <div class="stat-value">${winnersCount}</div>
          <div class="stat-label">Clasificados</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">${active.length}</div>
          <div class="stat-label">${active.length === 1 ? 'Último en juego' : 'Siguen en juego'}</div>
        </div>
      </div>

      <div class="sticky-footer">
        <button type="button" class="btn btn-primary" id="btn-continue-round">
          ${isGameOver ? '👑 Ver Ranking Final' : '▶ Continuar al siguiente sorteo'}
        </button>
      </div>
    </section>
  `;

  container.querySelector('#btn-continue-round').addEventListener('click', () => {
    sound.playSelect();
    if (isGameOver) {
      ctx.navigate('ranking');
    } else {
      store.startNextRound();
      ctx.navigate('draw');
    }
  });
}
