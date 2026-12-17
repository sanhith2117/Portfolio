import { useEffect, useRef } from 'react';
import { setupMasterScrollTimeline } from '../animations/masterTimeline';
import { AboutSection } from '../components/sections/AboutSection';
import { ContactSection } from '../components/sections/ContactSection';
import { HeroSection } from '../components/sections/HeroSection';
import { ProjectsSection } from '../components/sections/ProjectsSection';
import { SkillsSection } from '../components/sections/SkillsSection';
import { TreeSection } from '../components/sections/TreeSection';
import type { PortfolioProject } from '../config/portfolio';
import { useExperience } from '../context/ExperienceContext';

interface HomeExperienceProps {
  onSkipIntro: () => void;
  onFocusProject: (project: PortfolioProject) => void;
  onOpenProjectDetail: (project: PortfolioProject) => void;
  onGrowAgain: () => void;
}

export function HomeExperience({
  onSkipIntro,
  onFocusProject,
  onOpenProjectDetail,
  onGrowAgain,
}: HomeExperienceProps) {
  const mainRef = useRef<HTMLElement | null>(null);
  const {
    openProjectIndex,
    setScrollProgressDirect,
    setActiveChapter,
    setActiveSceneId,
    setActiveSceneOverride,
  } = useExperience();

  useEffect(() => {
    setActiveSceneOverride(null);
    const rootEl = mainRef.current;
    if (!rootEl) return;

    const timeline = setupMasterScrollTimeline({
      rootEl,
      onProgress: (p) => {
        setScrollProgressDirect(p);
      },
      onSectionChange: (sceneId, chapterId) => {
        setActiveSceneId(sceneId);
        setActiveChapter(chapterId);
      },
    });

    return () => {
      timeline.destroy();
    };
  }, [setActiveChapter, setActiveSceneId, setActiveSceneOverride, setScrollProgressDirect]);

  return (
    <main ref={mainRef} id="main-content" className="living-genome-main">
      <HeroSection onExploreProjects={openProjectIndex} onSkipIntro={onSkipIntro} />
      <AboutSection />
      <TreeSection
        onFocusProject={onFocusProject}
        onOpenProjectDetail={onOpenProjectDetail}
      />
      <ProjectsSection onOpenProjectDetail={onOpenProjectDetail} />
      <SkillsSection />
      <ContactSection onGrowAgain={onGrowAgain} />
    </main>
  );
}
