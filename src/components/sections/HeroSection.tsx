import { PORTFOLIO_CONFIG } from '../../config/portfolio';
import { useExperience } from '../../context/ExperienceContext';
import { LineReveal } from '../typography/LineReveal';

interface HeroSectionProps {
  onExploreProjects: () => void;
  onSkipIntro: () => void;
}

export function HeroSection({ onExploreProjects, onSkipIntro }: HeroSectionProps) {
  const { introCompleted, prefersReducedMotion, discoveredCodon } = useExperience();
  const revealed = introCompleted || prefersReducedMotion;
  const { photoUrl, fullName } = PORTFOLIO_CONFIG.identity;

  const handleScrollToAbout = () => {
    document.getElementById('about')?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <div id="seed-runway" className="hero-scroll-runway">
      <section
        id="seed"
        data-scene-id="seed"
        data-chapter-id="seed"
        className="hero-seed-section"
        aria-labelledby="hero-display-title"
      >
        <div className="genome-container">
          <div className="genome-grid">
            <div className="hero-copy-col">
              <LineReveal visible={revealed} delayMs={0}>
                <div className="eyebrow-label hero-battle-eyebrow">
                  <span className="eyebrow-dot" aria-hidden="true" />
                  <span>World 01 — Tactical Frontier</span>
                </div>
              </LineReveal>

              <h1 id="hero-display-title" className="hero-display-name">
                <LineReveal visible={revealed} delayMs={90}>
                  {PORTFOLIO_CONFIG.identity.heroDisplayName}
                </LineReveal>
              </h1>

              <p className="hero-tagline">
                <LineReveal visible={revealed} delayMs={190}>
                  “{PORTFOLIO_CONFIG.identity.tagline}”
                </LineReveal>
              </p>

              <p className="hero-role-line">
                <LineReveal visible={revealed} delayMs={280}>
                  {PORTFOLIO_CONFIG.identity.roleLine}
                </LineReveal>
              </p>

              <LineReveal visible={revealed} delayMs={350}>
                <div className="hero-portrait-frame">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={fullName}
                      className="hero-portrait-img"
                    />
                  ) : (
                    <div
                      className="hero-portrait-placeholder"
                      role="img"
                      aria-label={`Identity badge placeholder for ${fullName}`}
                    >
                      <span className="portrait-placeholder-badge">ID</span>
                      <div className="portrait-placeholder-copy">
                        <strong>{fullName}</strong>
                        <span>Portrait placeholder · Set photoUrl in portfolio.ts</span>
                      </div>
                    </div>
                  )}
                </div>
              </LineReveal>

              <LineReveal visible={revealed} delayMs={420}>
                <div className="hero-controls-row">
                  <button
                    type="button"
                    data-cursor="project"
                    className="hero-primary-btn"
                    onClick={onExploreProjects}
                  >
                    View My Projects
                  </button>

                  <button
                    type="button"
                    data-cursor="project"
                    className="nav-pill-btn"
                    onClick={handleScrollToAbout}
                  >
                    Explore My Work
                  </button>

                  {!revealed && (
                    <button
                      type="button"
                      className="nav-pill-btn"
                      onClick={onSkipIntro}
                    >
                      Skip Intro
                    </button>
                  )}
                </div>
              </LineReveal>

              {discoveredCodon && (
                <div className="dna-discovery-chip" role="status" aria-live="polite">
                  <span className="dna-codon-badge">{discoveredCodon.codon}</span>
                  <span>{discoveredCodon.label}</span>
                </div>
              )}

              <LineReveal visible={revealed} delayMs={520}>
                <div className="hero-scroll-cue">
                  <span className="hero-scroll-line" aria-hidden="true" />
                  <span>Scroll to Enter</span>
                </div>
              </LineReveal>
            </div>

            <div className="hero-stage-spacer" aria-hidden="true" />
          </div>
        </div>
      </section>
    </div>
  );
}
