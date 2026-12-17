import * as THREE from 'three';
import type { QualityTier, SceneId } from '../context/ExperienceContext';
import { AboutCellScene } from '../scenes/about/AboutCellScene';
import type { SceneModule, SceneUpdateContext } from '../scenes/base/SceneModule';
import { FinaleScene } from '../scenes/finale/FinaleScene';
import { GarudaScene } from '../scenes/garuda/GarudaScene';
import { HomeBattleScene } from '../scenes/hero/HomeBattleScene';
import { PhenopredictForestScene } from '../scenes/phenopredict/PhenopredictForestScene';
import { SherlockScene } from '../scenes/sherlock/SherlockScene';
import { SignalRelayScene } from '../scenes/signalrelay/SignalRelayScene';
import { SkillsAtomScene } from '../scenes/skills/SkillsAtomScene';
import { ProjectTreeScene } from '../scenes/tree/ProjectTreeScene';

const ALL_SCENES: readonly SceneId[] = [
  'seed',
  'cell',
  'root',
  'phenopredict',
  'garuda',
  'sherlock',
  'signalrelay',
  'atoms',
  'rebirth',
];

function createSceneInstance(id: SceneId): SceneModule {
  switch (id) {
    case 'seed':
      return new HomeBattleScene();
    case 'cell':
      return new AboutCellScene();
    case 'root':
      return new ProjectTreeScene();
    case 'phenopredict':
      return new PhenopredictForestScene();
    case 'garuda':
      return new GarudaScene();
    case 'sherlock':
      return new SherlockScene();
    case 'signalrelay':
      return new SignalRelayScene();
    case 'atoms':
      return new SkillsAtomScene();
    case 'rebirth':
      return new FinaleScene();
  }
}

interface MountedSceneEntry {
  module: SceneModule;
  wrapper: THREE.Group;
  alpha: number;
  targetAlpha: number;
}

/**
 * Progressive-first SceneRegistry:
 * 1) Preloads, mounts, and GPU-compiles the initial active scene (Hero Battle Royale) immediately.
 * 2) Progressively preloads & mounts upcoming worlds in the background without blocking startup.
 * 3) Elevates priority immediately whenever user jumps or scrolls toward any adjacent world.
 */
export class SceneRegistry {
  private readonly mounted = new Map<SceneId, MountedSceneEntry>();
  private readonly loading = new Map<SceneId, Promise<void>>();
  private currentId: SceneId = 'seed';
  private parentGroup: THREE.Group;
  private qualityTier: QualityTier;
  private disposed = false;

  private rendererRef: THREE.WebGLRenderer | null = null;
  private rootSceneRef: THREE.Scene | null = null;
  private cameraRef: THREE.Camera | null = null;

  constructor(parentGroup: THREE.Group, qualityTier: QualityTier) {
    this.parentGroup = parentGroup;
    this.qualityTier = qualityTier;
  }

  public async mountAllAndCompile(
    renderer: THREE.WebGLRenderer,
    rootScene: THREE.Scene,
    camera: THREE.Camera,
    initialId: SceneId
  ): Promise<void> {
    this.disposed = false;
    this.currentId = initialId;
    this.rendererRef = renderer;
    this.rootSceneRef = rootScene;
    this.cameraRef = camera;

    // 1. Mount & compile hero / entry scene immediately
    await this.ensureSceneMounted(initialId, initialId === this.currentId ? 1 : 0);

    // 2. Also mount immediate next neighbor cleanly so first scroll down is seamless
    const idx = ALL_SCENES.indexOf(initialId);
    const nextId = ALL_SCENES[idx + 1];
    if (nextId) {
      await this.ensureSceneMounted(nextId, 0);
    }

    if (!this.disposed) {
      renderer.compile(rootScene, camera);
    }

    // 3. Background lazy-load & compile remaining worlds sequentially
    void this.backgroundPreloadRemaining(initialId);
  }

  private async backgroundPreloadRemaining(initialId: SceneId): Promise<void> {
    for (const id of ALL_SCENES) {
      if (this.disposed) return;
      if (id === initialId) continue;
      await this.ensureSceneMounted(id, id === this.currentId ? 1 : 0);
      await new Promise((r) => setTimeout(r, 45));
    }
  }

  private ensureSceneMounted(id: SceneId, initialAlpha: number): Promise<void> {
    if (this.mounted.has(id) || this.disposed) return Promise.resolve();
    const pending = this.loading.get(id);
    if (pending) return pending;

    const task = (async () => {
      const mod = createSceneInstance(id);
      await mod.preload();
      if (this.disposed) {
        mod.dispose();
        return;
      }

      const wrapper = new THREE.Group();
      wrapper.name = `Wrapper_${id}`;
      this.parentGroup.add(wrapper);
      mod.enter(wrapper, this.qualityTier);

      const isActiveNow = id === this.currentId;
      const startAlpha = isActiveNow ? 1 : initialAlpha;
      wrapper.visible = startAlpha > 0.004;
      mod.setTransitionAlpha?.(startAlpha);

      this.mounted.set(id, {
        module: mod,
        wrapper,
        alpha: startAlpha,
        targetAlpha: isActiveNow ? 1 : 0,
      });

      if (this.rendererRef && this.rootSceneRef && this.cameraRef) {
        this.rendererRef.compile(this.rootSceneRef, this.cameraRef);
      }
    })().finally(() => {
      this.loading.delete(id);
    });

    this.loading.set(id, task);
    return task;
  }

  public setQualityTier(
    tier: QualityTier,
    renderer: THREE.WebGLRenderer,
    rootScene: THREE.Scene,
    camera: THREE.Camera
  ): void {
    if (this.qualityTier === tier) return;
    const savedCurrent = this.currentId;
    this.disposeAll();
    this.qualityTier = tier;
    void this.mountAllAndCompile(renderer, rootScene, camera, savedCurrent);
  }

  public activate(id: SceneId): void {
    this.currentId = id;
    void this.ensureSceneMounted(id, 0);

    // Preload next adjacent scene ahead of scroll
    const idx = ALL_SCENES.indexOf(id);
    if (idx + 1 < ALL_SCENES.length) {
      void this.ensureSceneMounted(ALL_SCENES[idx + 1], 0);
    }

    for (const [entryId, entry] of this.mounted.entries()) {
      entry.targetAlpha = entryId === id ? 1 : 0;
      if (entry.targetAlpha > 0) {
        entry.wrapper.visible = true;
      }
    }
  }

  public getActiveModule(): SceneModule | null {
    return this.mounted.get(this.currentId)?.module ?? null;
  }

  public update(ctx: Omit<SceneUpdateContext, 'transitionAlpha'>): void {
    const damp = ctx.prefersReducedMotion ? 1 : 1 - Math.exp(-5.0 * Math.max(0.001, ctx.dt));

    for (const [id, entry] of this.mounted.entries()) {
      entry.alpha += (entry.targetAlpha - entry.alpha) * damp;

      if (Math.abs(entry.targetAlpha - entry.alpha) < 0.003) {
        entry.alpha = entry.targetAlpha;
      }

      if (entry.alpha <= 0.004 && entry.targetAlpha === 0) {
        if (entry.wrapper.visible) {
          entry.module.setTransitionAlpha?.(0);
          entry.module.exit();
          entry.wrapper.visible = false;
        }
        continue;
      }

      if (!entry.wrapper.visible) {
        entry.wrapper.visible = true;
      }

      entry.module.setTransitionAlpha?.(entry.alpha);

      const drift = (1 - entry.alpha) * -0.18;
      entry.wrapper.position.y = drift;
      entry.wrapper.scale.setScalar(0.96 + 0.04 * entry.alpha);

      const isDesktopWidth = typeof window === 'undefined' || window.innerWidth > 1024;
      const preferredSide =
        isDesktopWidth && (id === 'garuda' || id === 'signalrelay')
          ? 'left'
          : ctx.preferredSide;

      entry.module.update({
        ...ctx,
        transitionAlpha: entry.alpha,
        preferredSide,
      });
    }
  }

  public disposeAll(): void {
    this.disposed = true;
    for (const entry of this.mounted.values()) {
      entry.module.exit();
      entry.module.dispose();
      this.parentGroup.remove(entry.wrapper);
    }
    this.mounted.clear();
  }
}
