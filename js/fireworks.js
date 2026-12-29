// Lightweight ambient + celebratory fireworks on <canvas>

const PALETTE = ['#FBBF24', '#FF2E93', '#06B6D4', '#A855F7', '#22C55E', '#FDE68A', '#FB7185'];

export class FireworksCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.particles = [];
    this.running = false;
    this.lastAutoBurst = 0;
    this.width = 0;
    this.height = 0;
    this._onResize = this._resize.bind(this);
    this._loop = this._tick.bind(this);
  }

  start() {
    if (!this.ctx || this.running) return;
    this.running = true;
    this._resize();
    window.addEventListener('resize', this._onResize);
    // Initial gentle burst
    setTimeout(() => this.burst(0.28, 0.24), 450);
    setTimeout(() => this.burst(0.75, 0.2), 1200);
    requestAnimationFrame(this._loop);
  }

  _resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  burst(xRatio = null, yRatio = null, count = 24, customColor = null) {
    if (!this.ctx) return;
    const x = (xRatio !== null ? xRatio : 0.14 + Math.random() * 0.72) * this.width;
    const y = (yRatio !== null ? yRatio : 0.1 + Math.random() * 0.36) * this.height;
    const color = customColor || PALETTE[Math.floor(Math.random() * PALETTE.length)];

    // Cap total particles for smooth mobile performance
    if (this.particles.length > 140) {
      this.particles.splice(0, this.particles.length - 100);
    }

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = 1.1 + Math.random() * 2.5;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 0.92,
        decay: 0.013 + Math.random() * 0.012,
        size: 1.5 + Math.random() * 1.8,
        color
      });
    }
  }

  celebrate(accentColor = null) {
    this.burst(0.25, 0.22, 30, accentColor || '#FBBF24');
    setTimeout(() => this.burst(0.75, 0.18, 30, '#FF2E93'), 220);
    setTimeout(() => this.burst(0.5, 0.26, 34, accentColor || '#06B6D4'), 480);
  }

  _tick(now) {
    if (!this.running) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle periodic ambient firework every ~2.8s
    if (!document.hidden && now - this.lastAutoBurst > 2800) {
      this.lastAutoBurst = now;
      this.burst();
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.028; // gentle gravity
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.alpha -= p.decay;

      if (p.alpha <= 0.02) {
        this.particles.splice(i, 1);
        continue;
      }

      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(this._loop);
  }
}
