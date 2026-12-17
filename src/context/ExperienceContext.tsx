import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { PORTFOLIO_CONFIG, type ChapterId } from '../config/portfolio';
import { audioEngine } from '../engine/AudioEngine';
import type { SkillOrbData } from '../scenes/base/SceneModule';

export type QualityTier = 'HIGH' | 'MEDIUM' | 'LOW';

export type SceneId =
  | 'seed'
  | 'cell'
  | 'root'
  | 'phenopredict'
  | 'garuda'
  | 'sherlock'
  | 'signalrelay'
  | 'atoms'
  | 'rebirth';

interface ExperienceContextValue {
  activeChapter: ChapterId;
  setActiveChapter: (chapter: ChapterId) => void;
  activeSceneId: SceneId;
  setActiveSceneId: (id: SceneId) => void;
  activeSceneOverride: SceneId | null;
  setActiveSceneOverride: (id: SceneId | null) => void;
  scrollProgress: number;
  scrollProgressRef: MutableRefObject<number>;
  setScrollProgressDirect: (value: number) => void;
  introProgressRef: MutableRefObject<number>;
  introCompleted: boolean;
  markIntroCompleted: () => void;
  skipIntroSequence: () => void;
  resetNarrative: () => void;
  narrativeRunId: number;
  qualityTier: QualityTier;
  prefersReducedMotion: boolean;
  isProjectIndexOpen: boolean;
  openProjectIndex: () => void;
  closeProjectIndex: () => void;
  isMobileNavOpen: boolean;
  openMobileNav: () => void;
  closeMobileNav: () => void;
  isAudioEnabled: boolean;
  toggleAudio: () => void;
  sceneTimeScale: number;
  seedAnimationEnabled: boolean;
  discoveredCodon: { codon: string; label: string } | null;
  setDiscoveredCodon: (note: { codon: string; label: string } | null) => void;
  hoveredTreeProjectIndex: number;
  setHoveredTreeProjectIndex: (index: number) => void;
  discoveredEvidenceIndex: number;
  setDiscoveredEvidenceIndex: (index: number) => void;
  selectedSkillCategoryId: string | null;
  setSelectedSkillCategoryId: (categoryId: string | null) => void;
  activeSkillOrb: SkillOrbData | null;
  setActiveSkillOrb: (orb: SkillOrbData | null) => void;
}

const ExperienceContext = createContext<ExperienceContextValue | null>(null);

function detectInitialQualityTier(): QualityTier {
  if (typeof window === 'undefined') return 'HIGH';

  const width = window.innerWidth;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;

  if (width < 768 || cores <= 2 || memory <= 2) {
    return 'LOW';
  }
  if (width <= 1024 || cores <= 4 || memory <= 4) {
    return 'MEDIUM';
  }
  return 'HIGH';
}

export function ExperienceProvider({ children }: { children: ReactNode }) {
  const [activeChapter, setActiveChapter] = useState<ChapterId>('seed');
  const [activeSceneId, setActiveSceneId] = useState<SceneId>('seed');
  const [activeSceneOverride, setActiveSceneOverride] = useState<SceneId | null>(null);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const scrollProgressRef = useRef<number>(0);
  const introProgressRef = useRef<number>(0);
  const [introCompleted, setIntroCompleted] = useState<boolean>(false);
  const [narrativeRunId, setNarrativeRunId] = useState<number>(0);

  const [qualityTier, setQualityTier] = useState<QualityTier>(detectInitialQualityTier);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [isProjectIndexOpen, setIsProjectIndexOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isAudioEnabled, setIsAudioEnabled] = useState(
    PORTFOLIO_CONFIG.features.audioEnabledByDefault
  );
  const [discoveredCodon, setDiscoveredCodon] = useState<{
    codon: string;
    label: string;
  } | null>(null);
  const [hoveredTreeProjectIndex, setHoveredTreeProjectIndex] = useState<number>(-1);
  const [discoveredEvidenceIndex, setDiscoveredEvidenceIndex] = useState<number>(-1);
  const [selectedSkillCategoryId, setSelectedSkillCategoryId] = useState<string | null>(null);
  const [activeSkillOrb, setActiveSkillOrb] = useState<SkillOrbData | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
      if (event.matches) {
        introProgressRef.current = 1;
        setIntroCompleted(true);
        audioEngine.setEnabled(false, true);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) {
      introProgressRef.current = 1;
      setIntroCompleted(true);
    }
  }, [prefersReducedMotion]);

  useEffect(() => {
    const onResize = () => {
      setQualityTier(detectInitialQualityTier());
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const setScrollProgressDirect = useCallback((value: number) => {
    const clamped = Math.max(0, Math.min(1, value));
    scrollProgressRef.current = clamped;
    setScrollProgress((prev) => {
      const quantized = Math.round(clamped * 100) / 100;
      return Math.abs(prev - quantized) >= 0.01 ? quantized : prev;
    });
  }, []);

  const markIntroCompleted = useCallback(() => {
    setIntroCompleted(true);
  }, []);

  const skipIntroSequence = useCallback(() => {
    introProgressRef.current = 1;
    setIntroCompleted(true);
  }, []);

  const resetNarrative = useCallback(() => {
    introProgressRef.current = prefersReducedMotion ? 1 : 0;
    scrollProgressRef.current = 0;
    setScrollProgress(0);
    setActiveChapter('seed');
    setActiveSceneId('seed');
    setDiscoveredCodon(null);
    setHoveredTreeProjectIndex(-1);
    setDiscoveredEvidenceIndex(-1);
    setSelectedSkillCategoryId(null);
    setActiveSkillOrb(null);
    setIntroCompleted(prefersReducedMotion);
    setNarrativeRunId((n) => n + 1);
  }, [prefersReducedMotion]);

  const openProjectIndex = useCallback(() => setIsProjectIndexOpen(true), []);
  const closeProjectIndex = useCallback(() => setIsProjectIndexOpen(false), []);
  const openMobileNav = useCallback(() => setIsMobileNavOpen(true), []);
  const closeMobileNav = useCallback(() => setIsMobileNavOpen(false), []);

  const toggleAudio = useCallback(() => {
    setIsAudioEnabled((prev) => {
      const next = !prev;
      audioEngine.setEnabled(next, prefersReducedMotion);
      return next;
    });
  }, [prefersReducedMotion]);

  useEffect(() => {
    return () => audioEngine.dispose();
  }, []);

  const value = useMemo<ExperienceContextValue>(
    () => ({
      activeChapter,
      setActiveChapter,
      activeSceneId,
      setActiveSceneId,
      activeSceneOverride,
      setActiveSceneOverride,
      scrollProgress,
      scrollProgressRef,
      setScrollProgressDirect,
      introProgressRef,
      introCompleted,
      markIntroCompleted,
      skipIntroSequence,
      resetNarrative,
      narrativeRunId,
      qualityTier,
      prefersReducedMotion,
      isProjectIndexOpen,
      openProjectIndex,
      closeProjectIndex,
      isMobileNavOpen,
      openMobileNav,
      closeMobileNav,
      isAudioEnabled,
      toggleAudio,
      sceneTimeScale: isProjectIndexOpen ? 0.25 : 1,
      seedAnimationEnabled: PORTFOLIO_CONFIG.features.enableSeedAnimation,
      discoveredCodon,
      setDiscoveredCodon,
      hoveredTreeProjectIndex,
      setHoveredTreeProjectIndex,
      discoveredEvidenceIndex,
      setDiscoveredEvidenceIndex,
      selectedSkillCategoryId,
      setSelectedSkillCategoryId,
      activeSkillOrb,
      setActiveSkillOrb,
    }),
    [
      activeChapter,
      activeSceneId,
      activeSceneOverride,
      scrollProgress,
      setScrollProgressDirect,
      introCompleted,
      markIntroCompleted,
      skipIntroSequence,
      resetNarrative,
      narrativeRunId,
      qualityTier,
      prefersReducedMotion,
      isProjectIndexOpen,
      openProjectIndex,
      closeProjectIndex,
      isMobileNavOpen,
      openMobileNav,
      closeMobileNav,
      isAudioEnabled,
      toggleAudio,
      discoveredCodon,
      hoveredTreeProjectIndex,
      discoveredEvidenceIndex,
      selectedSkillCategoryId,
      activeSkillOrb,
    ]
  );

  return <ExperienceContext.Provider value={value}>{children}</ExperienceContext.Provider>;
}

export function useExperience(): ExperienceContextValue {
  const ctx = useContext(ExperienceContext);
  if (!ctx) {
    throw new Error('useExperience must be used inside ExperienceProvider');
  }
  return ctx;
}
