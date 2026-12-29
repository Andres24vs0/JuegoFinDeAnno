// Screen 6: Pantalla de Pregunta (Panel del Game Master)
import { store } from '../state.js';
import { sound } from '../audio.js';
import { escapeHtml, showToast } from '../utils.js';

export function renderQuestion(container, ctx) {
  const round = store.state.round;
  const p1 = store.getParticipant(round.p1Id);
  const p2 = store.getParticipant(round.p2Id);
  const category = store.getCategory(round.resolvedCategoryId);

  if (!p1 || !p2 || !category) {
    ctx.navigate('draw');
    return;
  }

  // Ensure a question is loaded
  if (!round.currentQuestionId) {
    store.drawQuestionForCategory(category.id);
  }

  let armedWinnerId = null;
  let armTimer = null;

  ctx.onCleanup(() => {
    if (armTimer) clearTimeout(armTimer);
  });

  function render() {
    const question = store.getQuestion(round.currentQuestionId);
    if (!question) {
      container.innerHTML = `<div class="glass-card">No hay preguntas disponibles para esta categoría.</div>`;
      return;
    }

    const hasItems = Array.isArray(question.items) && question.items.length > 0;
    const answerHidden = Boolean(round.answerHidden);

    container.innerHTML = `
      <section class="screen question-screen">
        <div class="round-hud">
          <div class="hud-duel">
            <div class="hud-player">
              <span class="color-dot" style="--dot-color:${p1.color}"></span>
              <span>${escapeHtml(p1.name)}</span>
            </div>
            <span class="hud-vs">VS</span>
            <div class="hud-player">
              <span>${escapeHtml(p2.name)}</span>
              <span class="color-dot" style="--dot-color:${p2.color}"></span>
            </div>
          </div>
          <div class="hud-meta">
            <span class="cat-badge" style="--cat-color:${category.color}">
              <span>${category.icon}</span>
              <span>${escapeHtml(category.name)}</span>
            </span>
            <span class="skip-counter" id="skip-counter">Saltadas: ${round.roundSkipped}</span>
          </div>
        </div>

        <article class="glass-card question-card">
          <p class="question-prompt">${escapeHtml(question.prompt)}</p>

          ${
            hasItems
              ? `
            <ol class="question-items">
              ${question.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
            </ol>
          `
              : ''
          }

          <div class="answer-box">
            <div class="answer-header">
              <span class="answer-label">✅ Respuesta Correcta (Game Master)</span>
              <button type="button" class="eye-btn" id="btn-toggle-answer" aria-label="${answerHidden ? 'Mostrar respuesta' : 'Ocultar respuesta'}">
                ${answerHidden ? '👁️ Mostrar' : '🙈 Ocultar'}
              </button>
            </div>
            ${
              answerHidden
                ? `<div class="answer-hidden-placeholder">Respuesta oculta temporalmente. Toca "Mostrar" para verla.</div>`
                : `
              <p class="answer-text">${escapeHtml(question.answer)}</p>
              ${question.note ? `<p class="answer-note">💡 ${escapeHtml(question.note)}</p>` : ''}
            `
            }
          </div>
        </article>

        <button type="button" class="btn btn-secondary btn-sm" id="btn-skip-question">
          🔄 Cambiar pregunta (Saltar +1)
        </button>

        <div class="sticky-footer">
          <div class="winner-buttons">
            <button
              type="button"
              class="btn-winner ${armedWinnerId === p1.id ? 'armed' : ''}"
              style="--player-color:${p1.color}"
              data-winner="${p1.id}"
            >
              <small>${armedWinnerId === p1.id ? 'Toca para confirmar' : 'Ganó la ronda'}</small>
              <span>${escapeHtml(p1.name)}</span>
            </button>

            <button
              type="button"
              class="btn-winner ${armedWinnerId === p2.id ? 'armed' : ''}"
              style="--player-color:${p2.color}"
              data-winner="${p2.id}"
            >
              <small>${armedWinnerId === p2.id ? 'Toca para confirmar' : 'Ganó la ronda'}</small>
              <span>${escapeHtml(p2.name)}</span>
            </button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('#btn-toggle-answer').addEventListener('click', () => {
      sound.playTick(600);
      round.answerHidden = !round.answerHidden;
      store.save();
      render();
    });

    container.querySelector('#btn-skip-question').addEventListener('click', () => {
      sound.playSkip();
      armedWinnerId = null;
      if (armTimer) clearTimeout(armTimer);
      const { recycled } = store.skipCurrentQuestion();
      if (recycled) {
        showToast(`Mazo de "${category.name}" agotado: preguntas recicladas.`);
      }
      render();
    });

    container.querySelectorAll('.btn-winner').forEach((btn) => {
      btn.addEventListener('click', () => {
        const winnerId = btn.dataset.winner;
        if (armedWinnerId !== winnerId) {
          sound.playTick(740);
          armedWinnerId = winnerId;
          if (armTimer) clearTimeout(armTimer);
          armTimer = setTimeout(() => {
            armedWinnerId = null;
            render();
          }, 3500);
          render();
          return;
        }

        // Second tap confirms winner
        if (armTimer) clearTimeout(armTimer);
        sound.playVictory();
        store.resolveRoundWinner(winnerId);
        ctx.navigate('round_winner');
      });
    });
  }

  render();
}
