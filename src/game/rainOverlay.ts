/**
 * Lightweight 2D Canvas Cockpit Canopy Rain & Glass Reflection Renderer
 * Renders realistic wind-sheared rain droplets, streaking water trails,
 * and subtle environmental canopy glare driven by airspeed, bank angle,
 * G-load, and dynamic weather intensity.
 */

interface RainDrop {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  streakLen: number;
  alpha: number;
  life: number;
}

const MAX_DROPS = 95;

export class CockpitRainRenderer {
  private drops: RainDrop[] = [];
  private width = 0;
  private height = 0;

  constructor() {
    for (let i = 0; i < MAX_DROPS; i++) {
      this.drops.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.5 + Math.random() * 2.6,
        vx: 0,
        vy: 0,
        streakLen: 0,
        alpha: 0,
        life: Math.random(),
      });
    }
  }

  public updateAndDraw(
    canvas: HTMLCanvasElement,
    dt: number,
    rainIntensity: number,
    speedNorm: number,
    rollRad: number,
    sunGlareColor: string
  ): void {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (w !== this.width || h !== this.height) {
      canvas.width = w;
      canvas.height = h;
      this.width = w;
      this.height = h;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    // Subtle curved canopy windshield environmental reflection arc
    const glareGrad = ctx.createLinearGradient(0, 0, w * 0.85, h * 0.45);
    glareGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    glareGrad.addColorStop(0.42, sunGlareColor);
    glareGrad.addColorStop(0.68, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glareGrad;
    ctx.fillRect(0, 0, w, h * 0.48);

    if (rainIntensity <= 0.02) return;

    const activeCount = Math.floor(MAX_DROPS * Math.min(1, rainIntensity * 1.1));
    const cx = w * 0.5;
    const cy = h * 0.42;
    const windSpeed = 0.22 + speedNorm * 0.85;
    const rollSin = Math.sin(rollRad) * 0.45;

    ctx.lineCap = 'round';

    for (let i = 0; i < activeCount; i++) {
      const d = this.drops[i];
      d.life -= dt * (0.45 + rainIntensity * 0.55);

      // Airflow pushes droplets radially upward and outward along the bubble canopy
      const dx = d.x * w - cx;
      const dy = d.y * h - cy;
      const dist = Math.hypot(dx, dy) + 40;
      const radX = (dx / dist) * windSpeed * 0.42 + rollSin * 0.35;
      const radY = (dy / dist) * windSpeed * 0.36 - windSpeed * 0.48;

      d.vx = d.vx * 0.85 + radX * 0.15;
      d.vy = d.vy * 0.85 + radY * 0.15;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.streakLen = Math.min(48, Math.hypot(d.vx * w, d.vy * h) * 0.065);

      if (d.life <= 0 || d.x < -0.05 || d.x > 1.05 || d.y < -0.05 || d.y > 1.05) {
        d.x = 0.06 + Math.random() * 0.88;
        d.y = 0.12 + Math.random() * 0.78;
        d.r = 1.4 + Math.random() * 2.5;
        d.vx = 0;
        d.vy = 0;
        d.life = 0.65 + Math.random() * 1.2;
      }

      const px = d.x * w;
      const py = d.y * h;
      const fade = Math.min(1, d.life * 2.4) * Math.min(1, rainIntensity * 1.25);

      // Water streak tail
      if (d.streakLen > 3) {
        const tailX = px - d.vx * 45;
        const tailY = py - d.vy * 45;
        const grad = ctx.createLinearGradient(px, py, tailX, tailY);
        grad.addColorStop(0, `rgba(215, 238, 255, ${0.42 * fade})`);
        grad.addColorStop(1, 'rgba(180, 215, 240, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = d.r * 0.9;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
      }

      // Refractive droplet bead with tiny specular highlight
      ctx.fillStyle = `rgba(210, 235, 255, ${0.32 * fade})`;
      ctx.beginPath();
      ctx.arc(px, py, d.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${0.65 * fade})`;
      ctx.beginPath();
      ctx.arc(px - d.r * 0.3, py - d.r * 0.3, Math.max(0.6, d.r * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
