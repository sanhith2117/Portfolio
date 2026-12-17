import { PORTFOLIO_CONFIG } from '../../config/portfolio';
import { useExperience } from '../../context/ExperienceContext';
import { DNAProgressHelix } from './DNAProgressHelix';

interface NavigationProps {
  onNavigateHome: () => void;
  onNavigateSection: (anchor: string) => void;
  onSkipIntro: () => void;
}

export function Navigation({
  onNavigateHome,
  onNavigateSection,
  onSkipIntro,
}: NavigationProps) {
  const {
    activeChapter,
    scrollProgress,
    isProjectIndexOpen,
    openProjectIndex,
    isMobileNavOpen,
    openMobileNav,
    isAudioEnabled,
    toggleAudio,
    prefersReducedMotion,
  } = useExperience();

  const currentChapterDef =
    PORTFOLIO_CONFIG.chapters.find((c) => c.id === activeChapter) ??
    PORTFOLIO_CONFIG.chapters[0];

  return (
    <header className="genome-nav-header">
      <div className="genome-nav-bar">
        <a
          href="/"
          className="nav-brand"
          data-cursor="nav"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHome();
          }}
        >
          <span>{PORTFOLIO_CONFIG.site.brandTitle}</span>
          <span className="nav-brand-sep" aria-hidden="true">
            /
          </span>
          <span className="nav-brand-name">
            {PORTFOLIO_CONFIG.identity.heroDisplayName}
          </span>
        </a>

        <div className="nav-center-status">
          <div className="nav-chapter-indicator" aria-live="polite">
            <span className="nav-chapter-index">{currentChapterDef.index}</span>
            <span>{currentChapterDef.label}</span>
          </div>
          <DNAProgressHelix progress={scrollProgress} />
        </div>

        <nav className="nav-actions" aria-label="Primary">
          <ul className="nav-links">
            <li>
              <a
                href="#about"
                data-cursor="nav"
                className={`nav-link-btn ${activeChapter === 'cell' ? 'is-active' : ''}`}
                aria-current={activeChapter === 'cell' ? 'true' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateSection('#about');
                }}
              >
                About
              </a>
            </li>
            <li>
              <button
                type="button"
                data-cursor="project"
                className={`nav-link-btn ${
                  activeChapter === 'root' || activeChapter === 'fruits' ? 'is-active' : ''
                }`}
                aria-haspopup="dialog"
                aria-expanded={isProjectIndexOpen}
                onClick={openProjectIndex}
              >
                Projects
              </button>
            </li>
            <li>
              <a
                href="#skills"
                data-cursor="nav"
                className={`nav-link-btn ${activeChapter === 'atoms' ? 'is-active' : ''}`}
                aria-current={activeChapter === 'atoms' ? 'true' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateSection('#skills');
                }}
              >
                Skills
              </a>
            </li>
            <li>
              <a
                href="#contact"
                data-cursor="nav"
                className={`nav-link-btn ${activeChapter === 'rebirth' ? 'is-active' : ''}`}
                aria-current={activeChapter === 'rebirth' ? 'true' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateSection('#contact');
                }}
              >
                Contact
              </a>
            </li>
          </ul>

          {!prefersReducedMotion && (
            <button
              type="button"
              data-cursor="nav"
              className={`nav-pill-btn nav-audio-btn ${isAudioEnabled ? 'is-active' : ''}`}
              aria-pressed={isAudioEnabled}
              aria-label={isAudioEnabled ? 'Mute ambient audio' : 'Enable ambient audio'}
              onClick={toggleAudio}
            >
              {isAudioEnabled ? 'Sound On' : 'Sound Off'}
            </button>
          )}

          <button
            type="button"
            data-cursor="nav"
            className="nav-pill-btn nav-skip-desktop"
            onClick={onSkipIntro}
          >
            Skip Intro
          </button>

          <button
            type="button"
            className="nav-pill-btn nav-mobile-trigger"
            aria-label="Open navigation menu"
            aria-expanded={isMobileNavOpen}
            onClick={openMobileNav}
          >
            Menu
          </button>
        </nav>
      </div>
    </header>
  );
}
