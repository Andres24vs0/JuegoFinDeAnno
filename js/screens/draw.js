// Screen 3: Sorteo de 2 Participantes (Animación desacelerada + caso borde Duelo Final)
import { store } from '../state.js';
import { sound } from '../audio.js';
import { escapeHtml, getInitial, randomItem } from '../utils.js';

export function renderDraw(container, ctx) {
  const active = store.getActiveParticipants();

  // Safety check: if somehow <= 1 active, go straight to ranking
  if (active.length <= 1) {
    ctx.navigate('ranking');
    return;
  }

  const round = store.state.round;
  const isFinalDuel = active.length === 2;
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

  function renderLayout() {
    const p1 = store.getParticipant(round.p1Id);
    const p2 = store.getParticipant(round.p2Id);

    container.innerHTML = `
      <section class="screen draw-screen">
        <div class="screen-header">
          <span class="screen-kicker">Ronda ${round.number} · ${active.length} en juego</span>
          <h2 class="screen-title" id="draw-title">
            ${isFinalDuel ? '🔥 ¡Duelo Final!' : round.drawDone ? '¡Enfrentamiento listo!' : 'Sorteando competidores...'}
          </h2>
          <p class="screen-subtitle" id="draw-sub">
            ${
              isFinalDuel
                ? 'Solo quedan 2 participantes activos. ¡Todo se decide ahora!'
                : round.drawDone
                ? 'Prepárense para elegir categorías.'
                : 'El destino elige quién se enfrenta en esta ronda.'
            }
          </p>
        </div>

        ${isFinalDuel ? `<div class="final-duel-tag">⚡ Última Ronda Activa ⚡</div>` : ''}

        <div class="glass-card gold-edge matchup-banner">
          <div class="fighter-slot ${p1 ? 'active-slot' : ''}" id="slot-p1" style="--player-color:${p1 ? p1.color : 'rgba(255,255,255,0.2)'}">
            <div class="fighter-avatar">${p1 ? getInitial(p1.name) : '?'}</div>
            <div class="fighter-name">${p1 ? escapeHtml(p1.name) : 'Jugador 1'}</div>
          </div>
          <div class="vs-badge">VS</div>
          <div class="fighter-slot ${p2 ? 'active-slot' : ''}" id="slot-p2" style="--player-color:${p2 ? p2.color : 'rgba(255,255,255,0.2)'}">
            <div class="fighter-avatar">${p2 ? getInitial(p2.name) : '?'}</div>
            <div class="fighter-name">${p2 ? escapeHtml(p2.name) : 'Jugador 2'}</div>
          </div>
        </div>

        ${
          !isFinalDuel
            ? `
          <div class="draw-pool" id="draw-pool">
            ${active
              .map(
                (p) => `
              <div class="pool-chip ${
                round.drawDone
                  ? p.id === round.p1Id || p.id === round.p2Id
                    ? 'locked'
                    : 'dimmed'
                  : ''
              }" data-id="${p.id}" style="--player-color:${p.color}">
                <span class="color-dot" style="--dot-color:${p.color}"></span>
                <span class="chip-name">${escapeHtml(p.name)}</span>
              </div>
            `
              )
              .join('')}
          </div>
        `
            : ''
        }

        <div class="sticky-footer">
          <button type="button" class="btn btn-primary" id="btn-choose-categories" ${round.drawDone ? '' : 'disabled'}>
            🎯 Elegir Categorías
          </button>
        </div>
      </section>
    `;

    container.querySelector('#btn-choose-categories').addEventListener('click', () => {
      sound.playSelect();
      round.turn = 'p1';
      round.p1Choice = null;
      round.p2Choice = null;
      store.save();
      ctx.navigate('category_select');
    });
  }

  function updateSlot(slotId, player) {
    const slot = container.querySelector(`#${slotId}`);
    if (!slot || !player) return;
    slot.style.setProperty('--player-color', player.color);
    slot.classList.add('active-slot');
    slot.querySelector('.fighter-avatar').textContent = getInitial(player.name);
    slot.querySelector('.fighter-name').textContent = player.name;
  }

  function highlightChip(id, lockedIds = []) {
    const chips = container.querySelectorAll('.pool-chip');
    chips.forEach((chip) => {
      const cid = chip.dataset.id;
      chip.classList.toggle('highlight', cid === id);
      chip.classList.toggle('locked', lockedIds.includes(cid));
    });
  }

  function runDecelRoll(candidates, targetId, lockedIds, onDone, stepsCount = 14) {
    let step = 0;
    let lastId = null;

    function next() {
      if (cancelled) return;
      step += 1;
      const isLast = step >= stepsCount;
      let pick;
      if (isLast) {
        pick = candidates.find((c) => c.id === targetId) || candidates[0];
      } else {
        const others = candidates.length > 1 ? candidates.filter((c) => c.id !== lastId) : candidates;
        pick = randomItem(others);
      }
      lastId = pick.id;
      highlightChip(pick.id, lockedIds);
      sound.playTick(isLast ? 820 : 520 + step * 14);

      if (isLast) {
        sound.playLock();
        onDone(pick);
      } else {
        const progress = step / stepsCount;
        const delay = Math.round(55 + progress * progress * 220);
        schedule(next, delay);
      }
    }

    schedule(next, 140);
  }

  // If already drawn (e.g. after page reload), show result immediately
  if (round.drawDone && round.p1Id && round.p2Id) {
    renderLayout();
    return;
  }

  // Edge case: Final Duel (only 2 active participants left)
  if (isFinalDuel) {
    round.isFinalDuel = true;
    round.p1Id = null;
    round.p2Id = null;
    renderLayout();

    schedule(() => {
      round.p1Id = active[0].id;
      updateSlot('slot-p1', active[0]);
      sound.playLock();
    }, 320);

    schedule(() => {
      round.p2Id = active[1].id;
      round.drawDone = true;
      store.save();
      updateSlot('slot-p2', active[1]);
      sound.playVictory();
      ctx.fireworks.burst(0.5, 0.25, 28, '#FBBF24');
      const btn = container.querySelector('#btn-choose-categories');
      if (btn) btn.disabled = false;
    }, 820);
    return;
  }

  // Standard draw for 3+ active participants
  renderLayout();
  const chosen1 = randomItem(active);
  const remaining = active.filter((p) => p.id !== chosen1.id);
  const chosen2 = randomItem(remaining);

  runDecelRoll(
    active,
    chosen1.id,
    [],
    (p1) => {
      round.p1Id = p1.id;
      updateSlot('slot-p1', p1);
      highlightChip(null, [p1.id]);

      schedule(() => {
        runDecelRoll(
          remaining,
          chosen2.id,
          [p1.id],
          (p2) => {
            round.p2Id = p2.id;
            round.drawDone = true;
            store.save();
            updateSlot('slot-p2', p2);

            // Dim non-selected chips
            container.querySelectorAll('.pool-chip').forEach((chip) => {
              const cid = chip.dataset.id;
              chip.classList.remove('highlight');
              chip.classList.toggle('locked', cid === p1.id || cid === p2.id);
              chip.classList.toggle('dimmed', cid !== p1.id && cid !== p2.id);
            });

            const title = container.querySelector('#draw-title');
            const sub = container.querySelector('#draw-sub');
            if (title) title.textContent = '¡Enfrentamiento listo!';
            if (sub) sub.textContent = `${p1.name} vs ${p2.name} · ¡A elegir categorías!`;
            const btn = container.querySelector('#btn-choose-categories');
            if (btn) btn.disabled = false;
          },
          10
        );
      }, 420);
    },
    14
  );
}
