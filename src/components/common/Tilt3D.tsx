// src/components/common/Tilt3D.tsx
import React, { useRef, useCallback } from 'react';
import clsx from 'clsx';

interface Tilt3DProps {
  children: React.ReactNode;
  className?: string;
  /** Max tilt rotation in degrees */
  max?: number;
  /** Slight scale-up applied on hover */
  scale?: number;
  glare?: boolean;
}

/**
 * Lightweight, dependency-free 3D tilt wrapper.
 * Tracks pointer position and rotates the child on X/Y axes for a
 * "physical card" feel. Falls back to a flat card on touch devices
 * (no mouse move events fire, and touch users don't want jitter).
 */
const Tilt3D: React.FC<Tilt3DProps> = ({
  children,
  className,
  max = 10,
  scale = 1.02,
  glare = true,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef<number | null>(null);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const el = ref.current;
      if (!el) return;
      if (frame.current) cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rotateY = (px - 0.5) * max * 2;
        const rotateX = (0.5 - py) * max * 2;
        el.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(${scale}, ${scale}, ${scale})`;
        el.style.setProperty('--glare-x', `${px * 100}%`);
        el.style.setProperty('--glare-y', `${py * 100}%`);
      });
    },
    [max, scale]
  );

  const handleMouseLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (frame.current) cancelAnimationFrame(frame.current);
    el.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
  }, []);

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={clsx('transition-transform duration-200 ease-out', className)}
      style={{ transformStyle: 'preserve-3d' }}
    >
      {glare && (
        <div className="tilt-card-glare pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 hover:opacity-100 transition-opacity duration-300" />
      )}
      {children}
    </div>
  );
};

export default Tilt3D;
