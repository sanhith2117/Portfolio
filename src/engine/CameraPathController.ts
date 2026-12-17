import * as THREE from 'three';
import type { SceneId } from '../context/ExperienceContext';

interface SceneCameraTarget {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}

const SCENE_FRAMING: Record<SceneId, SceneCameraTarget> = {
  // HOME — Snowy Battle Royale World (wide cinematic low-angle framing character on right)
  seed: { pos: new THREE.Vector3(-0.35, 1.32, 6.2), look: new THREE.Vector3(0.45, 1.05, 0), fov: 44 },
  // ABOUT — Serene cellular chamber with clear portrait/bio space
  cell: { pos: new THREE.Vector3(0.0, 0.28, 5.4), look: new THREE.Vector3(0.0, 0.05, -0.5), fov: 44 },
  // ROOT — World portal threshold
  root: { pos: new THREE.Vector3(0.0, 0.65, 6.4), look: new THREE.Vector3(0.0, 0.3, -0.2), fov: 46 },
  // PHENOPREDICT — Peaceful living forest clearing with flowering hero tree right
  phenopredict: { pos: new THREE.Vector3(-0.25, 1.48, 6.8), look: new THREE.Vector3(0.35, 1.25, -1.2), fov: 46 },
  // GARUDA — Monumental golden eagle hall (text on right, eagle slightly left-center)
  garuda: { pos: new THREE.Vector3(0.35, 1.25, 5.85), look: new THREE.Vector3(-0.55, 1.05, 0), fov: 43 },
  // SHERLOCK — Futuristic forensics chamber (text left, holographic core right)
  sherlock: { pos: new THREE.Vector3(-0.25, 0.95, 5.9), look: new THREE.Vector3(0.45, 0.72, 0), fov: 43 },
  // SIGNALRELAY — Futuristic connected city skyline (text right, skyline left)
  signalrelay: { pos: new THREE.Vector3(0.45, 2.05, 6.6), look: new THREE.Vector3(-0.55, 0.7, -0.6), fov: 45 },
  // SKILLS — Obsidian liquid-metal atom (text left, atom right)
  atoms: { pos: new THREE.Vector3(-0.2, 0.16, 5.6), look: new THREE.Vector3(0.38, 0.05, 0), fov: 42 },
  // CONTACT — Warm sunrise SANHITH particle finale
  rebirth: { pos: new THREE.Vector3(-0.15, 0.32, 6.2), look: new THREE.Vector3(0.28, 0.25, 0), fov: 44 },
};

/**
 * Deterministic camera path controller smoothly interpolating position,
 * look-at target, FOV, and bounded pointer parallax across all worlds.
 */
export class CameraPathController {
  private readonly targetPos = new THREE.Vector3();
  private readonly targetLook = new THREE.Vector3();
  private readonly currentPos = new THREE.Vector3(-0.5, 1.75, 7.6);
  private readonly currentLook = new THREE.Vector3(0.45, 1.05, 0);
  private currentFov = 46;
  private smoothPointerX = 0;
  private smoothPointerY = 0;

  public update(params: {
    camera: THREE.Camera;
    sceneId: SceneId;
    dt: number;
    introProgress: number;
    pointerX: number;
    pointerY: number;
    viewportAspect: number;
    reducedMotion: boolean;
    focusTargetOffset?: THREE.Vector3 | null;
  }): void {
    const isMobile = params.viewportAspect < 0.85;
    const framing = SCENE_FRAMING[params.sceneId] ?? SCENE_FRAMING.seed;

    this.targetPos.copy(framing.pos);
    this.targetLook.copy(framing.look);

    if (params.sceneId === 'seed') {
      const t = Math.min(1, params.introProgress);
      const eased = 1 - Math.pow(1 - t, 3);
      this.targetPos.z = THREE.MathUtils.lerp(7.6, framing.pos.z, eased);
      this.targetPos.y = THREE.MathUtils.lerp(1.85, framing.pos.y, eased);
    }

    if (params.focusTargetOffset) {
      this.targetLook.lerp(params.focusTargetOffset, 0.28);
      this.targetPos.z -= 0.3;
    }

    if (isMobile) {
      this.targetPos.x *= 0.1;
      this.targetPos.z += 0.95;
      this.targetLook.x *= 0.15;
      this.targetLook.y += 0.08;
    }

    const damp = params.reducedMotion ? 1 : 1 - Math.exp(-4.2 * Math.max(0.001, params.dt));
    const parallaxX = params.reducedMotion ? 0 : params.pointerX * (isMobile ? 0.04 : 0.18);
    const parallaxY = params.reducedMotion ? 0 : params.pointerY * (isMobile ? 0.03 : 0.1);

    this.smoothPointerX += (parallaxX - this.smoothPointerX) * damp;
    this.smoothPointerY += (parallaxY - this.smoothPointerY) * damp;

    this.targetPos.x += this.smoothPointerX;
    this.targetPos.y += this.smoothPointerY;

    this.currentPos.lerp(this.targetPos, damp);
    this.currentLook.lerp(this.targetLook, damp);

    params.camera.position.copy(this.currentPos);
    params.camera.lookAt(this.currentLook);

    if (params.camera instanceof THREE.PerspectiveCamera) {
      const targetFov = isMobile ? framing.fov + 7 : framing.fov;
      this.currentFov += (targetFov - this.currentFov) * damp;
      if (Math.abs(params.camera.fov - this.currentFov) > 0.02) {
        params.camera.fov = this.currentFov;
        params.camera.updateProjectionMatrix();
      }
    }
  }
}
