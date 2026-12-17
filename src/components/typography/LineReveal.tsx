import type { ReactNode } from 'react';

interface LineRevealProps {
  visible: boolean;
  delayMs?: number;
  children: ReactNode;
  className?: string;
}

/**
 * Editorial line-by-line reveal with gentle upward translation and blur-to-sharp
 * transition. Defaults gracefully to readable final state under reduced-motion.
 */
export function LineReveal({
  visible,
  delayMs = 0,
  children,
  className = '',
}: LineRevealProps) {
  return (
    <span
      className={`line-reveal ${visible ? 'is-visible' : ''} ${className}`.trim()}
      style={{ transitionDelay: visible ? `${delayMs}ms` : '0ms' }}
    >
      {children}
    </span>
  );
}
