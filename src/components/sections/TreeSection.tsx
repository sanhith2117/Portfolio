import { PORTFOLIO_CONFIG, type PortfolioProject } from '../../config/portfolio';
import { useExperience } from '../../context/ExperienceContext';

interface TreeSectionProps {
  onFocusProject: (project: PortfolioProject) => void;
  onOpenProjectDetail: (project: PortfolioProject) => void;
}

export function TreeSection({
  onFocusProject,
  onOpenProjectDetail,
}: TreeSectionProps) {
  const { hoveredTreeProjectIndex, setHoveredTreeProjectIndex } = useExperience();
  const activeProject =
    hoveredTreeProjectIndex >= 0
      ? PORTFOLIO_CONFIG.projects[hoveredTreeProjectIndex] ?? null
      : null;

  return (
    <section
      id="roots"
      data-scene-id="root"
      data-chapter-id="root"
      className="chapter-section root-tree-section"
      aria-labelledby="roots-heading"
    >
      <div className="genome-container">
        <div className="genome-grid">
          <div className="tree-copy-col">
            <div className="eyebrow-label">
              <span className="eyebrow-dot" aria-hidden="true" />
              <span>Worlds Atlas — Root Pathways</span>
            </div>

            <h2 id="roots-heading" className="section-headline">
              Distinct living worlds, connected by one journey.
            </h2>

            <p className="editorial-lead">
              Select a root branch to focus its portal, jump directly to its full case study, or continue scrolling to travel into each 3D world.
            </p>

            <ul className="tree-accessible-list" aria-label="Portfolio project worlds">
              {PORTFOLIO_CONFIG.projects
                .filter((p) => p.enabled)
                .map((project, idx) => {
                const isSelected = hoveredTreeProjectIndex === idx;
                return (
                  <li
                    key={project.id}
                    className={`tree-root-row ${isSelected ? 'is-active' : ''}`}
                    data-accent={project.accent}
                    onMouseEnter={() => setHoveredTreeProjectIndex(idx)}
                    onMouseLeave={() => setHoveredTreeProjectIndex(-1)}
                  >
                    <button
                      type="button"
                      data-cursor="project"
                      className="tree-root-trigger"
                      onFocus={() => setHoveredTreeProjectIndex(idx)}
                      onBlur={() => setHoveredTreeProjectIndex(-1)}
                      onClick={() => onFocusProject(project)}
                    >
                      <span className="tree-root-index">{project.code}</span>
                      <span className="tree-root-title-wrap">
                        <span className="tree-root-title">{project.title}</span>
                        {project.status !== 'ACTIVE' && (
                          <span className="project-status-badge is-planned">
                            {project.status}
                          </span>
                        )}
                      </span>
                      <span className="tree-root-desc">{project.shortDescription}</span>
                    </button>
                    <a
                      href={`/projects/${project.slug}`}
                      data-cursor="project"
                      className="tree-root-detail-link"
                      aria-label={`Open ${project.title} case study`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenProjectDetail(project);
                      }}
                    >
                      Details
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="tree-stage-col">
            {activeProject && (
              <div className="tree-fruit-callout" role="status" aria-live="polite" data-accent={activeProject.accent}>
                <div className="tree-callout-eyebrow">
                  {activeProject.code} · {activeProject.environmentName}
                </div>
                <div className="tree-callout-title">{activeProject.title}</div>
                <p className="tree-callout-desc">{activeProject.shortDescription}</p>
                <div className="tree-callout-actions">
                  <button
                    type="button"
                    className="nav-pill-btn"
                    onClick={() => onFocusProject(activeProject)}
                  >
                    Enter Environment
                  </button>
                  <a
                    href={`/projects/${activeProject.slug}`}
                    className="nav-pill-btn"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenProjectDetail(activeProject);
                    }}
                  >
                    Case Study
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
