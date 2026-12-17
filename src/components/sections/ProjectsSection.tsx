import { useState } from 'react';
import {
  hasVisibleLinks,
  PORTFOLIO_CONFIG,
  type PortfolioProject,
} from '../../config/portfolio';
import { useExperience } from '../../context/ExperienceContext';
import { SHERLOCK_ILLUSTRATIVE_NODES } from '../../scenes/base/SceneModule';

interface ProjectsSectionProps {
  onOpenProjectDetail: (project: PortfolioProject) => void;
}

export function ProjectsSection({ onOpenProjectDetail }: ProjectsSectionProps) {
  const { discoveredEvidenceIndex } = useExperience();
  const [activeIllustrativeStep, setActiveIllustrativeStep] = useState<number>(0);

  const visibleProjects = PORTFOLIO_CONFIG.projects.filter((p) => p.enabled);

  return (
    <section id="projects" className="projects-chapter" aria-label="Featured Projects">
      {visibleProjects.map((project, idx) => {
        const isReversed = idx % 2 === 1;
        const linksAvailable = hasVisibleLinks(project.links);
        const sherlockNote =
          discoveredEvidenceIndex >= 0
            ? SHERLOCK_ILLUSTRATIVE_NODES[discoveredEvidenceIndex]
            : SHERLOCK_ILLUSTRATIVE_NODES[activeIllustrativeStep];

        const sceneKey =
          project.id === 'agentic-sherlock-ai'
            ? 'sherlock'
            : (project.id as 'phenopredict' | 'garuda' | 'signalrelay');

        return (
          <article
            key={project.id}
            id={`project-${project.id}`}
            data-scene-id={sceneKey}
            data-chapter-id="fruits"
            className={`chapter-section project-showcase-section ${
              isReversed ? 'is-reversed' : ''
            }`}
            data-accent={project.accent}
            aria-labelledby={`project-heading-${project.id}`}
          >
            <div className="genome-container">
              <div className="genome-grid project-showcase-grid">
                <div className="project-copy-col">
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

                  <h2 id={`project-heading-${project.id}`} className="section-headline">
                    {project.title}
                  </h2>

                  {project.fullTitle && (
                    <p className="project-full-title">{project.fullTitle}</p>
                  )}

                  <p className="editorial-lead">{project.shortDescription}</p>

                  {project.illustrativeDisclaimer && (
                    <div className="illustrative-badge">
                      {project.illustrativeDisclaimer}
                    </div>
                  )}

                  {project.id === 'garuda' && project.parts && (
                    <div className="garuda-split-blocks">
                      {project.parts.map((part) => (
                        <section key={part.id} className="garuda-subblock">
                          <h3 className="garuda-sub-title">{part.title}</h3>
                          <p className="garuda-sub-copy">{part.summary}</p>
                          <ul className="garuda-highlights">
                            {part.verifiedHighlights.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </section>
                      ))}
                    </div>
                  )}

                  {project.id === 'agentic-sherlock-ai' && (
                    <div className="sherlock-discovery-bar">
                      <span className="discovery-hint-label">
                        Evidence Node Inspection (Illustrative):
                      </span>
                      <div className="discovery-step-buttons">
                        {SHERLOCK_ILLUSTRATIVE_NODES.map((label, nIdx) => (
                          <button
                            key={label}
                            type="button"
                            className={`discovery-step-btn ${
                              (discoveredEvidenceIndex >= 0
                                ? discoveredEvidenceIndex
                                : activeIllustrativeStep) === nIdx
                                ? 'is-active'
                                : ''
                            }`}
                            onClick={() => setActiveIllustrativeStep(nIdx)}
                          >
                            0{nIdx + 1}
                          </button>
                        ))}
                      </div>
                      <p className="discovery-step-readout">{sherlockNote}</p>
                    </div>
                  )}

                  <ul className="tech-tag-row" aria-label={`${project.title} technologies`}>
                    {project.technologies.map((tech) => (
                      <li key={tech} className="tech-tag">
                        {tech}
                      </li>
                    ))}
                  </ul>

                  <div className="project-actions-row">
                    <a
                      href={`/projects/${project.slug}`}
                      data-cursor="project"
                      className="hero-primary-btn"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenProjectDetail(project);
                      }}
                    >
                      Explore Case Study
                    </a>

                    {linksAvailable && project.links.github && (
                      <a
                        href={project.links.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="nav-pill-btn"
                      >
                        GitHub
                      </a>
                    )}
                    {linksAvailable && project.links.live && (
                      <a
                        href={project.links.live}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="nav-pill-btn"
                      >
                        Live Demo
                      </a>
                    )}
                    {linksAvailable && project.links.docs && (
                      <a
                        href={project.links.docs}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="nav-pill-btn"
                      >
                        Docs
                      </a>
                    )}
                  </div>
                </div>

                <div className="project-visual-col" aria-hidden="true" />
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}
