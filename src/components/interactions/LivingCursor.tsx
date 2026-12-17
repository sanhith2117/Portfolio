import { useEffect, useRef } from 'react';
import { PORTFOLIO_CONFIG } from '../../config/portfolio';
import { useExperience } from '../../context/ExperienceContext';

interface TrailDot {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  size: number;
}

type CursorMode = 'default' | 'project' | 'nav' | 'grab' | 'button';

/**
 * Custom desktop Living Cursor: central emerald light point, soft outer ring,
 * short-lived particle trail, magnetic attraction around interactive targets,
 * and automatic disabling on touch devices or reduced-motion settings.
 */
export function LivingCursor() {
  const { prefersReducedMotion } = useExperience();
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!PORTFOLIO_CONFIG.features.enableCustomCursor || prefersReducedMotion) {
      return;
    }

    const finePointer =
      window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!finePointer) {
      return;
    }

    const dotEl = dotRef.current;
    const ringEl = ringRef.current;
    const trailCanvas = canvasRef.current;
    if (!dotEl || !ringEl || !trailCanvas) return;

    const ctx = trailCanvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      trailCanvas.width = Math.round(window.innerWidth * dpr);
      trailCanvas.height = Math.round(window.innerHeight * dpr);
      trailCanvas.style.width = `${window.innerWidth}px`;
      trailCanvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let visible = false;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.5;
    let curX = targetX;
    let curY = targetY;
    let ringX = targetX;
    let ringY = targetY;
    let lastEmitX = targetX;
    let lastEmitY = targetY;
    let mode: CursorMode = 'default';
    let rafId: number | null = null;
    let lastTime = performance.now();
    const trail: TrailDot[] = [];

    const resolveTargetMode = (target: EventTarget | null): { mode: CursorMode; el: HTMLElement | null } => {
      if (!(target instanceof Element)) return { mode: 'default', el: null };
      const cursorEl = target.closest('[data-cursor], a, button') as HTMLElement | null;
      if (!cursorEl) return { mode: 'default', el: null };

      const attr = cursorEl.getAttribute('data-cursor');
      if (attr === 'project' || attr === 'nav' || attr === 'grab' || attr === 'button') {
        return { mode: attr, el: cursorEl };
      }
      if (cursorEl.closest('nav')) return { mode: 'nav', el: cursorEl };
      return { mode: 'button', el: cursorEl };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;

      const resolved = resolveTargetMode(e.target);
      mode = resolved.mode;

      // Subtle magnetic pull toward interactive controls without hijacking click precision
      if (resolved.el) {
        const rect = resolved.el.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const pull = mode === 'project' ? 0.18 : 0.12;
        targetX = e.clientX + (cx - e.clientX) * pull;
        targetY = e.clientY + (cy - e.clientY) * pull;
      } else {
        targetX = e.clientX;
        targetY = e.clientY;
      }

      if (!visible) {
        visible = true;
        curX = ringX = lastEmitX = targetX;
        curY = ringY = lastEmitY = targetY;
        dotEl.style.opacity = '1';
        ringEl.style.opacity = '1';
      }

      const dist = Math.hypot(e.clientX - lastEmitX, e.clientY - lastEmitY);
      if (dist >= 10) {
        trail.push({
          x: e.clientX,
          y: e.clientY,
          life: 0,
          maxLife: 0.36,
          size: mode === 'default' ? 1.8 : 2.5,
        });
        if (trail.length > 22) trail.shift();
        lastEmitX = e.clientX;
        lastEmitY = e.clientY;
      }
    };

    const onPointerLeave = () => {
      visible = false;
      dotEl.style.opacity = '0';
      ringEl.style.opacity = '0';
    };

    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const dotEase = 1 - Math.exp(-26 * dt);
      const ringEase = 1 - Math.exp(-13 * dt);

      curX += (targetX - curX) * dotEase;
      curY += (targetY - curY) * dotEase;
      ringX += (targetX - ringX) * ringEase;
      ringY += (targetY - ringY) * ringEase;

      dotEl.style.transform = `translate3d(${curX}px, ${curY}px, 0) translate(-50%, -50%)`;
      ringEl.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      ringEl.dataset.mode = mode;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = trail.length - 1; i >= 0; i--) {
        const p = trail[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          trail.splice(i, 1);
          continue;
        }
        const alpha = (1 - p.life / p.maxLife) * 0.42;
        ctx.fillStyle = `rgba(92, 242, 176, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - (p.life / p.maxLife) * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
    };
  }, [prefersReducedMotion]);

  if (!PORTFOLIO_CONFIG.features.enableCustomCursor || prefersReducedMotion) {
    return null;
  }

  return (
    <div className="living-cursor-layer" aria-hidden="true">
      <canvas ref={canvasRef} className="living-cursor-trail" />
      <div ref={ringRef} className="living-cursor-ring" data-mode="default" />
      <div ref={dotRef} className="living-cursor-dot" />
    </div>
  );
}
