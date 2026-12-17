import { useEffect, useId, useRef } from 'react';
import { PORTFOLIO_CONFIG, type PortfolioProject } from '../../config/portfolio';

interface ProjectIndexDialogProps {
  open: boolean;
  onClose: () => void;
  onSelectProject: (project: PortfolioProject) => void;
  onOpenProjectDetail: (project: PortfolioProject) => void;
}

export function ProjectIndexDialog({
  open,
  onClose,
  onSelectProject,
  onOpenProjectDetail,
}: ProjectIndexDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Progressive fallback for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      pressedOutsideRef.current = isOutside(e);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutsideRef.current && isOutside(e) && dialog.open) {
        onClose();
      }
      pressedOutsideRef.current = false;
    };

    const onNativeClose = () => {
      onClose();
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    dialog.addEventListener('close', onNativeClose);

    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
      dialog.removeEventListener('close', onNativeClose);
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      className="project-index-dialog"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="project-index-inner">
        <div className="dialog-header-row">
          <div>
            <div className="eyebrow-label">
              <span className="eyebrow-dot" aria-hidden="true" />
              <span>World Atlas — Featured Projects</span>
            </div>
            <h1 id={titleId} className="dialog-title">
              Project Index
            </h1>
          </div>

          <button
            type="button"
            className="dialog-close-btn"
            onClick={onClose}
            aria-label="Close project index"
            autoFocus
          >
            Close
          </button>
        </div>

        <ul className="project-index-list">
          {PORTFOLIO_CONFIG.projects
            .filter((p) => p.enabled)
            .map((project) => (
            <li
              key={project.id}
              className="project-index-item"
              data-accent={project.accent}
            >
              <div className="project-index-top">
                <span className="project-index-code">
                  {project.code} · {project.environmentName}
                </span>
                {project.status !== 'ACTIVE' && (
                  <span
                    className={`project-status-badge ${
                      project.status === 'PLANNED' ? 'is-planned' : ''
                    }`}
                  >
                    {project.status}
                  </span>
                )}
              </div>

              <h2 className="project-index-title">{project.title}</h2>
              <p className="project-index-desc">{project.shortDescription}</p>

              <div className="project-index-bottom">
                <ul className="tech-tag-row" aria-label={`${project.title} technologies`}>
                  {project.technologies.map((tech) => (
                    <li key={tech} className="tech-tag">
                      {tech}
                    </li>
                  ))}
                </ul>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="nav-pill-btn"
                    onClick={() => {
                      onSelectProject(project);
                      onClose();
                    }}
                  >
                    Focus in Scene
                  </button>
                  <a
                    href={`/projects/${project.slug}`}
                    className="nav-pill-btn"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenProjectDetail(project);
                      onClose();
                    }}
                  >
                    Case Study
                  </a>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
