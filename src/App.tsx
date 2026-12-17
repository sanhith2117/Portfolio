import { useCallback, useEffect } from 'react';
import { LivingCursor } from './components/interactions/LivingCursor';
import { MobileNavDrawer } from './components/navigation/MobileNavDrawer';
import { Navigation } from './components/navigation/Navigation';
import { ProjectIndexDialog } from './components/navigation/ProjectIndexDialog';
import { PORTFOLIO_CONFIG, type PortfolioProject } from './config/portfolio';
import { ExperienceProvider, useExperience } from './context/ExperienceContext';
import { UniverseCanvas } from './engine/UniverseCanvas';
import { HomeExperience } from './pages/HomeExperience';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProjectDetailPage } from './pages/projects/ProjectDetailPage';
import { useAppRoute } from './router/AppRouter';

function LivingGenomeShell() {
  const { route, navigate } = useAppRoute();
  const {
    isProjectIndexOpen,
    closeProjectIndex,
    openProjectIndex,
    isMobileNavOpen,
    closeMobileNav,
    introCompleted,
    skipIntroSequence,
    resetNarrative,
    setActiveSceneOverride,
  } = useExperience();

  useEffect(() => {
    if (route.kind === 'home') {
      document.title = `${PORTFOLIO_CONFIG.site.brandTitle} — ${PORTFOLIO_CONFIG.identity.fullName}`;
      setActiveSceneOverride(null);
    } else if (route.kind === 'project') {
      const p = PORTFOLIO_CONFIG.projects.find((item) => item.slug === route.slug);
      document.title = p
        ? `${p.title} — ${PORTFOLIO_CONFIG.site.brandTitle}`
        : `${PORTFOLIO_CONFIG.site.brandTitle}`;
    } else {
      document.title = `404 — ${PORTFOLIO_CONFIG.site.brandTitle}`;
    }
  }, [route, setActiveSceneOverride]);

  const handleNavigateHome = useCallback(() => {
    navigate('/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [navigate]);

  const handleNavigateSection = useCallback(
    (anchor: string) => {
      if (route.kind !== 'home') {
        navigate('/');
      }
      setTimeout(() => {
        const target = document.querySelector(anchor);
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    },
    [navigate, route.kind]
  );

  const handleSkipIntro = useCallback(() => {
    if (route.kind !== 'home') {
      navigate('/');
      return;
    }
    if (!introCompleted) {
      skipIntroSequence();
      return;
    }
    const target = document.querySelector('#about');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [introCompleted, navigate, route.kind, skipIntroSequence]);

  const handleFocusProject = useCallback(
    (project: PortfolioProject) => {
      if (!project.enabled) {
        navigate(`/projects/${project.slug}`);
        window.scrollTo({ top: 0 });
        return;
      }
      if (route.kind !== 'home') {
        navigate('/');
      }
      setTimeout(() => {
        const target = document.getElementById(`project-${project.id}`);
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    },
    [navigate, route.kind]
  );

  const handleOpenProjectDetail = useCallback(
    (project: PortfolioProject) => {
      navigate(`/projects/${project.slug}`);
      window.scrollTo({ top: 0 });
    },
    [navigate]
  );

  const handleSelectProjectFromTree = useCallback(
    (slug: string) => {
      const project = PORTFOLIO_CONFIG.projects.find((p) => p.slug === slug);
      if (project) {
        handleFocusProject(project);
      }
    },
    [handleFocusProject]
  );

  const handleGrowAgain = useCallback(() => {
    navigate('/');
    resetNarrative();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [navigate, resetNarrative]);

  return (
    <>
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to content
      </a>

      <UniverseCanvas onSelectProjectFromTree={handleSelectProjectFromTree} />
      <div className="genome-grain-overlay" aria-hidden="true" />
      <LivingCursor />

      <div className="app-foreground">
        <Navigation
          onNavigateHome={handleNavigateHome}
          onNavigateSection={handleNavigateSection}
          onSkipIntro={handleSkipIntro}
        />

        {route.kind === 'home' && (
          <HomeExperience
            onSkipIntro={handleSkipIntro}
            onFocusProject={handleFocusProject}
            onOpenProjectDetail={handleOpenProjectDetail}
            onGrowAgain={handleGrowAgain}
          />
        )}
        {route.kind === 'project' && (
          <ProjectDetailPage slug={route.slug} onBackHome={handleNavigateHome} />
        )}
        {route.kind === 'not-found' && <NotFoundPage onBackHome={handleNavigateHome} />}
      </div>

      <ProjectIndexDialog
        open={isProjectIndexOpen}
        onClose={closeProjectIndex}
        onSelectProject={handleFocusProject}
        onOpenProjectDetail={handleOpenProjectDetail}
      />

      <MobileNavDrawer
        open={isMobileNavOpen}
        onClose={closeMobileNav}
        onNavigateSection={handleNavigateSection}
        onOpenProjects={openProjectIndex}
        onSkipIntro={handleSkipIntro}
      />
    </>
  );
}

export function App() {
  return (
    <ExperienceProvider>
      <LivingGenomeShell />
    </ExperienceProvider>
  );
}

export default App;
