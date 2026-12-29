// Screen 5: Animación de Elección de Categoría (Estilo Mario Kart + encadenamiento Aleatorio)
import { store, RANDOM_CHOICE_ID } from '../state.js';
import { sound } from '../audio.js';
import { escapeHtml, randomItem, showToast } from '../utils.js';

export function renderCategoryRoulette(container, ctx) {
  const round = store.state.round;
  const p1 = store.getParticipant(round.p1Id);
  const p2 = store.getParticipant(round.p2Id);

  if (!p1 || !p2 || !round.p1Choice || !round.p2Choice) {
    ctx.navigate('category_select');
    return;
  }

  let cancelled = false;
  const timers = [];

  ctx.onCleanup(() => {
    cancelled = true;
    timers.forEach((t) => clearTimeout(t));
  });

  const schedule = (fn, ms) => {
    const id = setTimeout(() => {
      if (!cancelled) fn();
    }, ms);
    timers.push(id);
  };

  function getChoiceMeta(choiceId) {
    if (choiceId === RANDOM_CHOICE_ID) {
      return {
        id: RANDOM_CHOICE_ID,
        name: '¡Que Decida el Destino!',
        icon: '🎲',
        color: '#FBBF24'
      };
    }
    return store.getCategory(choiceId) || { id: choiceId, name: 'Categoría', icon: '✨', color: '#FBBF24' };
  }

  const c1 = getChoiceMeta(round.p1Choice);
  const c2 = getChoiceMeta(round.p2Choice);
  const sameFixedCategory = round.p1Choice === round.p2Choice && round.p1Choice !== RANDOM_CHOICE_ID;

  container.innerHTML = `
    <section class="screen roulette-screen">
      <div class="screen-header">
        <span class="screen-kicker">Selección Estilo Mario Kart</span>
        <h2 class="screen-title" id="roulette-title">
          ${sameFixedCategory ? '¡Coincidencia directa!' : 'Sorteando categoría...'}
        </h2>
        <p class="screen-subtitle" id="roulette-sub">
          ${sameFixedCategory ? 'Ambos eligieron la misma categoría.' : '¿Cuál de las dos opciones ganará?'}
        </p>
      </div>

      <div class="roulette-choices">
        <div class="choice-card" id="choice-card-p1" style="--player-color:${p1.color};--cat-color:${c1.color}">
          <span class="chooser-tag">
            <span class="color-dot" style="--dot-color:${p1.color};width:9px;height:9px;"></span>
            <span>${escapeHtml(p1.name)}</span>
          </span>
          <span class="choice-icon">${c1.icon}</span>
          <span class="choice-name">${escapeHtml(c1.name)}</span>
        </div>

        <div class="choice-card" id="choice-card-p2" style="--player-color:${p2.color};--cat-color:${c2.color}">
          <span class="chooser-tag">
            <span class="color-dot" style="--dot-color:${p2.color};width:9px;height:9px;"></span>
            <span>${escapeHtml(p2.name)}</span>
          </span>
          <span class="choice-icon">${c2.icon}</span>
          <span class="choice-name">${escapeHtml(c2.name)}</span>
        </div>
      </div>

      <div id="random-wheel-container"></div>
      <div id="winning-summary-container"></div>

      <div class="sticky-footer">
        <button type="button" class="btn btn-primary" id="btn-advance-question" disabled>
          ⚡ Avanzar a la pregunta
        </button>
      </div>
    </section>
  `;

  const cardP1 = container.querySelector('#choice-card-p1');
  const cardP2 = container.querySelector('#choice-card-p2');
  const titleEl = container.querySelector('#roulette-title');
  const subEl = container.querySelector('#roulette-sub');
  const wheelBox = container.querySelector('#random-wheel-container');
  const summaryBox = container.querySelector('#winning-summary-container');
  const advanceBtn = container.querySelector('#btn-advance-question');

  advanceBtn.addEventListener('click', () => {
    if (!round.resolvedCategoryId) return;
    sound.playSelect();
    round.roundSkipped = 0;
    round.answerHidden = false;
    const { recycled } = store.drawQuestionForCategory(round.resolvedCategoryId);
    if (recycled) {
      const cat = store.getCategory(round.resolvedCategoryId);
      showToast(`Mazo de "${cat ? cat.name : 'esta categoría'}" reciclado.`);
    }
    ctx.navigate('question');
  });

  function showFinalWinner(categoryId, winningSlot) {
    const cat = store.getCategory(categoryId);
    round.resolvedCategoryId = categoryId;
    round.winningSlot = winningSlot;
    round.rouletteDone = true;
    store.save();

    if (sameFixedCategory) {
      cardP1.classList.add('winner-card');
      cardP2.classList.add('winner-card');
    } else if (winningSlot === 'p1') {
      cardP1.classList.remove('focused');
      cardP1.classList.add('winner-card');
      cardP2.classList.remove('focused');
      cardP2.classList.add('dimmed');
    } else {
      cardP2.classList.remove('focused');
      cardP2.classList.add('winner-card');
      cardP1.classList.remove('focused');
      cardP1.classList.add('dimmed');
    }

    if (cat) {
      titleEl.textContent = '¡Categoría elegida!';
      subEl.textContent = 'Todo listo para lanzar la pregunta.';
      summaryBox.innerHTML = `
        <div class="winning-cat-summary" style="--cat-color:${cat.color}">
          <span style="font-size:2.2rem;line-height:1;">${cat.icon}</span>
          <strong style="font-family:var(--font-display);font-size:1.25rem;">${escapeHtml(cat.name)}</strong>
          <span style="font-size:0.86rem;color:var(--text-soft);">${escapeHtml(cat.description)}</span>
        </div>
      `;
      ctx.fireworks.burst(0.5, 0.22, 24, cat.color);
    }

    advanceBtn.disabled = false;
  }

  function runRandomCategoryWheel(winningSlot) {
    const categories = store.data.categories;
    const targetCat = randomItem(categories);
    titleEl.textContent = '🎲 ¡El destino decide!';
    subEl.textContent = 'Recorriendo las 5 categorías...';

    wheelBox.innerHTML = `
      <div class="glass-card random-wheel-box">
        <div class="random-wheel-grid">
          ${categories
            .map(
              (cat) => `
            <div class="wheel-item" data-cat="${cat.id}" style="--cat-color:${cat.color}">
              <span>${cat.icon}</span>
              <span>${escapeHtml(cat.name)}</span>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `;

    const items = Array.from(wheelBox.querySelectorAll('.wheel-item'));
    const targetIdx = categories.findIndex((c) => c.id === targetCat.id);
    const totalSteps = 15 + targetIdx; // ends cleanly on targetIdx
    let step = 0;

    function tick() {
      if (cancelled) return;
      const idx = step % categories.length;
      items.forEach((el, i) => el.classList.toggle('focused', i === idx));
      sound.playTick(540 + step * 18);

      if (step >= totalSteps) {
        sound.playLock();
        items.forEach((el, i) => {
          el.classList.remove('focused');
          el.classList.toggle('winner-card', i === targetIdx);
          el.classList.toggle('dimmed', i !== targetIdx);
        });
        schedule(() => showFinalWinner(targetCat.id, winningSlot), 340);
        return;
      }

      step += 1;
      const progress = step / totalSteps;
      const delay = Math.round(55 + progress * progress * 220);
      schedule(tick, delay);
    }

    schedule(tick, 220);
  }

  // If already resolved (e.g. reload), show immediately
  if (round.rouletteDone && round.resolvedCategoryId) {
    showFinalWinner(round.resolvedCategoryId, round.winningSlot || 'p1');
    return;
  }

  // Direct confirmation when both picked the same non-random category
  if (sameFixedCategory) {
    cardP1.classList.add('focused');
    cardP2.classList.add('focused');
    sound.playTick(700);
    schedule(() => {
      sound.playLock();
      showFinalWinner(round.p1Choice, 'p1');
    }, 520);
    return;
  }

  // Standard Mario Kart alternating tension between P1 and P2 cards
  const winningSlot = Math.random() < 0.5 ? 'p1' : 'p2';
  const baseSteps = 13;
  // Ensure parity ends on winningSlot (even -> p1, odd -> p2)
  const totalSteps =
    (winningSlot === 'p1' && baseSteps % 2 === 0) || (winningSlot === 'p2' && baseSteps % 2 === 1)
      ? baseSteps
      : baseSteps + 1;

  let step = 0;
  function alternate() {
    if (cancelled) return;
    const activeSlot = step % 2 === 0 ? 'p1' : 'p2';
    cardP1.classList.toggle('focused', activeSlot === 'p1');
    cardP2.classList.toggle('focused', activeSlot === 'p2');
    sound.playTick(activeSlot === 'p1' ? 580 : 690);

    if (step >= totalSteps) {
      sound.playLock();
      const winningChoice = winningSlot === 'p1' ? round.p1Choice : round.p2Choice;
      cardP1.classList.toggle('winner-card', winningSlot === 'p1');
      cardP2.classList.toggle('winner-card', winningSlot === 'p2');
      cardP1.classList.toggle('dimmed', winningSlot !== 'p1');
      cardP2.classList.toggle('dimmed', winningSlot !== 'p2');
      cardP1.classList.remove('focused');
      cardP2.classList.remove('focused');

      if (winningChoice === RANDOM_CHOICE_ID) {
        schedule(() => runRandomCategoryWheel(winningSlot), 460);
      } else {
        schedule(() => showFinalWinner(winningChoice, winningSlot), 340);
      }
      return;
    }

    step += 1;
    const progress = step / totalSteps;
    const delay = Math.round(60 + progress * progress * 240);
    schedule(alternate, delay);
  }

  schedule(alternate, 160);
}
