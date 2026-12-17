import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { PORTFOLIO_CONFIG } from '../config/portfolio';
import { useExperience, type QualityTier, type SceneId } from '../context/ExperienceContext';
import type { SceneInteractionCallbacks } from '../scenes/base/SceneModule';
import { audioEngine } from './AudioEngine';
import { CameraPathController } from './CameraPathController';
import { EnvironmentManager } from './EnvironmentManager';
import { createLightingRig, type LightingRig } from './LightingSystem';
import { createStudioEnvironmentTexture } from './MaterialLibrary';
import { ParticleEngine } from './ParticleEngine';
import { SceneRegistry } from './SceneRegistry';

function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2');
    const gl1 = gl2 || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    return Boolean(gl1);
  } catch {
    return false;
  }
}

function getDprForTier(tier: QualityTier): [number, number] {
  if (tier === 'LOW') return [1, 1.25];
  if (tier === 'MEDIUM') return [1, 1.5];
  return [1, 1.75];
}

const INTRO_DURATION_SECONDS = 2.6;

function PersistentUniverseHost({
  onSelectProjectFromTree,
}: {
  onSelectProjectFromTree: (slug: string) => void;
}) {
  const { gl, scene, camera, size, invalidate } = useThree();
  const {
    activeSceneId,
    activeSceneOverride,
    qualityTier,
    scrollProgressRef,
    introProgressRef,
    introCompleted,
    markIntroCompleted,
    narrativeRunId,
    prefersReducedMotion,
    sceneTimeScale,
    seedAnimationEnabled,
    setDiscoveredCodon,
    hoveredTreeProjectIndex,
    setHoveredTreeProjectIndex,
    setDiscoveredEvidenceIndex,
    selectedSkillCategoryId,
    setSelectedSkillCategoryId,
    setActiveSkillOrb,
  } = useExperience();

  const effectiveSceneId: SceneId = activeSceneOverride ?? activeSceneId;

  const stageGroupRef = useRef<THREE.Group | null>(null);
  const registryRef = useRef<SceneRegistry | null>(null);
  const lightingRigRef = useRef<LightingRig | null>(null);
  const envManagerRef = useRef<EnvironmentManager | null>(null);
  const globalParticlesRef = useRef<ParticleEngine | null>(null);

  const pointerRef = useRef({ x: 0, y: 0, active: false });
  const elapsedRef = useRef(0);
  const cameraControllerRef = useRef(new CameraPathController());
  const focusTargetVec = useRef(new THREE.Vector3());
  const introDoneSentRef = useRef(false);

  const interactionCallbacks = useMemo<SceneInteractionCallbacks>(
    () => ({
      onDiscoverCodon: setDiscoveredCodon,
      onHoverTreeProject: setHoveredTreeProjectIndex,
      onSelectTreeProject: onSelectProjectFromTree,
      onDiscoverEvidence: setDiscoveredEvidenceIndex,
      onHoverSkillOrb: setActiveSkillOrb,
      onSelectSkillCategory: setSelectedSkillCategoryId,
    }),
    [
      onSelectProjectFromTree,
      setActiveSkillOrb,
      setDiscoveredCodon,
      setDiscoveredEvidenceIndex,
      setHoveredTreeProjectIndex,
      setSelectedSkillCategoryId,
    ]
  );

  useEffect(() => {
    introDoneSentRef.current = false;
    elapsedRef.current = 0;
  }, [narrativeRunId]);

  useEffect(() => {
    const envTex = createStudioEnvironmentTexture(gl);
    scene.environment = envTex;

    const rig = createLightingRig();
    lightingRigRef.current = rig;
    scene.add(rig.group);

    const envManager = new EnvironmentManager(scene);
    envManagerRef.current = envManager;

    const pCount = qualityTier === 'LOW' ? 280 : qualityTier === 'MEDIUM' ? 540 : 860;
    const globalParticles = new ParticleEngine({ count: pCount });
    let s = 1337;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    globalParticles.populateWorldConstellation(rand, effectiveSceneId);
    globalParticlesRef.current = globalParticles;
    scene.add(globalParticles.points);

    return () => {
      scene.environment = null;
      envTex.dispose();
      scene.remove(rig.group);
      rig.dispose();
      lightingRigRef.current = null;

      envManager.dispose(scene);
      envManagerRef.current = null;

      scene.remove(globalParticles.points);
      globalParticles.dispose();
      globalParticlesRef.current = null;
    };
  }, [gl, scene, qualityTier]);

  useEffect(() => {
    const stageGroup = stageGroupRef.current;
    if (!stageGroup) return;

    const registry = new SceneRegistry(stageGroup, qualityTier);
    registryRef.current = registry;
    void registry.mountAllAndCompile(gl, scene, camera, effectiveSceneId).then(() => {
      registry.getActiveModule()?.syncExternalState?.({
        hoveredTreeProjectIndex,
        selectedSkillCategoryId,
      });
      invalidate();
    });

    return () => {
      registry.disposeAll();
      registryRef.current = null;
    };
  }, [qualityTier, gl, scene, camera]);

  useEffect(() => {
    globalParticlesRef.current?.setWorldTheme(effectiveSceneId);
    if (!registryRef.current) return;
    registryRef.current.activate(effectiveSceneId);
    registryRef.current.getActiveModule()?.syncExternalState?.({
      hoveredTreeProjectIndex,
      selectedSkillCategoryId,
    });
    invalidate();
  }, [effectiveSceneId, hoveredTreeProjectIndex, selectedSkillCategoryId, invalidate]);

  useEffect(() => {
    const mod = registryRef.current?.getActiveModule();
    mod?.syncExternalState?.({
      hoveredTreeProjectIndex,
      selectedSkillCategoryId,
    });
  }, [hoveredTreeProjectIndex, selectedSkillCategoryId]);

  useEffect(() => {
    const toNdc = (clientX: number, clientY: number) => ({
      x: (clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      y: -((clientY / Math.max(1, window.innerHeight)) * 2 - 1),
    });

    const onPointerMove = (e: PointerEvent) => {
      const { x, y } = toNdc(e.clientX, e.clientY);
      pointerRef.current.x = x;
      pointerRef.current.y = y;
      pointerRef.current.active = true;

      const mod = registryRef.current?.getActiveModule();
      mod?.onPointerMove?.(x, y, camera, interactionCallbacks);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (
        e.target instanceof Element &&
        e.target.closest('a, button, dialog, input, summary')
      ) {
        return;
      }
      const { x, y } = toNdc(e.clientX, e.clientY);
      const mod = registryRef.current?.getActiveModule();
      mod?.onPointerDown?.(x, y, camera, interactionCallbacks);
    };

    const onPointerUp = () => {
      registryRef.current?.getActiveModule()?.onPointerUp?.();
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
      registryRef.current?.getActiveModule()?.onPointerUp?.();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      document.removeEventListener('mouseleave', onPointerLeave);
    };
  }, [camera, interactionCallbacks]);

  useFrame((_state, delta) => {
    const registry = registryRef.current;
    if (!registry) return;

    const rawDt = Math.min(0.05, delta);
    const scaledDt = rawDt * sceneTimeScale;

    if (seedAnimationEnabled && !prefersReducedMotion) {
      elapsedRef.current += scaledDt;
      if (effectiveSceneId === 'seed' && introProgressRef.current < 1) {
        introProgressRef.current = Math.min(
          1,
          introProgressRef.current + scaledDt / INTRO_DURATION_SECONDS
        );
      } else if (effectiveSceneId !== 'seed') {
        introProgressRef.current = 1;
      }
    } else {
      introProgressRef.current = 1;
    }

    if (!introDoneSentRef.current && introProgressRef.current >= 0.45 && !introCompleted) {
      introDoneSentRef.current = true;
      markIntroCompleted();
    }

    // Continuous world environment transition (sky gradient, clouds, fog, directional & rim lighting)
    envManagerRef.current?.update({
      sceneId: effectiveSceneId,
      dt: rawDt,
      elapsed: elapsedRef.current,
      reducedMotion: prefersReducedMotion,
      rig: lightingRigRef.current,
      renderer: gl,
      camera,
    });

    // Global shared particle system morphing cleanly across worlds
    globalParticlesRef.current?.update({
      dt: scaledDt,
      elapsed: elapsedRef.current,
      coalesce: 1,
      opacityScale: effectiveSceneId === 'phenopredict' ? 0.72 : 0.85,
      camera,
      pointerX: pointerRef.current.x,
      pointerY: pointerRef.current.y,
      pointerActive: pointerRef.current.active,
      reducedMotion: prefersReducedMotion,
    });

    const activeMod = registry.getActiveModule();
    const hasFocus = activeMod?.getFocusTarget?.(focusTargetVec.current) ?? false;

    const aspect = size.width / Math.max(1, size.height);
    cameraControllerRef.current.update({
      camera,
      sceneId: effectiveSceneId,
      dt: rawDt,
      introProgress: introProgressRef.current,
      pointerX: pointerRef.current.x,
      pointerY: pointerRef.current.y,
      viewportAspect: aspect,
      reducedMotion: prefersReducedMotion,
      focusTargetOffset: hasFocus ? focusTargetVec.current : null,
    });

    registry.update({
      dt: scaledDt,
      elapsed: elapsedRef.current,
      introProgress: introProgressRef.current,
      scrollProgress: scrollProgressRef.current,
      preferredSide: 'right',
      qualityTier,
      prefersReducedMotion,
      viewportAspect: aspect,
      pointerX: pointerRef.current.x,
      pointerY: pointerRef.current.y,
      pointerActive: pointerRef.current.active,
      camera,
      onPulse: () => audioEngine.playSeedPulse(),
    });
  });

  return <group ref={stageGroupRef} />;
}

function StaticSeedFallback() {
  return (
    <div className="webgl-fallback-stage" aria-hidden="true">
      <svg
        className="webgl-fallback-svg"
        viewBox="0 0 400 440"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="seedGlow" cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor="#5CF2B0" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#142923" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#07110F" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="200" cy="215" r="185" fill="url(#seedGlow)" />
        <path
          d="M200 58C252 118 286 176 286 238C286 296 248 342 200 342C152 342 114 296 114 238C114 176 148 118 200 58Z"
          fill="#0E1F1B"
          stroke="#5CF2B0"
          strokeOpacity="0.45"
          strokeWidth="1.4"
        />
      </svg>
    </div>
  );
}

export function UniverseCanvas({
  onSelectProjectFromTree,
}: {
  onSelectProjectFromTree: (slug: string) => void;
}) {
  const { qualityTier, isProjectIndexOpen, seedAnimationEnabled } = useExperience();
  const [hasWebGL] = useState<boolean>(() => detectWebGLSupport());
  const dpr = useMemo(() => getDprForTier(qualityTier), [qualityTier]);

  return (
    <div
      className={`universe-canvas-shell ${isProjectIndexOpen ? 'is-dimmed' : ''}`}
      aria-hidden="true"
    >
      {hasWebGL ? (
        <Canvas
          dpr={dpr}
          frameloop={seedAnimationEnabled ? 'always' : 'demand'}
          gl={{
            antialias: qualityTier !== 'LOW',
            alpha: false,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
          camera={{ position: [-0.5, 1.75, 7.6], fov: 46, near: 0.1, far: 140 }}
        >
          <PersistentUniverseHost onSelectProjectFromTree={onSelectProjectFromTree} />
        </Canvas>
      ) : (
        <StaticSeedFallback />
      )}
    </div>
  );
}

export { PORTFOLIO_CONFIG };
