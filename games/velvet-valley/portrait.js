import * as T from 'three';
import { person, gait, customizeAvatar } from './characters.js';

// The wardrobe has its own lighting and pose. Previewing a swatch never changes
// the avatar, the seated driver or their saved profile.
export function createPortrait(renderer, street, editor, profile, redraw) {
  const stage = new T.Scene();
  const lens = new T.PerspectiveCamera(32, 1, 0.1, 10);
  const model = person({ ...profile, model: 'amir' });
  model.rotation.y = 0.12;
  const canvas = renderer.domElement;
  let drag;
  canvas.addEventListener('pointerdown', (event) => {
    if (editor.hidden || drag || event.button !== 0) return;
    drag = { id: event.pointerId, start: event.clientX, heading: model.rotation.y };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (editor.hidden || event.pointerId !== drag?.id) return;
    model.rotation.y = drag.heading + (event.clientX - drag.start) * 0.011;
    redraw();
  });
  canvas.addEventListener('lostpointercapture', (event) => {
    if (event.pointerId === drag?.id) drag = null;
  });
  model.userData.rig.shade.visible = false;
  stage.add(model);
  gait(model, 0, false);
  const key = new T.DirectionalLight(0xffdfbe, 2.2);
  key.position.set(-3.5, 4, 3.3);
  const rim = new T.DirectionalLight(0xffc17e, 3.6);
  rim.position.set(2.6, 2.4, -3.4);
  stage.add(new T.HemisphereLight(0xe2f0ff, 0xcb9676, 1.36), key, rim);
  const backdrop = document.createElement('canvas');
  backdrop.width = backdrop.height = 512;
  const texture = new T.CanvasTexture(backdrop);
  texture.colorSpace = T.SRGBColorSpace;
  stage.background = texture;
  let previousFrame;
  function frame() {
    // Use the free portion of the viewport, including when the editor becomes
    // a bottom sheet on a phone or the device changes orientation.
    const bounds = editor.getBoundingClientRect();
    const stacked = bounds.left < innerWidth * 0.3;
    const width = stacked ? innerWidth : bounds.left;
    const top = Math.min(24, innerHeight * 0.035);
    const height = Math.max(80, (stacked ? bounds.top : innerHeight) - top);
    const size = Math.max(70, Math.min(width * 1.3, height));
    const x = width * 0.5,
      y = top + height * 0.5;
    const signature = [innerWidth, innerHeight, x, y, size].join('/');
    if (signature === previousFrame) return;
    previousFrame = signature;
    const ctx = backdrop.getContext('2d');
    const glow = ctx.createRadialGradient(
      (x / innerWidth) * 512,
      (y / innerHeight) * 512,
      10,
      (x / innerWidth) * 512,
      (y / innerHeight) * 512,
      363,
    );
    glow.addColorStop(0, '#af7650');
    glow.addColorStop(0.46, '#614134');
    glow.addColorStop(1, '#211c1a');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 512);
    texture.needsUpdate = true;
    const view = (2.27 * innerHeight) / size;
    const distance = 4.2;
    lens.fov = 2 * T.MathUtils.radToDeg(Math.atan(view / (2 * distance)));
    lens.position.set(0, 2.41, distance);
    lens.lookAt(0, 2.075, 0);
    lens.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - x, innerHeight / 2 - y, innerWidth, innerHeight);
    lens.updateProjectionMatrix();
  }
  return {
    front() {
      model.rotation.y = 0.12;
    },
    paint: (next) => customizeAvatar(model, next),
    render() {
      frame();
      stage.environment = street.environment;
      stage.environmentIntensity = 0.35;
      renderer.render(stage, lens);
    },
  };
}
