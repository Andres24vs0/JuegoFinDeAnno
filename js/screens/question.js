// Screen 6: Pantalla de Pregunta (Panel del Game Master)
// Granular DOM updates: toggling answer, skipping question, or arming a winner never re-mounts the screen.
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

  // Mount static screen structure once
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
        <p class="question-prompt" id="question-prompt"></p>
        <ol class="question-items" id="question-items" hidden></ol>

        <div class="answer-box">
          <div class="answer-header">
            <span class="answer-label">✅ Respuesta Correcta (Game Master)</span>
            <button type="button" class="eye-btn" id="btn-toggle-answer"></button>
          </div>
          <div id="answer-body"></div>
        </div>
      </article>

      <button type="button" class="btn btn-secondary btn-sm" id="btn-skip-question">
        🔄 Cambiar pregunta (Saltar +1)
      </button>

      <div class="sticky-footer">
        <div class="winner-buttons">
          <button
            type="button"
            class="btn-winner"
            style="--player-color:${p1.color}"
            data-winner="${p1.id}"
          >
            <small>Ganó la ronda</small>
            <span>${escapeHtml(p1.name)}</span>
          </button>

          <button
            type="button"
            class="btn-winner"
            style="--player-color:${p2.color}"
            data-winner="${p2.id}"
          >
            <small>Ganó la ronda</small>
            <span>${escapeHtml(p2.name)}</span>
          </button>
        </div>
      </div>
    </section>
  `;

  const skipCounterEl = container.querySelector('#skip-counter');
  const promptEl = container.querySelector('#question-prompt');
  const itemsEl = container.querySelector('#question-items');
  const toggleAnswerBtn = container.querySelector('#btn-toggle-answer');
  const answerBodyEl = container.querySelector('#answer-body');
  const skipBtn = container.querySelector('#btn-skip-question');
  const winnerBtns = Array.from(container.querySelectorAll('.btn-winner'));

  function updateAnswerVisibility() {
    const question = store.getQuestion(round.currentQuestionId);
    const answerHidden = Boolean(round.answerHidden);

    toggleAnswerBtn.textContent = answerHidden ? '👁️ Mostrar' : '🙈 Ocultar';
    toggleAnswerBtn.setAttribute(
      'aria-label',
      answerHidden ? 'Mostrar respuesta' : 'Ocultar respuesta'
    );

    if (!question) {
      answerBodyEl.innerHTML = '';
      return;
    }

    if (answerHidden) {
      answerBodyEl.innerHTML = `<div class="answer-hidden-placeholder">Respuesta oculta temporalmente. Toca "Mostrar" para verla.</div>`;
    } else {
      answerBodyEl.innerHTML = `
        <p class="answer-text">${escapeHtml(question.answer)}</p>
        ${question.note ? `<p class="answer-note">💡 ${escapeHtml(question.note)}</p>` : ''}
      `;
    }
  }

  function updateQuestionContent() {
    const question = store.getQuestion(round.currentQuestionId);
    skipCounterEl.textContent = `Saltadas: ${round.roundSkipped}`;

    if (!question) {
      promptEl.textContent = 'No hay preguntas disponibles para esta categoría.';
      itemsEl.hidden = true;
      itemsEl.innerHTML = '';
      updateAnswerVisibility();
      return;
    }

    promptEl.textContent = question.prompt;
    const hasItems = Array.isArray(question.items) && question.items.length > 0;
    if (hasItems) {
      itemsEl.hidden = false;
      itemsEl.innerHTML = question.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
    } else {
      itemsEl.hidden = true;
      itemsEl.innerHTML = '';
    }

    updateAnswerVisibility();
  }

  function updateWinnerButtons() {
    winnerBtns.forEach((btn) => {
      const isArmed = armedWinnerId === btn.dataset.winner;
      btn.classList.toggle('armed', isArmed);
      const label = btn.querySelector('small');
      if (label) {
        label.textContent = isArmed ? 'Toca para confirmar' : 'Ganó la ronda';
      }
    });
  }

  // Event listeners attached once
  toggleAnswerBtn.addEventListener('click', () => {
    sound.playTick(600);
    round.answerHidden = !round.answerHidden;
    store.save();
    updateAnswerVisibility();
  });

  skipBtn.addEventListener('click', () => {
    sound.playSkip();
    armedWinnerId = null;
    if (armTimer) {
      clearTimeout(armTimer);
      armTimer = null;
    }
    const { recycled } = store.skipCurrentQuestion();
    if (recycled) {
      showToast(`Mazo de "${category.name}" agotado: preguntas recicladas.`);
    }
    updateQuestionContent();
    updateWinnerButtons();
  });

  winnerBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const winnerId = btn.dataset.winner;
      if (armedWinnerId !== winnerId) {
        sound.playTick(740);
        armedWinnerId = winnerId;
        if (armTimer) clearTimeout(armTimer);
        armTimer = setTimeout(() => {
          armedWinnerId = null;
          armTimer = null;
          updateWinnerButtons();
        }, 3500);
        updateWinnerButtons();
        return;
      }

      // Second tap confirms winner
      if (armTimer) clearTimeout(armTimer);
      sound.playVictory();
      store.resolveRoundWinner(winnerId);
      ctx.navigate('round_winner');
    });
  });

  // Initial granular sync
  updateQuestionContent();
  updateWinnerButtons();
}
