import { useEffect, useRef, useState } from 'react';
import { PORTFOLIO_CONFIG } from '../../config/portfolio';
import { useExperience } from '../../context/ExperienceContext';
import { LineReveal } from '../typography/LineReveal';

export function AboutSection() {
  const { prefersReducedMotion } = useExperience();
  const sectionRef = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState<boolean>(prefersReducedMotion);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || prefersReducedMotion) {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [prefersReducedMotion]);

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || e.pointerType !== 'mouse' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    cardRef.current.style.setProperty('--tilt-x', `${(-ny * 6).toFixed(2)}deg`);
    cardRef.current.style.setProperty('--tilt-y', `${(nx * 6).toFixed(2)}deg`);
  };

  const handleCardPointerLeave = () => {
    if (!cardRef.current) return;
    cardRef.current.style.setProperty('--tilt-x', '0deg');
    cardRef.current.style.setProperty('--tilt-y', '0deg');
  };

  const { photoUrl, fullName, about } = PORTFOLIO_CONFIG.identity;

  return (
    <section
      id="about"
      data-scene-id="cell"
      data-chapter-id="cell"
      ref={sectionRef}
      className="chapter-section about-cell-section"
      aria-labelledby="about-heading"
    >
      <div className="genome-container">
        <div className="genome-grid about-grid">
          <div className="about-visual-col">
            <div
              ref={cardRef}
              className="cell-portrait-card"
              onPointerMove={handleCardPointerMove}
              onPointerLeave={handleCardPointerLeave}
            >
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={fullName}
                  className="cell-portrait-img"
                  loading="lazy"
                />
              ) : (
                <div className="cell-abstract-placeholder" role="img" aria-label={`Abstract cellular emblem representing ${fullName}`}>
                  <svg
                    viewBox="0 0 280 320"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="cell-placeholder-svg"
                    aria-hidden="true"
                  >
                    <defs>
                      <radialGradient id="cellNucleus" cx="50%" cy="46%" r="50%">
                        <stop offset="0%" stopColor="#5CF2B0" stopOpacity="0.45" />
                        <stop offset="58%" stopColor="#142923" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#07110F" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    <circle cx="140" cy="150" r="115" fill="url(#cellNucleus)" />
                    <ellipse
                      cx="140"
                      cy="150"
                      rx="84"
                      ry="104"
                      stroke="#5CF2B0"
                      strokeOpacity="0.34"
                      strokeWidth="1.2"
                    />
                    <ellipse
                      cx="140"
                      cy="150"
                      rx="58"
                      ry="74"
                      stroke="#89BDA5"
                      strokeOpacity="0.28"
                      strokeWidth="1"
                      strokeDasharray="4 6"
                    />
                    <circle cx="140" cy="146" r="24" fill="#0E1F1B" stroke="#5CF2B0" strokeWidth="1.3" />
                    <circle cx="140" cy="146" r="8" fill="#5CF2B0" fillOpacity="0.85" />
                    <circle cx="96" cy="108" r="5" fill="#89BDA5" fillOpacity="0.7" />
                    <circle cx="188" cy="190" r="6" fill="#5CF2B0" fillOpacity="0.6" />
                    <path
                      d="M96 108C115 122 126 132 140 146M140 146C158 162 170 174 188 190"
                      stroke="#89BDA5"
                      strokeOpacity="0.45"
                      strokeWidth="1"
                    />
                  </svg>
                  <div className="cell-placeholder-caption">
                    <span className="eyebrow-label">
                      <span className="eyebrow-dot" aria-hidden="true" />
                      <span>Cellular Identity</span>
                    </span>
                    <span className="cell-placeholder-name">{fullName}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="about-copy-col">
            <LineReveal visible={inView} delayMs={0}>
              <div className="eyebrow-label">
                <span className="eyebrow-dot" aria-hidden="true" />
                <span>Chapter 02 — The Cellular World</span>
              </div>
            </LineReveal>

            <h2 id="about-heading" className="section-headline">
              <LineReveal visible={inView} delayMs={100}>
                Systems shaped from living structure.
              </LineReveal>
            </h2>

            <p className="editorial-lead">
              <LineReveal visible={inView} delayMs={200}>
                {about}
              </LineReveal>
            </p>

            <div className="education-timeline" aria-label="Education">
              <div className={`timeline-track-line ${inView ? 'is-illuminated' : ''}`} aria-hidden="true" />
              {PORTFOLIO_CONFIG.education.map((entry, idx) => (
                <article
                  key={`${entry.institution}-${entry.duration}`}
                  className={`timeline-node ${inView ? 'is-illuminated' : ''}`}
                >
                  <span className="timeline-dot" aria-hidden="true" />
                  <div className="timeline-meta">
                    <span className="timeline-duration">{entry.duration}</span>
                    <span className="timeline-score">{entry.scoreLabel}</span>
                  </div>
                  <h3 className="timeline-degree">
                    <LineReveal visible={inView} delayMs={280 + idx * 90}>
                      {entry.degree}
                    </LineReveal>
                  </h3>
                  <p className="timeline-institution">{entry.institution}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
