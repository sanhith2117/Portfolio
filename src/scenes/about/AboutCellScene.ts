import * as THREE from 'three';
import type { QualityTier } from '../../context/ExperienceContext';
import {
  cellMembraneFragmentShader,
  cellMembraneVertexShader,
} from '../../shaders/cellTreeShaders';
import type { SceneModule, SceneUpdateContext } from '../base/SceneModule';
import { applyFadeAlpha, captureFadeCache, type SceneFadeCache } from '../base/sceneFade';

function seededRand(state: { v: number }): number {
  state.v = (state.v * 1664525 + 1013904223) >>> 0;
  return state.v / 4294967296;
}

interface FloatingCell {
  group: THREE.Group;
  basePos: THREE.Vector3;
  offset: THREE.Vector3;
  phase: number;
  speed: number;
  scale: number;
}

export class AboutCellScene implements SceneModule {
  public readonly id = 'cell';

  private rootGroup: THREE.Group | null = null;
  private membraneMesh: THREE.Mesh | null = null;
  private membraneMat: THREE.ShaderMaterial | null = null;
  private fadeCache: SceneFadeCache | null = null;
  private cells: FloatingCell[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  private readonly scratchVec = new THREE.Vector3();
  private readonly pointerWorld = new THREE.Vector3();

  public async preload(): Promise<void> {}

  public enter(parent: THREE.Group, qualityTier: QualityTier): void {
    if (this.rootGroup) return;

    const root = new THREE.Group();
    root.name = 'AboutCellSceneRoot';
    this.rootGroup = root;

    // 1. Translucent rippling cellular membrane envelope surrounding camera entry
    const memGeo = new THREE.SphereGeometry(5.2, 48, 36);
    const memMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.72 },
        uFadeAlpha: { value: 1 },
        uPrimaryColor: { value: new THREE.Color('#5CF2B0') },
        uSecondaryColor: { value: new THREE.Color('#14352b') },
      },
      vertexShader: cellMembraneVertexShader,
      fragmentShader: cellMembraneFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
    });
    const memMesh = new THREE.Mesh(memGeo, memMat);
    memMesh.position.set(0, 0, -1.5);
    root.add(memMesh);
    this.membraneMesh = memMesh;
    this.membraneMat = memMat;
    this.geometries.push(memGeo);
    this.materials.push(memMat);

    // 2. Translucent Cellular Organelles & Molecular Complexes (pointer-reactive)
    const outerGeo = new THREE.IcosahedronGeometry(0.42, 3);
    const nucleusGeo = new THREE.SphereGeometry(0.16, 18, 16);
    const bondGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.52, 6);
    this.geometries.push(outerGeo, nucleusGeo, bondGeo);

    const outerGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#113028',
      roughness: 0.12,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.6,
      transparent: true,
      opacity: 0.42,
    });
    const nucleusMat = new THREE.MeshStandardMaterial({
      color: '#5CF2B0',
      emissive: '#5CF2B0',
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.2,
    });
    const bondMat = new THREE.MeshStandardMaterial({
      color: '#89BDA5',
      emissive: '#2d7a5b',
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.5,
      transparent: true,
      opacity: 0.65,
    });
    this.materials.push(outerGlassMat, nucleusMat, bondMat);

    const randState = { v: 9041 };
    const cellCount = qualityTier === 'LOW' ? 8 : qualityTier === 'MEDIUM' ? 12 : 16;

    for (let i = 0; i < cellCount; i++) {
      const g = new THREE.Group();
      const scale = 0.45 + seededRand(randState) * 0.85;

      const membrane = new THREE.Mesh(outerGeo, outerGlassMat);
      g.add(membrane);

      const nucleus = new THREE.Mesh(nucleusGeo, nucleusMat);
      nucleus.position.set(
        (seededRand(randState) - 0.5) * 0.12,
        (seededRand(randState) - 0.5) * 0.12,
        (seededRand(randState) - 0.5) * 0.12
      );
      g.add(nucleus);

      // Every 3rd organelle carries a subtle molecular bond lattice
      if (i % 3 === 0) {
        const ring = new THREE.Mesh(bondGeo, bondMat);
        ring.rotation.set(seededRand(randState) * Math.PI, seededRand(randState) * Math.PI, 0);
        ring.position.set(0.28, 0.14, 0);
        g.add(ring);

        const satellite = new THREE.Mesh(nucleusGeo, bondMat);
        satellite.scale.setScalar(0.55);
        satellite.position.set(0.45, 0.22, 0);
        g.add(satellite);
      }

      const x = (seededRand(randState) - 0.5) * 6.4;
      const y = (seededRand(randState) - 0.5) * 4.2;
      const z = -1.2 - seededRand(randState) * 3.8;

      const basePos = new THREE.Vector3(x, y, z);
      g.position.copy(basePos);
      g.scale.setScalar(scale);
      root.add(g);

      this.cells.push({
        group: g,
        basePos,
        offset: new THREE.Vector3(),
        phase: seededRand(randState) * Math.PI * 2,
        speed: 0.35 + seededRand(randState) * 0.4,
        scale,
      });
    }

    parent.add(root);
    this.fadeCache = captureFadeCache(root);
  }

  public setTransitionAlpha(alpha: number): void {
    if (this.fadeCache) {
      applyFadeAlpha(this.fadeCache, alpha);
    }
  }

  public update(ctx: SceneUpdateContext): void {
    if (!this.rootGroup) return;

    const vis = this.rootGroup.visible;
    if (!vis) return;

    if (this.membraneMat) {
      this.membraneMat.uniforms.uTime.value = ctx.prefersReducedMotion ? 0 : ctx.elapsed;
    }

    if (this.membraneMesh) {
      this.membraneMesh.rotation.y = ctx.prefersReducedMotion ? 0 : ctx.elapsed * 0.04;
    }

    this.pointerWorld.set(ctx.pointerX * 3.2, ctx.pointerY * 2.0, -1.6);
    const damp = 1 - Math.exp(-4.5 * Math.max(0.001, ctx.dt));

    for (let i = 0; i < this.cells.length; i++) {
      const cell = this.cells[i];
      const bobX = ctx.prefersReducedMotion ? 0 : Math.sin(ctx.elapsed * cell.speed + cell.phase) * 0.16;
      const bobY = ctx.prefersReducedMotion ? 0 : Math.cos(ctx.elapsed * cell.speed * 0.8 + cell.phase) * 0.18;

      if (!ctx.prefersReducedMotion && ctx.pointerActive) {
        this.scratchVec.subVectors(cell.basePos, this.pointerWorld);
        const dist = this.scratchVec.length();
        if (dist < 2.2 && dist > 0.01) {
          const push = Math.pow(1 - dist / 2.2, 1.8) * 0.65;
          this.scratchVec.normalize().multiplyScalar(push);
        } else {
          this.scratchVec.set(0, 0, 0);
        }
      } else {
        this.scratchVec.set(0, 0, 0);
      }

      cell.offset.lerp(this.scratchVec, damp);

      cell.group.position.set(
        cell.basePos.x + bobX + cell.offset.x,
        cell.basePos.y + bobY + cell.offset.y,
        cell.basePos.z + cell.offset.z
      );
      if (!ctx.prefersReducedMotion) {
        cell.group.rotation.y = ctx.elapsed * 0.18 + cell.phase;
        cell.group.rotation.x = Math.sin(ctx.elapsed * 0.15 + cell.phase) * 0.22;
      }
    }
  }

  public exit(): void {
    if (this.rootGroup) {
      this.rootGroup.visible = false;
    }
  }

  public dispose(): void {
    if (this.rootGroup && this.rootGroup.parent) {
      this.rootGroup.parent.remove(this.rootGroup);
    }
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.cells = [];
    this.geometries = [];
    this.materials = [];
    this.rootGroup = null;
    this.membraneMesh = null;
    this.membraneMat = null;
  }
}
