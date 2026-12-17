import type * as THREE from 'three';
import type { QualityTier } from '../../context/ExperienceContext';

export interface SkillOrbData {
  index: number;
  categoryId: string;
  categoryName: string;
  skillLabel: string;
}

export const DNA_DISCOVERY_NOTES: readonly { codon: string; label: string }[] = [
  { codon: 'A', label: 'FastAPI & REST Services' },
  { codon: 'T', label: 'PostgreSQL & Redis State' },
  { codon: 'G', label: 'LangGraph & Agentic RAG' },
  { codon: 'C', label: 'AWS, Docker & Nginx' },
];

export const SHERLOCK_ILLUSTRATIVE_NODES: readonly string[] = [
  'ILLUSTRATIVE: Network Telemetry Shard',
  'ILLUSTRATIVE: Memory Volatility Snapshot',
  'ILLUSTRATIVE: Auth & System Log Correlation',
  'ILLUSTRATIVE: Reconstructed Attack Path',
];

export interface SceneInteractionCallbacks {
  onDiscoverCodon?: (note: { codon: string; label: string } | null) => void;
  onHoverTreeProject?: (index: number) => void;
  onSelectTreeProject?: (slug: string) => void;
  onDiscoverEvidence?: (index: number) => void;
  onHoverSkillOrb?: (orb: SkillOrbData | null) => void;
  onSelectSkillCategory?: (categoryId: string | null) => void;
}

export interface SceneUpdateContext {
  dt: number;
  elapsed: number;
  introProgress: number;
  scrollProgress: number;
  transitionAlpha: number;
  preferredSide: 'left' | 'right';
  qualityTier: QualityTier;
  prefersReducedMotion: boolean;
  viewportAspect: number;
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  camera: THREE.Camera;
  onPulse?: () => void;
}

export interface SceneModule {
  readonly id: string;
  preload(): Promise<void>;
  enter(parent: THREE.Group, qualityTier: QualityTier): void;
  update(ctx: SceneUpdateContext): void;
  setTransitionAlpha?(alpha: number): void;
  exit(): void;
  dispose(): void;
  onPointerMove?(
    ndcX: number,
    ndcY: number,
    camera: THREE.Camera,
    callbacks: SceneInteractionCallbacks
  ): void;
  onPointerDown?(
    ndcX: number,
    ndcY: number,
    camera: THREE.Camera,
    callbacks: SceneInteractionCallbacks
  ): void;
  onPointerUp?(): void;
  syncExternalState?(state: {
    hoveredTreeProjectIndex?: number;
    selectedSkillCategoryId?: string | null;
  }): void;
  getFocusTarget?(out: THREE.Vector3): boolean;
}
