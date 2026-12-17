import { useEffect, useId, useRef } from 'react';
import { PORTFOLIO_CONFIG } from '../../config/portfolio';
import { useExperience } from '../../context/ExperienceContext';

interface MobileNavDrawerProps {
  open: boolean;
  onClose: () => void;
  onNavigateSection: (anchor: string) => void;
  onOpenProjects: () => void;
  onSkipIntro: () => void;
}

export function MobileNavDrawer({
  open,
  onClose,
  onNavigateSection,
  onOpenProjects,
  onSkipIntro,
}: MobileNavDrawerProps) {
  const { isAudioEnabled, toggleAudio, prefersReducedMotion } = useExperience();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const sheetRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="mobile-drawer-dialog"
      aria-labelledby={titleId}
      onClick={handleBackdropClick}
    >
      <nav ref={sheetRef} className="mobile-drawer-sheet" aria-label="Mobile navigation">
        <div>
          <div className="dialog-header-row">
            <div>
              <div className="eyebrow-label">
                <span className="eyebrow-dot" aria-hidden="true" />
                <span>{PORTFOLIO_CONFIG.site.brandTitle}</span>
              </div>
              <h1 id={titleId} className="dialog-title" style={{ fontSize: '1.5rem' }}>
                {PORTFOLIO_CONFIG.identity.heroDisplayName}
              </h1>
            </div>

            <button
              type="button"
              className="dialog-close-btn"
              onClick={onClose}
              aria-label="Close navigation menu"
              autoFocus
            >
              Close
            </button>
          </div>

          <ul className="mobile-drawer-nav">
            <li>
              <a
                href="#about"
                className="mobile-drawer-link"
                onClick={(e) => {
                  e.preventDefault();
                  onClose();
                  onNavigateSection('#about');
                }}
              >
                <span>About</span>
                <span className="project-index-code">02</span>
              </a>
            </li>
            <li>
              <button
                type="button"
                className="mobile-drawer-link"
                onClick={() => {
                  onClose();
                  onOpenProjects();
                }}
              >
                <span>Projects</span>
                <span className="project-index-code">04</span>
              </button>
            </li>
            <li>
              <a
                href="#skills"
                className="mobile-drawer-link"
                onClick={(e) => {
                  e.preventDefault();
                  onClose();
                  onNavigateSection('#skills');
                }}
              >
                <span>Skills</span>
                <span className="project-index-code">05</span>
              </a>
            </li>
            <li>
              <a
                href="#contact"
                className="mobile-drawer-link"
                onClick={(e) => {
                  e.preventDefault();
                  onClose();
                  onNavigateSection('#contact');
                }}
              >
                <span>Contact</span>
                <span className="project-index-code">06</span>
              </a>
            </li>
          </ul>
        </div>

        <div style={{ display: 'grid', gap: '12px' }}>
          {!prefersReducedMotion && (
            <button
              type="button"
              className="nav-pill-btn"
              style={{ justifyContent: 'center' }}
              aria-pressed={isAudioEnabled}
              onClick={toggleAudio}
            >
              {isAudioEnabled ? 'Ambient Audio: On' : 'Ambient Audio: Off'}
            </button>
          )}
          <button
            type="button"
            className="hero-primary-btn"
            style={{ justifyContent: 'center' }}
            onClick={() => {
              onClose();
              onSkipIntro();
            }}
          >
            Skip Intro
          </button>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            {PORTFOLIO_CONFIG.identity.fullName}
          </p>
        </div>
      </nav>
    </dialog>
  );
}
