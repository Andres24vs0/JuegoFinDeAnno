// Centralized game state, localStorage persistence, question deck, and ranking logic
import { randomItem, uid } from './utils.js';

export const STORAGE_KEY = 'ultima_ronda_2026_state_v1';

export const COLOR_PALETTE = [
  '#FF2E93', // Rosa Neón
  '#FBBF24', // Dorado
  '#06B6D4', // Cian
  '#22C55E', // Verde Esmeralda
  '#A855F7', // Morado
  '#FB7185', // Coral
  '#38BDF8', // Azul Cielo
  '#F97316', // Naranja
  '#A3E635', // Lima
  '#E879F9', // Fucsia
  '#2DD4BF', // Turquesa
  '#FACC15', // Amarillo Eléctrico
  '#818CF8', // Índigo Claro
  '#34D399', // Menta
  '#EF4444'  // Rojo Vivo
];

export const RANDOM_CHOICE_ID = '__random__';

export function createInitialRound() {
  return {
    number: 1,
    p1Id: null,
    p2Id: null,
    drawDone: false,
    isFinalDuel: false,
    turn: 'p1', // 'p1' | 'p2'
    p1Choice: null,
    p2Choice: null,
    winningSlot: null, // 'p1' | 'p2'
    resolvedCategoryId: null,
    rouletteDone: false,
    currentQuestionId: null,
    roundSkipped: 0,
    answerHidden: false,
    roundWinnerId: null,
    roundLoserId: null
  };
}

export function createInitialState() {
  return {
    screen: 'home',
    hasStartedGame: false,
    muted: false,
    participants: [], // { id, name, color, losses, totalSkipped, isWinner, wonOrder }
    winnersOrder: [], // ordered array of participant IDs who won a round
    usedQuestionIds: [],
    round: createInitialRound()
  };
}

export const store = {
  state: createInitialState(),
  data: {
    categories: [],
    questions: []
  },
  listeners: new Set(),

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        this.state = {
          ...createInitialState(),
          ...parsed,
          round: {
            ...createInitialRound(),
            ...(parsed.round || {})
          }
        };
      }
    } catch {
      this.state = createInitialState();
    }
  },

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota issues silently
    }
  },

  setData(data) {
    this.data = data;
  },

  getCategory(categoryId) {
    return this.data.categories.find((c) => c.id === categoryId) || null;
  },

  getQuestion(questionId) {
    return this.data.questions.find((q) => q.id === questionId) || null;
  },

  getParticipant(id) {
    return this.state.participants.find((p) => p.id === id) || null;
  },

  getActiveParticipants() {
    return this.state.participants.filter((p) => !p.isWinner);
  },

  getUsedColors(excludeParticipantId = null) {
    return new Set(
      this.state.participants
        .filter((p) => p.id !== excludeParticipantId)
        .map((p) => p.color)
    );
  },

  getAvailableColors(excludeParticipantId = null) {
    const used = this.getUsedColors(excludeParticipantId);
    return COLOR_PALETTE.filter((c) => !used.has(c));
  },

  addParticipant(name, requestedColor = null) {
    const cleanName = name.trim();
    if (!cleanName) return { error: 'Escribe un nombre válido.' };
    if (this.state.participants.length >= 15) {
      return { error: 'Máximo 15 participantes por partida.' };
    }
    const available = this.getAvailableColors();
    if (available.length === 0) {
      return { error: 'No quedan colores disponibles.' };
    }

    let color = requestedColor;
    if (!color || !available.includes(color)) {
      color = randomItem(available);
    }

    const player = {
      id: uid('pl'),
      name: cleanName,
      color,
      losses: 0,
      totalSkipped: 0,
      isWinner: false,
      wonOrder: null
    };
    this.state.participants.push(player);
    this.save();
    return { player };
  },

  updateParticipant(id, { name, color }) {
    const p = this.getParticipant(id);
    if (!p) return { error: 'Participante no encontrado.' };
    if (typeof name === 'string') {
      const clean = name.trim();
      if (!clean) return { error: 'El nombre no puede estar vacío.' };
      p.name = clean;
    }
    if (color) {
      const used = this.getUsedColors(id);
      if (used.has(color)) return { error: 'Ese color ya está ocupado.' };
      p.color = color;
    }
    this.save();
    return { player: p };
  },

  removeParticipant(id) {
    this.state.participants = this.state.participants.filter((p) => p.id !== id);
    this.save();
  },

  hasResumableGame() {
    return this.state.hasStartedGame && this.state.participants.length >= 2;
  },

  startGameFromSetup() {
    this.state.hasStartedGame = true;
    this.state.winnersOrder = [];
    this.state.usedQuestionIds = [];
    this.state.participants.forEach((p) => {
      p.losses = 0;
      p.totalSkipped = 0;
      p.isWinner = false;
      p.wonOrder = null;
    });
    this.state.round = createInitialRound();
    this.state.screen = 'draw';
    this.save();
  },

  restartSamePlayers() {
    this.startGameFromSetup();
  },

  resetFullGame(targetScreen = 'setup') {
    const muted = this.state.muted;
    this.state = createInitialState();
    this.state.muted = muted;
    this.state.screen = targetScreen;
    this.save();
  },

  startNextRound() {
    const nextNum = (this.state.round?.number || 0) + 1;
    this.state.round = createInitialRound();
    this.state.round.number = nextNum;
    this.state.screen = 'draw';
    this.save();
  },

  // Strict non-repeating question selection per category
  drawQuestionForCategory(categoryId, excludeId = null) {
    const pool = this.data.questions.filter((q) => q.categoryId === categoryId);
    if (pool.length === 0) return { question: null, recycled: false };

    const usedSet = new Set(this.state.usedQuestionIds);
    let unused = pool.filter((q) => !usedSet.has(q.id));
    let recycled = false;

    if (unused.length === 0) {
      // Recycle only this category's deck
      recycled = true;
      const catIds = new Set(pool.map((q) => q.id));
      this.state.usedQuestionIds = this.state.usedQuestionIds.filter((id) => !catIds.has(id));
      unused = pool.length > 1 && excludeId
        ? pool.filter((q) => q.id !== excludeId)
        : pool;
    }

    const picked = randomItem(unused);
    if (picked) {
      this.state.usedQuestionIds.push(picked.id);
      this.state.round.currentQuestionId = picked.id;
      this.save();
    }
    return { question: picked, recycled };
  },

  skipCurrentQuestion() {
    const round = this.state.round;
    round.roundSkipped += 1;
    const res = this.drawQuestionForCategory(round.resolvedCategoryId, round.currentQuestionId);
    this.save();
    return res;
  },

  resolveRoundWinner(winnerId) {
    const round = this.state.round;
    const loserId = winnerId === round.p1Id ? round.p2Id : round.p1Id;
    const winner = this.getParticipant(winnerId);
    const loser = this.getParticipant(loserId);
    if (!winner || !loser) return;

    // Winner joins winners list & leaves future draws
    winner.isWinner = true;
    winner.wonOrder = this.state.winnersOrder.length + 1;
    this.state.winnersOrder.push(winner.id);

    // Loser gets +1 loss
    loser.losses += 1;

    // Both competitors add roundSkipped to their personal totalSkipped
    winner.totalSkipped += round.roundSkipped;
    loser.totalSkipped += round.roundSkipped;

    round.roundWinnerId = winner.id;
    round.roundLoserId = loser.id;
    this.state.screen = 'round_winner';
    this.save();
  },

  // Exact ranking calculation with tie detection
  computeRanking() {
    const winners = this.state.participants
      .filter((p) => p.isWinner)
      .sort((a, b) => {
        if (a.losses !== b.losses) return a.losses - b.losses;
        if (a.totalSkipped !== b.totalSkipped) return a.totalSkipped - b.totalSkipped;
        return (a.wonOrder || 0) - (b.wonOrder || 0);
      });

    const nonWinners = this.state.participants.filter((p) => !p.isWinner);

    const ranked = [];
    winners.forEach((p, idx) => {
      let rank = idx + 1;
      let isTied = false;
      if (idx > 0) {
        const prev = ranked[idx - 1];
        if (prev.player.losses === p.losses && prev.player.totalSkipped === p.totalSkipped) {
          rank = prev.rank;
          isTied = true;
          prev.isTied = true;
        }
      }
      ranked.push({
        player: p,
        rank,
        isTied,
        isLastNonWinner: false
      });
    });

    nonWinners.forEach((p, idx) => {
      ranked.push({
        player: p,
        rank: winners.length + idx + 1,
        isTied: false,
        isLastNonWinner: true
      });
    });

    return ranked;
  }
};
