import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { ChapterId } from '../config/portfolio';
import type { SceneId } from '../context/ExperienceContext';

gsap.registerPlugin(ScrollTrigger);

export interface MasterTimelineHandles {
  destroy: () => void;
  refresh: () => void;
}

export function setupMasterScrollTimeline(params: {
  rootEl: HTMLElement;
  onProgress: (progress: number) => void;
  onSectionChange: (sceneId: SceneId, chapterId: ChapterId) => void;
}): MasterTimelineHandles {
  const triggers: ScrollTrigger[] = [];

  const mainTrigger = ScrollTrigger.create({
    trigger: params.rootEl,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.9,
    onUpdate: (self) => {
      params.onProgress(self.progress);
    },
  });
  triggers.push(mainTrigger);

  const sectionEls = Array.from(
    params.rootEl.querySelectorAll<HTMLElement>('[data-scene-id][data-chapter-id]')
  );

  for (const el of sectionEls) {
    const sceneId = el.dataset.sceneId as SceneId | undefined;
    const chapterId = el.dataset.chapterId as ChapterId | undefined;
    if (!sceneId || !chapterId) continue;

    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top 52%',
      end: 'bottom 48%',
      onEnter: () => params.onSectionChange(sceneId, chapterId),
      onEnterBack: () => params.onSectionChange(sceneId, chapterId),
    });
    triggers.push(st);
  }

  return {
    destroy: () => {
      triggers.forEach((t) => t.kill());
    },
    refresh: () => {
      ScrollTrigger.refresh();
    },
  };
}
