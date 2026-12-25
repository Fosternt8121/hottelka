import { useEffect, useMemo, useState } from 'react';

const COLORS = ['#ff4d8d', '#ffcf6e', '#7ef0d0', '#8fe3ff', '#c4a5ff', '#ffffff'];

interface Piece {
  id: number;
  left: number;
  dx: number;
  dy: number;
  rot: number;
  delay: number;
  size: number;
  color: string;
  round: boolean;
}

/** Небольшой залп конфетти поверх экрана. Запускается при изменении burst. */
export function Confetti({ burst }: { burst: number }) {
  const [pieces, setPieces] = useState<Piece[]>([]);

  useEffect(() => {
    if (burst <= 0) return;
    const count = 46;
    const next: Piece[] = Array.from({ length: count }, (_, i) => ({
      id: burst * 1000 + i,
      left: 12 + Math.random() * 76,
      dx: (Math.random() - 0.5) * 260,
      dy: -120 - Math.random() * 220,
      rot: (Math.random() - 0.5) * 720,
      delay: Math.random() * 90,
      size: 5 + Math.random() * 6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      round: Math.random() < 0.35,
    }));
    setPieces(next);
    const timer = window.setTimeout(() => setPieces([]), 1700);
    return () => window.clearTimeout(timer);
  }, [burst]);

  const style = useMemo(
    () =>
      pieces.map((p) => ({
        left: `${p.left}%`,
        width: p.size,
        height: p.round ? p.size : p.size * 1.9,
        background: p.color,
        borderRadius: p.round ? '50%' : 2,
        animationDelay: `${p.delay}ms`,
        ['--dx' as string]: `${p.dx}px`,
        ['--dy' as string]: `${p.dy}px`,
        ['--rot' as string]: `${p.rot}deg`,
      })),
    [pieces],
  );

  if (pieces.length === 0) return null;

  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <span key={p.id} className="confetti__piece" style={style[i]} />
      ))}
    </div>
  );
}
