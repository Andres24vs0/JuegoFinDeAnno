// Screen 1: Pantalla Principal (Home)
import { store } from '../state.js';
import { sound } from '../audio.js';
import { openModal } from '../utils.js';

export function renderHome(container, ctx) {
  const resumable = store.hasResumableGame();
  const activeCount = store.getActiveParticipants().length;
  const totalCount = store.state.participants.length;
  const winnersCount = store.state.winnersOrder.length;

  container.innerHTML = `
    <section class="screen home-screen">
      <div class="home-hero">
        <div class="home-badge">✨ Caracas · Fin de Año 2026</div>
        <h1 class="home-title">Última Ronda<br/>2026</h1>
        <p class="home-tagline">
          Trivia familiar de medianoche bajo la Cruz del Ávila. Un solo celular, mil risas y un solo campeón.
        </p>
      </div>

      <div class="home-actions">
        ${
          resumable
            ? `
          <div class="glass-card gold-edge" style="display:flex;flex-direction:column;gap:10px;">
            <p class="resume-meta">
              Partida en curso · <strong>${totalCount} jugadores</strong> (${winnersCount} clasificados, ${activeCount} en juego)
            </p>
            <button type="button" class="btn btn-primary" id="btn-continue">
              ▶ Continuar partida
            </button>
            <button type="button" class="btn btn-ghost" id="btn-new-game">
              Iniciar nueva partida
            </button>
          </div>
        `
            : `
          <button type="button" class="btn btn-primary" id="btn-play">
            🎆 Jugar
          </button>
        `
        }
      </div>
    </section>
  `;

  if (resumable) {
    container.querySelector('#btn-continue').addEventListener('click', () => {
      sound.playSelect();
      const target = store.state.lastActiveScreen && store.state.lastActiveScreen !== 'home'
        ? store.state.lastActiveScreen
        : 'draw';
      ctx.navigate(target);
    });

    container.querySelector('#btn-new-game').addEventListener('click', () => {
      sound.playTick(500);
      openModal({
        title: '¿Empezar una partida nueva?',
        bodyHtml: 'Se perderá el progreso de la partida actual (jugadores, rondas y estadísticas).',
        confirmText: 'Sí, nueva partida',
        cancelText: 'Volver',
        danger: true,
        onConfirm: () => {
          store.resetFullGame('setup');
          ctx.navigate('setup');
        }
      });
    });
  } else {
    container.querySelector('#btn-play').addEventListener('click', () => {
      sound.playSelect();
      ctx.navigate('setup');
    });
  }
}
