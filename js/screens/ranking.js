// Screen 7b: Ranking Final y Podio
import { store } from '../state.js';
import { sound } from '../audio.js';
import { escapeHtml, getInitial, openModal } from '../utils.js';

export function renderRanking(container, ctx) {
  const ranked = store.computeRanking();
  if (ranked.length === 0) {
    ctx.navigate('home');
    return;
  }

  ctx.fireworks.celebrate('#FBBF24');

  const top1 = ranked[0] || null;
  const top2 = ranked[1] || null;
  const top3 = ranked[2] || null;

  function renderPodiumSlot(entry, placeClass, medal) {
    if (!entry) return `<div></div>`;
    const p = entry.player;
    return `
      <div class="podium-place ${placeClass}" style="--player-color:${p.color}">
        <div class="podium-avatar">${getInitial(p.name)}</div>
        <div class="podium-name">${escapeHtml(p.name)}</div>
        <div class="podium-pedestal">
          <span style="font-size:1.35rem;">${medal}</span>
          <span style="font-size:0.85rem;">#${entry.rank}</span>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <section class="screen ranking-screen">
      <div class="screen-header">
        <span class="screen-kicker">🎆 Fin de la Partida · Caracas 2026</span>
        <h2 class="screen-title">Ranking Final</h2>
        <p class="screen-subtitle">Ordenado por menos derrotas y menos preguntas saltadas.</p>
      </div>

      <div class="glass-card gold-edge">
        <div class="podium">
          ${renderPodiumSlot(top2, 'podium-2', '🥈')}
          ${renderPodiumSlot(top1, 'podium-1', '🥇')}
          ${renderPodiumSlot(top3, 'podium-3', '🥉')}
        </div>
      </div>

      <div class="ranking-table">
        ${ranked
          .map((entry) => {
            const p = entry.player;
            return `
              <div class="ranking-row ${entry.isLastNonWinner ? 'last-place' : ''}" style="--player-color:${p.color}">
                <div class="rank-pos">${entry.rank}°</div>
                <div class="rank-player">
                  <span class="color-dot" style="--dot-color:${p.color}"></span>
                  <span class="rank-name">${escapeHtml(p.name)}</span>
                  ${entry.isTied ? `<span class="tie-badge">Empate</span>` : ''}
                  ${entry.isLastNonWinner ? `<span class="tie-badge" style="background:rgba(239,68,68,0.25);color:#FCA5A5;">Sin victoria</span>` : ''}
                </div>
                <div class="rank-metrics">
                  <span>❌ <strong>${p.losses}</strong></span>
                  <span>⏭️ <strong>${p.totalSkipped}</strong></span>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>

      <div class="sticky-footer">
        <button type="button" class="btn btn-primary" id="btn-play-again-same">
          🔁 Jugar otra vez (mismos jugadores)
        </button>
        <button type="button" class="btn btn-secondary" id="btn-new-match">
          ✨ Nueva partida
        </button>
      </div>
    </section>
  `;

  container.querySelector('#btn-play-again-same').addEventListener('click', () => {
    sound.playSelect();
    store.restartSamePlayers();
    ctx.navigate('draw');
  });

  container.querySelector('#btn-new-match').addEventListener('click', () => {
    sound.playTick(540);
    openModal({
      title: '¿Iniciar una nueva partida?',
      bodyHtml: 'Podrás registrar nuevos jugadores desde cero.',
      confirmText: 'Sí, nueva partida',
      cancelText: 'Cancelar',
      onConfirm: () => {
        store.resetFullGame('setup');
        ctx.navigate('setup');
      }
    });
  });
}
