import * as THREE from 'three';

export interface ArmorTextures {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates procedural high-frequency engraved vein, micro-pitting, and fissure
 * textures for the obsidian-emerald armor plates without relying on external assets.
 */
export function createSeedPlateTextures(): ArmorTextures {
  const size = 512;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const eCtx = emissiveCanvas.getContext('2d')!;

  // Deterministic PRNG for organic surface imperfections
  let seed = 7919;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Base neutral levels
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#585858';
  rCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Subtle weathered obsidian mottling (imperfections, not uniform plastic)
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 18 + rand() * 56;
    const shade = rand() > 0.5 ? 155 : 45;
    const g = rCtx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(${shade}, ${shade}, ${shade}, 0.16)`);
    g.addColorStop(1, 'rgba(88, 88, 88, 0)');
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();

    const bg = bCtx.createRadialGradient(x, y, 0, x, y, rad);
    bg.addColorStop(0, `rgba(${shade}, ${shade}, ${shade}, 0.12)`);
    bg.addColorStop(1, 'rgba(128, 128, 128, 0)');
    bCtx.fillStyle = bg;
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Fine botanical-circuit engraved veins radiating along plate center spine
  bCtx.lineCap = 'round';
  eCtx.lineCap = 'round';

  // Central rib engraving
  bCtx.strokeStyle = 'rgba(30, 30, 30, 0.85)';
  bCtx.lineWidth = 4;
  bCtx.beginPath();
  bCtx.moveTo(size * 0.5, size * 0.08);
  bCtx.bezierCurveTo(
    size * 0.48,
    size * 0.35,
    size * 0.52,
    size * 0.65,
    size * 0.5,
    size * 0.94
  );
  bCtx.stroke();

  eCtx.strokeStyle = 'rgba(92, 242, 176, 0.42)';
  eCtx.lineWidth = 2.2;
  eCtx.beginPath();
  eCtx.moveTo(size * 0.5, size * 0.12);
  eCtx.bezierCurveTo(
    size * 0.48,
    size * 0.35,
    size * 0.52,
    size * 0.65,
    size * 0.5,
    size * 0.9
  );
  eCtx.stroke();

  // Branching organic micro-grooves
  for (let i = 0; i < 16; i++) {
    const t = 0.14 + (i / 16) * 0.72;
    const dir = i % 2 === 0 ? 1 : -1;
    const startX = size * 0.5;
    const startY = size * t;
    const endX = startX + dir * (size * (0.16 + rand() * 0.22));
    const endY = startY - size * (0.06 + rand() * 0.1);
    const ctrlX = (startX + endX) * 0.5 + dir * 12;
    const ctrlY = startY - 6;

    bCtx.strokeStyle = 'rgba(35, 35, 35, 0.65)';
    bCtx.lineWidth = 1.6 + rand() * 1.4;
    bCtx.beginPath();
    bCtx.moveTo(startX, startY);
    bCtx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    bCtx.stroke();

    if (i % 3 === 0) {
      eCtx.strokeStyle = 'rgba(92, 242, 176, 0.26)';
      eCtx.lineWidth = 1.2;
      eCtx.beginPath();
      eCtx.moveTo(startX, startY);
      eCtx.quadraticCurveTo(ctrlX, ctrlY, endX * 0.92 + startX * 0.08, endY);
      eCtx.stroke();
    }
  }

  // Micro-pitting grain
  for (let i = 0; i < 2200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 0.7 + rand() * 1.4;
    const dark = rand() > 0.45;
    bCtx.fillStyle = dark ? 'rgba(42, 42, 42, 0.32)' : 'rgba(215, 215, 215, 0.22)';
    bCtx.fillRect(x, y, s, s);
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = 4;

  return {
    bumpMap,
    roughnessMap,
    emissiveMap,
    dispose: () => {
      bumpMap.dispose();
      roughnessMap.dispose();
      emissiveMap.dispose();
    },
  };
}

/**
 * Creates a radial soft ground texture for the subtle obsidian reflection plane.
 */
export function createGroundFalloffTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.04,
    size * 0.5,
    size * 0.5,
    size * 0.48
  );
  grad.addColorStop(0.0, 'rgba(92, 242, 176, 0.34)');
  grad.addColorStop(0.32, 'rgba(20, 41, 35, 0.26)');
  grad.addColorStop(0.7, 'rgba(10, 23, 19, 0.14)');
  grad.addColorStop(1.0, 'rgba(7, 17, 15, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a lightweight procedural PMREM environment texture so dark metallic
 * obsidian plates and Fresnel glass catch crisp, controlled studio highlights.
 */
export function createStudioEnvironmentTexture(
  renderer: THREE.WebGLRenderer
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#050d0b');

  const panelGeo = new THREE.PlaneGeometry(8, 5);
  const keyPanel = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#c8f7e2').multiplyScalar(2.4), side: THREE.DoubleSide })
  );
  keyPanel.position.set(-5.5, 4.2, 4.0);
  keyPanel.lookAt(0, 0, 0);
  envScene.add(keyPanel);

  const rimPanel = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#5CF2B0').multiplyScalar(2.1), side: THREE.DoubleSide })
  );
  rimPanel.position.set(5.8, 2.5, -4.5);
  rimPanel.lookAt(0, 0, 0);
  envScene.add(rimPanel);

  const fillPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 3),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#1a4a3a').multiplyScalar(1.3), side: THREE.DoubleSide })
  );
  fillPanel.position.set(0, -4.5, 2.0);
  fillPanel.lookAt(0, 0, 0);
  envScene.add(fillPanel);

  const renderTarget = pmrem.fromScene(envScene, 0.04);

  panelGeo.dispose();
  fillPanel.geometry.dispose();
  (keyPanel.material as THREE.Material).dispose();
  (rimPanel.material as THREE.Material).dispose();
  (fillPanel.material as THREE.Material).dispose();
  pmrem.dispose();

  return renderTarget.texture;
}
