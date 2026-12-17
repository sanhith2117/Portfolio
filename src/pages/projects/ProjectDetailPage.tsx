import { useEffect } from 'react';
import { ProjectArchitectureDiagram } from '../../components/diagrams/ProjectArchitectureDiagram';
import { hasVisibleLinks, PORTFOLIO_CONFIG } from '../../config/portfolio';
import { useExperience, type SceneId } from '../../context/ExperienceContext';

interface ProjectDetailPageProps {
  slug: string;
  onBackHome: () => void;
}

export function ProjectDetailPage({ slug, onBackHome }: ProjectDetailPageProps) {
  const { setActiveSceneOverride } = useExperience();
  const project = PORTFOLIO_CONFIG.projects.find((p) => p.slug === slug);

  useEffect(() => {
    if (!project) return;
    const mapped: SceneId =
      project.id === 'agentic-sherlock-ai'
        ? 'sherlock'
        : (project.id as SceneId);
    setActiveSceneOverride(mapped);
    return () => setActiveSceneOverride(null);
  }, [project, setActiveSceneOverride]);

  if (!project) return null;

  const linksVisible = hasVisibleLinks(project.links);

  return (
    <main
      id="main-content"
      className="project-detail-page"
      data-accent={project.accent}
    >
      {/* Upper Cinematic 3D Stage & Introduction */}
      <section className="project-detail-hero" aria-labelledby="detail-project-title">
        <div className="genome-container">
          <div className="genome-grid project-detail-hero-grid">
            <div className="project-detail-intro-col">
              <button
                type="button"
                data-cursor="nav"
                className="nav-pill-btn"
                onClick={onBackHome}
                style={{ alignSelf: 'flex-start' }}
              >
                &larr; Return to Living Genome
              </button>

              <div className="project-meta-top">
                <span className="eyebrow-label">
                  <span className="eyebrow-dot" aria-hidden="true" />
                  <span>
                    {project.code} · {project.environmentName}
                  </span>
                </span>
                {project.status !== 'ACTIVE' && (
                  <span className="project-status-badge is-planned">
                    {project.status}
                  </span>
                )}
              </div>

              <h1 id="detail-project-title" className="detail-display-title">
                {project.title}
              </h1>

              {project.fullTitle && (
                <p className="project-full-title">{project.fullTitle}</p>
              )}

              <p className="editorial-lead">{project.shortDescription}</p>

              {project.illustrativeDisclaimer && (
                <div className="illustrative-badge">
                  {project.illustrativeDisclaimer}
                </div>
              )}

              <ul className="tech-tag-row" aria-label="Technologies used">
                {project.technologies.map((tech) => (
                  <li key={tech} className="tech-tag">
                    {tech}
                  </li>
                ))}
              </ul>

              {linksVisible && (
                <div className="project-actions-row">
                  {project.links.github && (
                    <a
                      href={project.links.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hero-primary-btn"
                    >
                      GitHub Repository
                    </a>
                  )}
                  {project.links.live && (
                    <a
                      href={project.links.live}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="nav-pill-btn"
                    >
                      Live Demo
                    </a>
                  )}
                  {project.links.docs && (
                    <a
                      href={project.links.docs}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="nav-pill-btn"
                    >
                      Documentation
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="project-detail-stage-spacer" aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* Editorial Case Study Body */}
      <div className="genome-container project-detail-body">
        <div className="detail-sections-stack">
          <section className="detail-block" aria-labelledby="sec-overview">
            <h2 id="sec-overview" className="detail-section-title">
              Project Overview
            </h2>
            <p className="detail-section-copy">{project.overview}</p>
          </section>

          {project.id === 'garuda' && project.parts && (
            <section className="detail-block" aria-labelledby="sec-garuda-parts">
              <h2 id="sec-garuda-parts" className="detail-section-title">
                Separated Operational Systems
              </h2>
              <div className="garuda-split-blocks">
                {project.parts.map((part) => (
                  <article key={part.id} className="garuda-subblock">
                    <h3 className="garuda-sub-title">{part.title}</h3>
                    <p className="garuda-sub-copy">{part.summary}</p>
                    <ul className="garuda-highlights">
                      {part.verifiedHighlights.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </section>
          )}

          <div className="detail-two-col">
            <section className="detail-block" aria-labelledby="sec-problem">
              <h2 id="sec-problem" className="detail-section-title">
                Problem
              </h2>
              <p className="detail-section-copy">
                {project.problem ??
                  'Detailed problem framing pending author confirmation in src/config/portfolio.ts.'}
              </p>
            </section>

            <section className="detail-block" aria-labelledby="sec-approach">
              <h2 id="sec-approach" className="detail-section-title">
                Approach
              </h2>
              <p className="detail-section-copy">
                {project.approach ??
                  'Detailed engineering approach pending author confirmation in src/config/portfolio.ts.'}
              </p>
            </section>
          </div>

          <section className="detail-block" aria-label="System Architecture Diagram">
            <ProjectArchitectureDiagram slug={project.slug} />
          </section>

          <div className="detail-two-col">
            <section className="detail-block" aria-labelledby="sec-contrib">
              <h2 id="sec-contrib" className="detail-section-title">
                My Contribution
              </h2>
              <p className="detail-section-copy">
                {project.myContribution ??
                  'Individual contributions are separated from team-level components and await specific scope details from Sanhith.'}
              </p>
            </section>

            <section className="detail-block" aria-labelledby="sec-decisions">
              <h2 id="sec-decisions" className="detail-section-title">
                Technology &amp; Technical Decisions
              </h2>
              <ul className="tech-tag-row" style={{ marginTop: '8px' }}>
                {project.technologies.map((tech) => (
                  <li key={tech} className="tech-tag">
                    {tech}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="detail-two-col">
            <section className="detail-block" aria-labelledby="sec-results">
              <h2 id="sec-results" className="detail-section-title">
                Verified Results
              </h2>
              {project.verifiedResults.length > 0 ? (
                <ul className="garuda-highlights">
                  {project.verifiedResults.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              ) : (
                <p className="detail-section-copy">
                  {project.id === 'garuda'
                    ? 'Leave Management verified metrics: 30/30 automated tests passing and 0% request failures with 50 concurrent users. Gate Security operated across 4 institutions.'
                    : 'No unverified benchmarks are displayed; awaiting verified metrics from Sanhith.'}
                </p>
              )}
            </section>

            <section className="detail-block" aria-labelledby="sec-lessons">
              <h2 id="sec-lessons" className="detail-section-title">
                Challenges &amp; Lessons
              </h2>
              <p className="detail-section-copy">
                {project.challengesAndLessons ??
                  'Challenges and engineering lessons pending author confirmation in src/config/portfolio.ts.'}
              </p>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
