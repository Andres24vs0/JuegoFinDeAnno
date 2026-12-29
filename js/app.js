// Main application controller: data loading, routing, top bar, audio, wake lock, and PWA SW
import { store } from './state.js';
import { sound } from './audio.js';
import { FireworksCanvas } from './fireworks.js';
import { requestWakeLock, releaseWakeLock } from './wakelock.js';
import { closeModal, showToast } from './utils.js';

import { renderHome } from './screens/home.js';
import { renderSetup } from './screens/setup.js';
import { renderDraw } from './screens/draw.js';
import { renderCategorySelect } from './screens/categorySelect.js';
import { renderCategoryRoulette } from './screens/categoryRoulette.js';
import { renderQuestion } from './screens/question.js';
import { renderRoundWinner } from './screens/roundWinner.js';
import { renderRanking } from './screens/ranking.js';

const SCREENS = {
  home: renderHome,
  setup: renderSetup,
  draw: renderDraw,
  category_select: renderCategorySelect,
  category_roulette: renderCategoryRoulette,
  question: renderQuestion,
  round_winner: renderRoundWinner,
  ranking: renderRanking
};

const ACTIVE_GAME_SCREENS = new Set([
  'draw',
  'category_select',
  'category_roulette',
  'question',
  'round_winner',
  'ranking'
]);

const screenRoot = document.getElementById('screen-root');
const btnHome = document.getElementById('btn-home');
const btnAudio = document.getElementById('btn-audio');
const fireworks = new FireworksCanvas(document.getElementById('fireworks-canvas'));

let activeCleanup = null;
let currentMountedScreen = null;

function renderAudioIcon() {
  const muted = sound.isMuted();
  btnAudio.classList.toggle('muted', muted);
  btnAudio.setAttribute('aria-label', muted ? 'Activar sonido' : 'Silenciar sonido');
  btnAudio.title = muted ? 'Activar sonido' : 'Silenciar sonido';
  btnAudio.innerHTML = muted
    ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
         <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
         <line x1="23" y1="9" x2="17" y2="15"></line>
         <line x1="17" y1="9" x2="23" y2="15"></line>
       </svg>`
    : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
         <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
         <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
         <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
       </svg>`;
}

function navigate(screenName, { force = false } = {}) {
  const target = SCREENS[screenName] ? screenName : 'home';

  // Avoid unnecessary full re-mount if already mounted on the same screen
  if (!force && currentMountedScreen === target) {
    return;
  }

  if (typeof activeCleanup === 'function') {
    activeCleanup();
    activeCleanup = null;
  }
  closeModal();

  currentMountedScreen = target;
  store.state.screen = target;
  if (ACTIVE_GAME_SCREENS.has(target)) {
    store.state.lastActiveScreen = target;
    requestWakeLock();
  } else {
    releaseWakeLock();
  }
  store.save();

  // Hide Home button on home screen
  btnHome.classList.toggle('hidden-btn', target === 'home');

  const ctx = {
    navigate,
    fireworks,
    onCleanup(fn) {
      activeCleanup = fn;
    }
  };

  window.scrollTo({ top: 0, behavior: 'instant' });
  SCREENS[target](screenRoot, ctx);
}

btnHome.addEventListener('click', () => {
  sound.playTick(520);
  navigate('home');
});

btnAudio.addEventListener('click', () => {
  const nextMuted = !sound.isMuted();
  sound.setMuted(nextMuted);
  store.state.muted = nextMuted;
  store.save();
  renderAudioIcon();
  if (!nextMuted) sound.playTick(700);
  showToast(nextMuted ? '🔇 Sonido silenciado' : '🔊 Sonido activado', 1600);
});

async function bootstrap() {
  store.load();
  sound.setMuted(store.state.muted);
  renderAudioIcon();
  fireworks.start();

  // Register lightweight service worker for PWA installability
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  try {
    const res = await fetch('./data/questions.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    store.setData(data);
  } catch (err) {
    screenRoot.innerHTML = `
      <div class="glass-card" style="margin-top:24px;text-align:center;">
        <h2 style="margin-top:0;">No se pudieron cargar las preguntas</h2>
        <p style="color:var(--text-soft);">Verifica que la app se esté sirviendo por HTTP/HTTPS (GitHub Pages o servidor local) y que exista <code>./data/questions.json</code>.</p>
      </div>
    `;
    console.error('Error loading questions.json:', err);
    return;
  }

  // Resume saved screen safely
  const initialScreen = store.state.screen || 'home';
  if (ACTIVE_GAME_SCREENS.has(initialScreen) && !store.hasResumableGame()) {
    navigate('home');
  } else {
    navigate(initialScreen);
  }
}

bootstrap();
