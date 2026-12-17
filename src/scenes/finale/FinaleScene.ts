import * as THREE from 'three';
import type { QualityTier } from '../../context/ExperienceContext';
import type { SceneModule, SceneUpdateContext } from '../base/SceneModule';
import { applyFadeAlpha, captureFadeCache, type SceneFadeCache } from '../base/sceneFade';

function seededRand(state: { v: number }): number {
  state.v = (state.v * 1664525 + 1013904223) >>> 0;
  return state.v / 4294967296;
}

/**
 * Samples 3D particle coordinates forming the "SANHITH" wordmark from a crisp
 * offscreen canvas rasterization.
 */
function sampleWordmarkTargets(count: number, rand: () => number): Float32Array {
  const out = new Float32Array(count * 3);
  const canvas = document.createElement('canvas');
  canvas.width = 920;
  canvas.height = 240;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 132px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SANHITH', canvas.width * 0.5, canvas.height * 0.52);

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const validPixels: Array<[number, number]> = [];
  for (let y = 0; y < canvas.height; y += 2) {
    for (let x = 0; x < canvas.width; x += 2) {
      const alpha = img[(y * canvas.width + x) * 4];
      if (alpha > 120) {
        validPixels.push([x, y]);
      }
    }
  }

  for (let i = 0; i < count; i++) {
    if (validPixels.length === 0) continue;
    const pt = validPixels[Math.floor(rand() * validPixels.length)];
    const nx = (pt[0] / canvas.width - 0.5) * 4.4;
    const ny = -(pt[1] / canvas.height - 0.5) * 1.15;
    const nz = (rand() - 0.5) * 0.14;
    out[i * 3] = nx;
    out[i * 3 + 1] = ny + 0.35;
    out[i * 3 + 2] = nz;
  }
  return out;
}

const finaleVertexShader = /* glsl */ `
  attribute vec3 aCloudPos;
  attribute vec3 aWordPos;
  attribute vec3 aSeedPos;
  attribute float aSeed;

  uniform float uPhaseGather;
  uniform float uPhaseExpand;
  uniform float uPhaseRebirth;
  uniform float uTime;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying float vSeedTint;

  void main() {
    vec3 pos = mix(aCloudPos, aWordPos, uPhaseGather);

    vec3 outDir = normalize(aCloudPos + vec3(0.001));
    pos += outDir * uPhaseExpand * 1.45;
    pos = mix(pos, aSeedPos, uPhaseRebirth);

    pos.x += sin(uTime * 0.9 + aSeed) * 0.025;
    pos.y += cos(uTime * 0.8 + aSeed) * 0.025;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vSeedTint = uPhaseRebirth;
    vAlpha = 0.65 + 0.35 * sin(uTime * 1.6 + aSeed * 2.1);

    gl_PointSize = clamp(2.1 * uPixelRatio * (16.0 / max(1.0, -mvPos.z)), 1.4, 8.5 * uPixelRatio);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const finaleFragmentShader = /* glsl */ `
  uniform float uFadeAlpha;
  varying float vAlpha;
  varying float vSeedTint;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;

    float glow = exp(-d * d * 5.8);
    vec3 warmGold = vec3(1.0, 0.84, 0.52);
    vec3 emerald = vec3(0.36, 0.95, 0.69);
    vec3 col = mix(warmGold, emerald, 0.35 + vSeedTint * 0.55);

    gl_FragColor = vec4(col, vAlpha * glow * uFadeAlpha);
  }
`;

export class FinaleScene implements SceneModule {
  public readonly id = 'rebirth';

  private rootGroup: THREE.Group | null = null;
  private stageGroup: THREE.Group | null = null;
  private pointsMat: THREE.ShaderMaterial | null = null;
  private rebirthSeedMesh: THREE.Mesh | null = null;
  private fadeCache: SceneFadeCache | null = null;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  public async preload(): Promise<void> {}

  public enter(parent: THREE.Group, qualityTier: QualityTier): void {
    if (this.rootGroup) return;

    const root = new THREE.Group();
    root.name = 'FinaleSceneRoot';
    this.rootGroup = root;

    const stage = new THREE.Group();
    stage.position.set(0.45, 0.1, 0);
    root.add(stage);
    this.stageGroup = stage;

    // Serene reflective sunrise water/horizon surface
    const seaGeo = new THREE.CircleGeometry(18, 48);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshStandardMaterial({
      color: '#192222',
      roughness: 0.16,
      metalness: 0.86,
    });
    const seaMesh = new THREE.Mesh(seaGeo, seaMat);
    seaMesh.position.y = -0.95;
    root.add(seaMesh);
    this.geometries.push(seaGeo);
    this.materials.push(seaMat);

    const count = qualityTier === 'LOW' ? 1400 : qualityTier === 'MEDIUM' ? 2400 : 3600;
    const randState = { v: 4242 };
    const rand = () => seededRand(randState);

    const cloudPos = new Float32Array(count * 3);
    const seedPos = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const wordPos = sampleWordmarkTargets(count, rand);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const a = rand() * Math.PI * 2;
      const rad = 1.6 + rand() * 2.8;
      cloudPos[i3] = Math.cos(a) * rad;
      cloudPos[i3 + 1] = (rand() * 2 - 1) * 1.9 + 0.3;
      cloudPos[i3 + 2] = Math.sin(a) * rad * 0.65;

      // Sculpted compact emerald seed target for final rebirth beat
      const u = rand();
      const theta = rand() * Math.PI * 2;
      const profile = Math.pow(Math.sin(u * Math.PI), 0.72) * 0.56;
      seedPos[i3] = Math.cos(theta) * profile;
      seedPos[i3 + 1] = (u * 2 - 1) * 0.85 + 0.35;
      seedPos[i3 + 2] = Math.sin(theta) * profile;

      seeds[i] = rand() * 48;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(wordPos, 3));
    geo.setAttribute('aCloudPos', new THREE.BufferAttribute(cloudPos, 3));
    geo.setAttribute('aWordPos', new THREE.BufferAttribute(wordPos, 3));
    geo.setAttribute('aSeedPos', new THREE.BufferAttribute(seedPos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uPhaseGather: { value: 1 },
        uPhaseExpand: { value: 0 },
        uPhaseRebirth: { value: 0 },
        uTime: { value: 0 },
        uFadeAlpha: { value: 1 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: finaleVertexShader,
      fragmentShader: finaleFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geo, mat);
    stage.add(points);
    this.pointsMat = mat;
    this.geometries.push(geo);
    this.materials.push(mat);

    // Subtle crystalline core emerging inside the reborn seed
    const coreGeo = new THREE.OctahedronGeometry(0.28, 2);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: '#0e2920',
      emissive: '#5CF2B0',
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.55,
      transparent: true,
      opacity: 0,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.set(0, 0.35, 0);
    stage.add(coreMesh);
    this.rebirthSeedMesh = coreMesh;
    this.geometries.push(coreGeo);
    this.materials.push(coreMat);

    parent.add(root);
    this.fadeCache = captureFadeCache(root);
  }

  public setTransitionAlpha(alpha: number): void {
    if (this.fadeCache) {
      applyFadeAlpha(this.fadeCache, alpha);
    }
  }

  public update(ctx: SceneUpdateContext): void {
    if (!this.rootGroup || !this.stageGroup || !this.pointsMat || !this.rootGroup.visible) {
      return;
    }

    const isMobile = ctx.viewportAspect < 0.85;
    this.stageGroup.position.set(isMobile ? 0 : 1.25, isMobile ? 0.48 : 0.1, isMobile ? -0.45 : 0);
    this.stageGroup.scale.setScalar(isMobile ? 0.6 : 0.78);

    // 0.0-0.25 gather -> 0.25-0.55 SANHITH hold -> 0.55-0.72 expand -> 0.72-0.96 new seed
    const cycle = ctx.prefersReducedMotion ? 0.38 : (ctx.elapsed * 0.075) % 1.0;

    const gather = Math.min(1, cycle / 0.22);
    const expand =
      cycle > 0.54 && cycle < 0.76
        ? Math.sin(((cycle - 0.54) / 0.22) * Math.PI)
        : 0;
    const rebirth = Math.min(1, Math.max(0, (cycle - 0.7) / 0.18));

    this.pointsMat.uniforms.uPhaseGather.value = gather;
    this.pointsMat.uniforms.uPhaseExpand.value = expand;
    this.pointsMat.uniforms.uPhaseRebirth.value = rebirth;
    this.pointsMat.uniforms.uTime.value = ctx.elapsed;
    this.pointsMat.uniforms.uFadeAlpha.value = ctx.transitionAlpha;
    this.pointsMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);

    if (this.rebirthSeedMesh) {
      (this.rebirthSeedMesh.material as THREE.MeshPhysicalMaterial).opacity =
        rebirth * 0.9 * ctx.transitionAlpha;
      this.rebirthSeedMesh.rotation.y = ctx.elapsed * 0.35;
    }
  }

  public exit(): void {
    if (this.rootGroup) this.rootGroup.visible = false;
  }

  public dispose(): void {
    if (this.rootGroup && this.rootGroup.parent) {
      this.rootGroup.parent.remove(this.rootGroup);
    }
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.geometries = [];
    this.materials = [];
    this.rootGroup = null;
    this.stageGroup = null;
    this.pointsMat = null;
    this.rebirthSeedMesh = null;
  }
}
