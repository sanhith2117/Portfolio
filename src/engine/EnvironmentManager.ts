import * as THREE from 'three';
import type { SceneId } from '../context/ExperienceContext';
import type { LightingRig } from './LightingSystem';

export interface WorldEnvironmentPreset {
  skyZenith: string;
  skyHorizon: string;
  skyNadir: string;
  fogColor: string;
  fogDensity: number;
  ambientSky: string;
  ambientGround: string;
  ambientIntensity: number;
  keyColor: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimColor: string;
  rimIntensity: number;
  rimPos: [number, number, number];
  coreColor: string;
  coreIntensity: number;
  sunDiscIntensity: number;
  sunDir: [number, number, number];
  exposure: number;
}

export const WORLD_PRESETS: Record<SceneId, WorldEnvironmentPreset> = {
  // HOME — Snowy Battle Royale World (icy blue clouds, snow white horizon, amber combat glow)
  seed: {
    skyZenith: '#21364a',
    skyHorizon: '#b9cfe0',
    skyNadir: '#131d27',
    fogColor: '#9fb8cc',
    fogDensity: 0.022,
    ambientSky: '#d4e6f5',
    ambientGround: '#24323f',
    ambientIntensity: 0.95,
    keyColor: '#f5fbff',
    keyIntensity: 2.8,
    keyPos: [-6.5, 8.2, 5.4],
    rimColor: '#ff9645',
    rimIntensity: 2.4,
    rimPos: [4.8, 2.2, -3.5],
    coreColor: '#ff7d38',
    coreIntensity: 2.6,
    sunDiscIntensity: 0.75,
    sunDir: [-0.55, 0.42, -0.72],
    exposure: 1.08,
  },
  // ABOUT — Atmospheric Transition Capsule
  cell: {
    skyZenith: '#091815',
    skyHorizon: '#16382f',
    skyNadir: '#050c0b',
    fogColor: '#0c201b',
    fogDensity: 0.036,
    ambientSky: '#7ccdb0',
    ambientGround: '#071411',
    ambientIntensity: 0.85,
    keyColor: '#e9fff7',
    keyIntensity: 2.2,
    keyPos: [-4.0, 5.5, 5.0],
    rimColor: '#5CF2B0',
    rimIntensity: 2.2,
    rimPos: [5.0, 2.8, -4.0],
    coreColor: '#5CF2B0',
    coreIntensity: 3.4,
    sunDiscIntensity: 0.15,
    sunDir: [0.25, 0.55, -0.8],
    exposure: 1.06,
  },
  // ROOT — Forest Threshold / World Index Portal
  root: {
    skyZenith: '#132a20',
    skyHorizon: '#3c6e51',
    skyNadir: '#0b1812',
    fogColor: '#1f3e2e',
    fogDensity: 0.032,
    ambientSky: '#98dab6',
    ambientGround: '#102418',
    ambientIntensity: 1.0,
    keyColor: '#fff6de',
    keyIntensity: 2.5,
    keyPos: [-3.5, 6.2, 4.8],
    rimColor: '#5CF2B0',
    rimIntensity: 2.3,
    rimPos: [4.8, 3.4, -4.2],
    coreColor: '#8df7c3',
    coreIntensity: 2.8,
    sunDiscIntensity: 0.35,
    sunDir: [0.1, 0.45, -0.88],
    exposure: 1.1,
  },
  // PHENOPREDICT — Peaceful, Bright Sunlit Living Forest
  phenopredict: {
    skyZenith: '#5ca9e6',
    skyHorizon: '#fff1bf',
    skyNadir: '#2f5e2e',
    fogColor: '#d9ecbf',
    fogDensity: 0.017,
    ambientSky: '#d9f2ff',
    ambientGround: '#3d692a',
    ambientIntensity: 1.35,
    keyColor: '#fff3cf',
    keyIntensity: 3.3,
    keyPos: [0.6, 8.8, -3.6],
    rimColor: '#ffe794',
    rimIntensity: 2.1,
    rimPos: [-5.0, 5.2, -5.0],
    coreColor: '#b7ff91',
    coreIntensity: 2.2,
    sunDiscIntensity: 1.15,
    sunDir: [0.06, 0.36, -0.93],
    exposure: 1.12,
  },
  // GARUDA — Grand Mechanical Eagle Kingdom (dark steel, bronze, gold, amber fog)
  garuda: {
    skyZenith: '#121011',
    skyHorizon: '#3c2916',
    skyNadir: '#09090b',
    fogColor: '#251a10',
    fogDensity: 0.028,
    ambientSky: '#d6a45b',
    ambientGround: '#151210',
    ambientIntensity: 0.78,
    keyColor: '#ffd99c',
    keyIntensity: 3.1,
    keyPos: [-4.4, 6.2, 4.8],
    rimColor: '#D9AC63',
    rimIntensity: 3.2,
    rimPos: [5.4, 3.2, -4.4],
    coreColor: '#ff9f2e',
    coreIntensity: 4.5,
    sunDiscIntensity: 0.42,
    sunDir: [0.22, 0.28, -0.93],
    exposure: 1.14,
  },
  // AGENTIC SHERLOCK AI — Living Digital Forensics World
  sherlock: {
    skyZenith: '#07111e',
    skyHorizon: '#10293d',
    skyNadir: '#050a12',
    fogColor: '#0b1929',
    fogDensity: 0.032,
    ambientSky: '#4ea8c4',
    ambientGround: '#081018',
    ambientIntensity: 0.88,
    keyColor: '#d9f6ff',
    keyIntensity: 2.3,
    keyPos: [-4.0, 5.4, 5.2],
    rimColor: '#FF7A66',
    rimIntensity: 2.7,
    rimPos: [5.2, 2.6, -4.5],
    coreColor: '#3cd0ff',
    coreIntensity: 3.8,
    sunDiscIntensity: 0.08,
    sunDir: [-0.35, 0.42, -0.84],
    exposure: 1.1,
  },
  // SIGNALRELAY — Futuristic Connected City
  signalrelay: {
    skyZenith: '#0b1224',
    skyHorizon: '#1a2f4f',
    skyNadir: '#080e1a',
    fogColor: '#10203a',
    fogDensity: 0.025,
    ambientSky: '#7ec8f2',
    ambientGround: '#0b1322',
    ambientIntensity: 0.92,
    keyColor: '#eef8ff',
    keyIntensity: 2.5,
    keyPos: [4.2, 6.8, 5.4],
    rimColor: '#66e3ff',
    rimIntensity: 2.6,
    rimPos: [-5.4, 3.8, -4.4],
    coreColor: '#a887ff',
    coreIntensity: 3.0,
    sunDiscIntensity: 0.25,
    sunDir: [0.32, 0.34, -0.88],
    exposure: 1.12,
  },
  // SKILLS — Obsidian & Liquid Silver / Emerald Atom Space
  atoms: {
    skyZenith: '#060c0e',
    skyHorizon: '#102320',
    skyNadir: '#040809',
    fogColor: '#091514',
    fogDensity: 0.036,
    ambientSky: '#8fe6cf',
    ambientGround: '#050b0a',
    ambientIntensity: 0.85,
    keyColor: '#f4fffc',
    keyIntensity: 2.7,
    keyPos: [-4.8, 5.6, 5.2],
    rimColor: '#5CF2B0',
    rimIntensity: 2.8,
    rimPos: [5.4, 2.8, -4.6],
    coreColor: '#c9f7ff',
    coreIntensity: 3.6,
    sunDiscIntensity: 0.1,
    sunDir: [0.0, 0.5, -0.86],
    exposure: 1.1,
  },
  // CONTACT — Warm Sunrise / Rebirth Finale
  rebirth: {
    skyZenith: '#1a2736',
    skyHorizon: '#e8a66b',
    skyNadir: '#0e1717',
    fogColor: '#4c3e36',
    fogDensity: 0.019,
    ambientSky: '#ffd9a8',
    ambientGround: '#111d1a',
    ambientIntensity: 1.05,
    keyColor: '#fff0d6',
    keyIntensity: 2.8,
    keyPos: [1.5, 4.4, -5.5],
    rimColor: '#5CF2B0',
    rimIntensity: 2.3,
    rimPos: [-4.8, 3.2, 4.5],
    coreColor: '#ffd27a',
    coreIntensity: 3.6,
    sunDiscIntensity: 0.95,
    sunDir: [0.12, 0.18, -0.97],
    exposure: 1.12,
  },
};

const skyVertexShader = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const skyFragmentShader = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uNadir;
  uniform vec3 uSunDir;
  uniform float uSunIntensity;
  uniform float uTime;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec2(11.3, 4.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = dir.y;

    vec3 col = y >= 0.0
      ? mix(uHorizon, uZenith, pow(clamp(y, 0.0, 1.0), 0.55))
      : mix(uHorizon, uNadir, pow(clamp(-y, 0.0, 1.0), 0.45));

    // Soft drifting atmospheric clouds in upper hemisphere
    if (y > -0.05) {
      vec2 cloudUv = dir.xz / (max(0.14, y + 0.16)) * 1.15 + vec2(uTime * 0.015, uTime * 0.006);
      float c = fbm(cloudUv);
      float cloudMask = smoothstep(0.42, 0.82, c) * smoothstep(-0.02, 0.25, y);
      vec3 cloudTint = mix(uHorizon, vec3(1.0, 0.99, 0.96), 0.65);
      col = mix(col, cloudTint, cloudMask * 0.34);
    }

    // Directional solar / horizon glow
    float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
    float halo = pow(sunDot, 7.0) * 0.48 * uSunIntensity;
    float disc = smoothstep(0.994, 0.999, sunDot) * 1.2 * uSunIntensity;
    col += mix(uHorizon, vec3(1.0, 0.96, 0.84), 0.7) * (halo + disc);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class EnvironmentManager {
  public readonly skyMesh: THREE.Mesh;
  private readonly skyMaterial: THREE.ShaderMaterial;
  private readonly fog = new THREE.FogExp2('#07110F', 0.025);

  private readonly curZenith = new THREE.Color(WORLD_PRESETS.seed.skyZenith);
  private readonly curHorizon = new THREE.Color(WORLD_PRESETS.seed.skyHorizon);
  private readonly curNadir = new THREE.Color(WORLD_PRESETS.seed.skyNadir);
  private readonly curFogColor = new THREE.Color(WORLD_PRESETS.seed.fogColor);
  private readonly curAmbientSky = new THREE.Color(WORLD_PRESETS.seed.ambientSky);
  private readonly curAmbientGround = new THREE.Color(WORLD_PRESETS.seed.ambientGround);
  private readonly curKeyColor = new THREE.Color(WORLD_PRESETS.seed.keyColor);
  private readonly curRimColor = new THREE.Color(WORLD_PRESETS.seed.rimColor);
  private readonly curCoreColor = new THREE.Color(WORLD_PRESETS.seed.coreColor);
  private readonly curSunDir = new THREE.Vector3(...WORLD_PRESETS.seed.sunDir);
  private readonly curKeyPos = new THREE.Vector3(...WORLD_PRESETS.seed.keyPos);
  private readonly curRimPos = new THREE.Vector3(...WORLD_PRESETS.seed.rimPos);

  private readonly tgtColor = new THREE.Color();
  private readonly tgtVec = new THREE.Vector3();

  constructor(rootScene: THREE.Scene) {
    this.skyMaterial = new THREE.ShaderMaterial({
      vertexShader: skyVertexShader,
      fragmentShader: skyFragmentShader,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: this.curZenith },
        uHorizon: { value: this.curHorizon },
        uNadir: { value: this.curNadir },
        uSunDir: { value: this.curSunDir },
        uSunIntensity: { value: WORLD_PRESETS.seed.sunDiscIntensity },
        uTime: { value: 0 },
      },
    });

    const geo = new THREE.SphereGeometry(52, 32, 20);
    this.skyMesh = new THREE.Mesh(geo, this.skyMaterial);
    this.skyMesh.name = 'PersistentWorldSkyDome';
    this.skyMesh.renderOrder = -100;

    rootScene.fog = this.fog;
    rootScene.background = this.curFogColor;
    rootScene.add(this.skyMesh);
  }

  public update(params: {
    sceneId: SceneId;
    dt: number;
    elapsed: number;
    reducedMotion: boolean;
    rig: LightingRig | null;
    renderer: THREE.WebGLRenderer;
    camera: THREE.Camera;
  }): void {
    const preset = WORLD_PRESETS[params.sceneId] ?? WORLD_PRESETS.seed;
    const damp = params.reducedMotion ? 1 : 1 - Math.exp(-3.4 * Math.max(0.001, params.dt));

    this.curZenith.lerp(this.tgtColor.set(preset.skyZenith), damp);
    this.curHorizon.lerp(this.tgtColor.set(preset.skyHorizon), damp);
    this.curNadir.lerp(this.tgtColor.set(preset.skyNadir), damp);
    this.curFogColor.lerp(this.tgtColor.set(preset.fogColor), damp);

    this.fog.color.copy(this.curFogColor);
    this.fog.density += (preset.fogDensity - this.fog.density) * damp;

    this.tgtVec.set(...preset.sunDir).normalize();
    this.curSunDir.lerp(this.tgtVec, damp);
    this.skyMaterial.uniforms.uSunIntensity.value +=
      (preset.sunDiscIntensity - (this.skyMaterial.uniforms.uSunIntensity.value as number)) * damp;
    this.skyMaterial.uniforms.uTime.value = params.elapsed;

    // Keep sky dome centered on camera so horizon never clips
    this.skyMesh.position.copy(params.camera.position);

    if (params.rig) {
      this.curAmbientSky.lerp(this.tgtColor.set(preset.ambientSky), damp);
      this.curAmbientGround.lerp(this.tgtColor.set(preset.ambientGround), damp);
      params.rig.ambient.color.copy(this.curAmbientSky);
      params.rig.ambient.groundColor.copy(this.curAmbientGround);
      params.rig.ambient.intensity += (preset.ambientIntensity - params.rig.ambient.intensity) * damp;

      this.curKeyColor.lerp(this.tgtColor.set(preset.keyColor), damp);
      params.rig.keyLight.color.copy(this.curKeyColor);
      params.rig.keyLight.intensity += (preset.keyIntensity - params.rig.keyLight.intensity) * damp;
      this.curKeyPos.lerp(this.tgtVec.set(...preset.keyPos), damp);
      params.rig.keyLight.position.copy(this.curKeyPos);

      this.curRimColor.lerp(this.tgtColor.set(preset.rimColor), damp);
      params.rig.rimLight.color.copy(this.curRimColor);
      params.rig.rimLight.intensity += (preset.rimIntensity - params.rig.rimLight.intensity) * damp;
      this.curRimPos.lerp(this.tgtVec.set(...preset.rimPos), damp);
      params.rig.rimLight.position.copy(this.curRimPos);

      this.curCoreColor.lerp(this.tgtColor.set(preset.coreColor), damp);
      params.rig.coreLight.color.copy(this.curCoreColor);
      params.rig.coreLight.intensity += (preset.coreIntensity - params.rig.coreLight.intensity) * damp;
    }

    params.renderer.toneMappingExposure +=
      (preset.exposure - params.renderer.toneMappingExposure) * damp;
  }

  public dispose(rootScene: THREE.Scene): void {
    rootScene.remove(this.skyMesh);
    this.skyMesh.geometry.dispose();
    this.skyMaterial.dispose();
  }
}
