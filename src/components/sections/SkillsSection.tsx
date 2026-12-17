import { PORTFOLIO_CONFIG } from '../../config/portfolio';
import { useExperience } from '../../context/ExperienceContext';

export function SkillsSection() {
  const {
    selectedSkillCategoryId,
    setSelectedSkillCategoryId,
    activeSkillOrb,
  } = useExperience();

  return (
    <section
      id="skills"
      data-scene-id="atoms"
      data-chapter-id="atoms"
      className="chapter-section skills-atom-section"
      aria-labelledby="skills-heading"
    >
      <div className="genome-container">
        <div className="genome-grid skills-grid">
          <div className="skills-copy-col">
            <div className="eyebrow-label">
              <span className="eyebrow-dot" aria-hidden="true" />
              <span>Chapter 05 — The Atomic System</span>
            </div>

            <h2 id="skills-heading" className="section-headline">
              Core engineering disciplines in orbit.
            </h2>

            <p className="editorial-lead">
              Select a discipline below or drag any orbiting glass orb in the molecular model to inspect its category.
            </p>

            {activeSkillOrb && (
              <div className="skill-orb-readout" role="status" aria-live="polite">
                <span className="skill-orb-cat">{activeSkillOrb.categoryName}</span>
                <span className="skill-orb-label">{activeSkillOrb.skillLabel}</span>
              </div>
            )}

            <div className="skills-catalog" role="list" aria-label="Technical skills by category">
              {PORTFOLIO_CONFIG.skills.map((category) => {
                const isSelected = selectedSkillCategoryId === category.id;
                return (
                  <section
                    key={category.id}
                    role="listitem"
                    className={`skill-category-block ${isSelected ? 'is-selected' : ''}`}
                    onMouseEnter={() => setSelectedSkillCategoryId(category.id)}
                    onMouseLeave={() => setSelectedSkillCategoryId(null)}
                  >
                    <button
                      type="button"
                      data-cursor="grab"
                      className="skill-category-btn"
                      aria-pressed={isSelected}
                      onClick={() =>
                        setSelectedSkillCategoryId(isSelected ? null : category.id)
                      }
                    >
                      {category.name}
                    </button>

                    <ul className="tech-tag-row" aria-label={category.name}>
                      {category.items.map((skill) => (
                        <li key={skill} className="tech-tag">
                          {skill}
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </div>

          <div className="skills-stage-col" aria-hidden="true">
            <span className="skills-interaction-hint">
              Drag glass orbs · Scroll stays fluid
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
