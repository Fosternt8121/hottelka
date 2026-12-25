import { useEffect, useRef } from 'react';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  alpha: number;
  color: string;
  star: boolean;
}

const COLORS = ['#ffffff', '#cfe9ff', '#ffe9f4', '#ffe2a8', '#d9c8ff'];

/** Мягкий снегопад с искорками на canvas. Не мешает кликам и почти не ест CPU. */
export function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let flakes: Flake[] = [];
    let raf = 0;
    let last = 0;

    const makeFlake = (randomY: boolean): Flake => {
      const star = Math.random() < 0.16;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -12,
        r: star ? 1.1 + Math.random() * 1.6 : 0.9 + Math.random() * 2.4,
        vy: 0.18 + Math.random() * 0.62,
        vx: (Math.random() - 0.5) * 0.28,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.6,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        star,
      };
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(90, Math.max(28, Math.round((width * height) / 26_000)));
      flakes = Array.from({ length: count }, () => makeFlake(true));
    };

    const drawStar = (f: Flake) => {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = f.color;
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.moveTo(0, -f.r * 2.6);
      ctx.lineTo(f.r * 0.7, -f.r * 0.7);
      ctx.lineTo(f.r * 2.6, 0);
      ctx.lineTo(f.r * 0.7, f.r * 0.7);
      ctx.lineTo(0, f.r * 2.6);
      ctx.lineTo(-f.r * 0.7, f.r * 0.7);
      ctx.lineTo(-f.r * 2.6, 0);
      ctx.lineTo(-f.r * 0.7, -f.r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const render = (t: number) => {
      const dt = Math.min(50, t - (last || t));
      last = t;
      const step = dt / 16.67;

      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        if (!reduce) {
          f.phase += 0.012 * step;
          f.x += (f.vx + Math.sin(f.phase) * 0.25) * step;
          f.y += f.vy * step;
          if (f.y > height + 16) {
            Object.assign(f, makeFlake(false));
            f.x = Math.random() * width;
          }
          if (f.x < -16) f.x = width + 16;
          if (f.x > width + 16) f.x = -16;
        }

        if (f.star) {
          drawStar(f);
        } else {
          ctx.save();
          ctx.globalAlpha = f.alpha * (0.75 + 0.25 * Math.sin(f.phase));
          ctx.fillStyle = f.color;
          ctx.shadowColor = f.color;
          ctx.shadowBlur = 7;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      if (!reduce) raf = requestAnimationFrame(render);
    };

    resize();
    render(performance.now());

    const onResize = () => resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas ref={canvasRef} className="snowfall" aria-hidden="true" />;
}
