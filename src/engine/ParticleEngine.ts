import * as THREE from 'three';
import type { SceneId } from '../context/ExperienceContext';

export interface ParticleEngineConfig {
  count: number;
}

export type ParticleThemeMode = SceneId;

const THEME_PALETTES: Record<ParticleThemeMode, [string, string, string]> = {
  seed: ['#ffffff', '#cce6ff', '#ff9447'], // blowing snow & glowing embers
  cell: ['#5CF2B0', '#89BDA5', '#d6fff1'],
  root: ['#7cf5b8', '#ffd98a', '#b6ffdf'],
  phenopredict: ['#fff099', '#ff9ec7', '#b8ff9e'], // golden pollen + pink/green petals
  garuda: ['#f7c66b', '#ff9a36', '#fff2c4'], // forged sparks & golden dust
  sherlock: ['#48d9ff', '#FF7A66', '#9eeaff'], // digital data fragments & forensic threads
  signalrelay: ['#5ae6ff', '#a78bfa', '#ffffff'], // city network packets
  atoms: ['#5CF2B0', '#d7ebff', '#8be9d0'], // orbital plasma dust
  rebirth: ['#ffd685', '#5CF2B0', '#fff7df'], // warm sunrise motes
};

const particleVertexShader = /* glsl */ `
  attribute vec3 aStartPosition;
  attribute vec3 aDisplacement;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  attribute float aSeed;

  uniform float uTime;
  uniform float uCoalesce;
  uniform float uPixelRatio;
  uniform float uOpacityScale;
  uniform vec3 uWind;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float t = uTime * 0.52 + aSeed;
    vec3 basePos = mix(aStartPosition, position, clamp(uCoalesce, 0.0, 1.0));

    // Continuous world atmospheric flow (wind snow, rising pollen, swirling sparks)
    vec3 drift = vec3(
      sin(t + position.y * 0.9) * 0.14 + uWind.x * sin(t * 0.35 + aSeed),
      cos(t * 0.8 + position.z * 1.1) * 0.11 + uWind.y * cos(t * 0.4 + aSeed),
      sin(t * 0.7 + position.x * 0.95) * 0.12 + uWind.z * sin(t * 0.3 + aSeed)
    ) * clamp(uCoalesce, 0.2, 1.0);

    vec3 finalPos = basePos + drift + aDisplacement;
    vec4 mvPos = modelViewMatrix * vec4(finalPos, 1.0);

    float dispMag = length(aDisplacement);
    float kineticBoost = smoothstep(0.02, 0.36, dispMag);

    vColor = mix(aColor, vec3(1.0, 0.97, 0.9), kineticBoost * 0.55);
    float shimmer = 0.76 + 0.24 * sin(uTime * 1.6 + aSeed * 3.1);
    vAlpha = aAlpha * shimmer * uOpacityScale * (1.0 + kineticBoost * 0.45);

    float distSize = aSize * (1.0 + kineticBoost * 0.35) * uPixelRatio * (18.0 / max(1.0, -mvPos.z));
    gl_PointSize = clamp(distSize, 1.35, 11.5 * uPixelRatio);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const particleFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;

    float core = exp(-d * d * 6.5);
    float halo = pow(1.0 - d, 2.4) * 0.34;
    gl_FragColor = vec4(vColor, vAlpha * (core + halo));
  }
`;

/**
 * Shared GPU particle engine supporting world palette morphing,
 * wind vectors, coalescing transitions, and smooth 3D cursor repulsion.
 */
export class ParticleEngine {
  public readonly points: THREE.Points;
  public readonly count: number;

  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  private readonly startPositions: Float32Array;
  private readonly targetPositions: Float32Array;
  private readonly displacements: Float32Array;
  private readonly velocities: Float32Array;
  private readonly colors: Float32Array;
  private readonly targetColors: Float32Array;
  private readonly sizes: Float32Array;
  private readonly alphas: Float32Array;
  private readonly seeds: Float32Array;

  private readonly dispAttr: THREE.BufferAttribute;
  private readonly targetAttr: THREE.BufferAttribute;
  private readonly colorAttr: THREE.BufferAttribute;
  private readonly paletteRolls: Float32Array;

  private currentTheme: ParticleThemeMode = 'seed';
  private colorTransitionProgress = 1;
  private readonly windTarget = new THREE.Vector3(0.45, -0.25, 0.12);
  private readonly windCurrent = new THREE.Vector3(0.45, -0.25, 0.12);

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly invMatrix = new THREE.Matrix4();
  private readonly localRay = new THREE.Ray();
  private readonly closestPt = new THREE.Vector3();
  private readonly testPt = new THREE.Vector3();
  private readonly pushDir = new THREE.Vector3();

  private hasActiveDisplacement = false;

  constructor(config: ParticleEngineConfig) {
    this.count = config.count;

    this.startPositions = new Float32Array(this.count * 3);
    this.targetPositions = new Float32Array(this.count * 3);
    this.displacements = new Float32Array(this.count * 3);
    this.velocities = new Float32Array(this.count * 3);
    this.colors = new Float32Array(this.count * 3);
    this.targetColors = new Float32Array(this.count * 3);
    this.sizes = new Float32Array(this.count);
    this.alphas = new Float32Array(this.count);
    this.seeds = new Float32Array(this.count);
    this.paletteRolls = new Float32Array(this.count);

    this.geometry = new THREE.BufferGeometry();
    this.targetAttr = new THREE.BufferAttribute(this.targetPositions, 3);
    this.dispAttr = new THREE.BufferAttribute(this.displacements, 3);
    this.dispAttr.setUsage(THREE.DynamicDrawUsage);
    this.colorAttr = new THREE.BufferAttribute(this.colors, 3);
    this.colorAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', this.targetAttr);
    this.geometry.setAttribute('aStartPosition', new THREE.BufferAttribute(this.startPositions, 3));
    this.geometry.setAttribute('aDisplacement', this.dispAttr);
    this.geometry.setAttribute('aColor', this.colorAttr);
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
    this.geometry.setAttribute('aSeed', new THREE.BufferAttribute(this.seeds, 1));

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCoalesce: { value: 1 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uOpacityScale: { value: 1 },
        uWind: { value: this.windCurrent },
      },
      vertexShader: particleVertexShader,
      fragmentShader: particleFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  public populateWorldConstellation(rand: () => number, initialMode: ParticleThemeMode = 'seed'): void {
    this.currentTheme = initialMode;
    const [c0Hex, c1Hex, c2Hex] = THEME_PALETTES[initialMode];
    const c0 = new THREE.Color(c0Hex);
    const c1 = new THREE.Color(c1Hex);
    const c2 = new THREE.Color(c2Hex);
    const tmp = new THREE.Color();

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const rx = (rand() - 0.5) * 14.0;
      const ry = (rand() - 0.35) * 7.2;
      const rz = (rand() - 0.5) * 11.0 - 1.2;

      this.targetPositions[i3] = rx;
      this.targetPositions[i3 + 1] = ry;
      this.targetPositions[i3 + 2] = rz;

      this.startPositions[i3] = rx * 1.45;
      this.startPositions[i3 + 1] = ry * 1.35 + 1.2;
      this.startPositions[i3 + 2] = rz * 1.35;

      this.sizes[i] = 1.0 + rand() * 2.5;
      this.alphas[i] = 0.25 + rand() * 0.55;
      this.seeds[i] = rand() * 80;
      const roll = rand();
      this.paletteRolls[i] = roll;

      if (roll < 0.55) tmp.copy(c0);
      else if (roll < 0.84) tmp.copy(c1);
      else tmp.copy(c2);

      this.colors[i3] = tmp.r;
      this.colors[i3 + 1] = tmp.g;
      this.colors[i3 + 2] = tmp.b;
      this.targetColors[i3] = tmp.r;
      this.targetColors[i3 + 1] = tmp.g;
      this.targetColors[i3 + 2] = tmp.b;
    }

    this.targetAttr.needsUpdate = true;
    (this.geometry.attributes.aStartPosition as THREE.BufferAttribute).needsUpdate = true;
    this.colorAttr.needsUpdate = true;
    (this.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.attributes.aSeed as THREE.BufferAttribute).needsUpdate = true;
  }

  public setWorldTheme(mode: ParticleThemeMode): void {
    if (this.currentTheme === mode) return;
    this.currentTheme = mode;
    this.colorTransitionProgress = 0;

    if (mode === 'seed') this.windTarget.set(0.65, -0.25, 0.14);
    else if (mode === 'phenopredict') this.windTarget.set(0.16, 0.18, 0.08);
    else if (mode === 'garuda') this.windTarget.set(-0.08, 0.34, 0.1);
    else if (mode === 'sherlock') this.windTarget.set(0.05, 0.12, -0.22);
    else if (mode === 'signalrelay') this.windTarget.set(0.28, 0.08, 0.18);
    else this.windTarget.set(0.1, 0.12, 0.08);

    const [c0Hex, c1Hex, c2Hex] = THEME_PALETTES[mode];
    const c0 = new THREE.Color(c0Hex);
    const c1 = new THREE.Color(c1Hex);
    const c2 = new THREE.Color(c2Hex);
    const tmp = new THREE.Color();

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const roll = this.paletteRolls[i];
      if (roll < 0.55) tmp.copy(c0);
      else if (roll < 0.84) tmp.copy(c1);
      else tmp.copy(c2);
      this.targetColors[i3] = tmp.r;
      this.targetColors[i3 + 1] = tmp.g;
      this.targetColors[i3 + 2] = tmp.b;
    }
  }

  public update(params: {
    dt: number;
    elapsed: number;
    coalesce: number;
    opacityScale?: number;
    camera?: THREE.Camera;
    pointerX: number;
    pointerY: number;
    pointerActive: boolean;
    reducedMotion: boolean;
  }): void {
    this.material.uniforms.uTime.value = params.elapsed;
    this.material.uniforms.uCoalesce.value = params.coalesce;
    this.material.uniforms.uOpacityScale.value = params.opacityScale ?? 1;
    this.material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);

    const damp = params.reducedMotion ? 1 : Math.min(1, params.dt * 3.0);
    this.windCurrent.lerp(this.windTarget, damp);

    if (this.colorTransitionProgress < 1) {
      const step = params.reducedMotion ? 1 : Math.min(1, params.dt * 2.8);
      this.colorTransitionProgress = Math.min(1, this.colorTransitionProgress + step);
      for (let i = 0; i < this.colors.length; i++) {
        this.colors[i] += (this.targetColors[i] - this.colors[i]) * step;
      }
      this.colorAttr.needsUpdate = true;
    }

    if (params.reducedMotion || !params.camera) {
      return;
    }

    if (!params.pointerActive && !this.hasActiveDisplacement) {
      return;
    }

    let hasLocalRay = false;
    if (params.pointerActive) {
      this.pointerNdc.set(params.pointerX, params.pointerY);
      this.raycaster.setFromCamera(this.pointerNdc, params.camera);
      this.points.updateMatrixWorld();
      this.invMatrix.copy(this.points.matrixWorld).invert();
      this.localRay.copy(this.raycaster.ray).applyMatrix4(this.invMatrix);
      hasLocalRay = true;
    }

    const dt = Math.min(0.033, Math.max(0.001, params.dt));
    const stiffness = 6.2;
    const damping = 4.6;
    const repulsionRadius = 1.15;
    const repulsionRadiusSq = repulsionRadius * repulsionRadius;
    const maxDisp = 0.65;
    const maxDispSq = maxDisp * maxDisp;

    let maxActivitySq = 0;

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      let dx = this.displacements[i3];
      let dy = this.displacements[i3 + 1];
      let dz = this.displacements[i3 + 2];

      let vx = this.velocities[i3];
      let vy = this.velocities[i3 + 1];
      let vz = this.velocities[i3 + 2];

      let fx = -stiffness * dx - damping * vx;
      let fy = -stiffness * dy - damping * vy;
      let fz = -stiffness * dz - damping * vz;

      if (hasLocalRay && params.coalesce > 0.35) {
        const bx = this.targetPositions[i3] + dx;
        const by = this.targetPositions[i3 + 1] + dy;
        const bz = this.targetPositions[i3 + 2] + dz;

        this.testPt.set(bx, by, bz);
        this.localRay.closestPointToPoint(this.testPt, this.closestPt);
        this.pushDir.subVectors(this.testPt, this.closestPt);
        const distSq = this.pushDir.lengthSq();

        if (distSq < repulsionRadiusSq && distSq > 1e-5) {
          const dist = Math.sqrt(distSq);
          const falloff = Math.pow(1 - dist / repulsionRadius, 1.8);
          const invLen = 1 / dist;
          const force = 7.4 * falloff;

          fx += this.pushDir.x * invLen * force;
          fy += this.pushDir.y * invLen * force;
          fz += this.pushDir.z * invLen * force;
        }
      }

      vx += fx * dt;
      vy += fy * dt;
      vz += fz * dt;

      dx += vx * dt;
      dy += vy * dt;
      dz += vz * dt;

      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq > maxDispSq) {
        const scale = maxDisp / Math.sqrt(dSq);
        dx *= scale;
        dy *= scale;
        dz *= scale;
      }

      this.displacements[i3] = dx;
      this.displacements[i3 + 1] = dy;
      this.displacements[i3 + 2] = dz;

      this.velocities[i3] = vx;
      this.velocities[i3 + 1] = vy;
      this.velocities[i3 + 2] = vz;

      const activity = dSq + (vx * vx + vy * vy + vz * vz) * 0.01;
      if (activity > maxActivitySq) maxActivitySq = activity;
    }

    this.dispAttr.needsUpdate = true;
    this.hasActiveDisplacement = maxActivitySq > 1e-5;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
