import { photography } from './photography.js';
import { boulevard } from './boulevard.js';
export function enhance(options) {
  const hemi = options.scene.children.find((node) => node.isHemisphereLight);
  const street = boulevard(options);
  options.renderer.toneMappingExposure = 1.14;
  const label = document.querySelector('#sceneLabel span:last-child');
  let previous;
  return photography({
    ...options,
    hemi,
    step: (frame) => {
      street(frame);
      const mood = frame.darkness < 0.32 ? 'Golden hour' : frame.darkness < 0.89 ? 'Blue hour' : 'After dark';
      if (previous !== mood && label) {
        label.textContent = mood.toUpperCase() + ' / 1977';
        previous = mood;
      }
    },
  });
}
