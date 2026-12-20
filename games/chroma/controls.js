export function controls(game, canvas, pause) {
  const coarse = matchMedia('(pointer:coarse)');
  const keys = Object.create(null);
  const pointers = new Map();
  let focus = false,
    motion = 0,
    pitch = 0,
    edge = 0,
    locked = false;
  let touch = coarse.matches;
  const playing = () => game.state === 'playing';
  const manual = () => game.mode === 'ai' && !touch;
  const tip = document.getElementById('tip');
  let timer;
  function fallback() {
    if (!playing() || !manual() || locked) return;
    tip.textContent = 'Move the mouse or use ← → to turn';
    tip.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => (tip.hidden = true), 3400);
  }
  function lock() {
    if (!manual() || locked || !playing()) return;
    // Sandboxed embeds and some browser settings disallow mouse capture.
    if (!canvas.requestPointerLock) return fallback();
    try {
      canvas.requestPointerLock()?.catch(fallback);
    } catch {
      fallback();
    }
  }
  function clear() {
    for (const key of Object.keys(keys)) delete keys[key];
    pointers.clear();
    tip.hidden = true;
    focus = false;
    motion = pitch = edge = 0;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
  document.addEventListener('pointerlockerror', fallback);
  document.addEventListener('pointerlockchange', () => {
    const hadLock = locked;
    locked = document.pointerLockElement === canvas;
    edge = motion = pitch = 0;
    if (locked && !playing()) document.exitPointerLock();
    if (locked) tip.hidden = true;
    if (hadLock && !locked && playing()) pause();
  });
  addEventListener('blur', () => {
    if (playing()) pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing()) pause();
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.repeat) {
      pause();
      return;
    }
    if (!playing() || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button,select,a,input'))
      return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(e.key)) e.preventDefault();
    keys[e.key.toLowerCase()] = true;
  });
  addEventListener('keyup', (e) => delete keys[e.key.toLowerCase()]);
  addEventListener('mousemove', (e) => {
    if (!playing() || !manual()) return;
    if (!locked && e.target !== canvas) {
      edge = 0;
      return;
    }
    if (!locked) edge = e.clientX < 8 ? -1 : e.clientX >= innerWidth - 8 ? 1 : 0;
    motion += e.movementX || 0;
    pitch += e.movementY || 0;
  });
  canvas.addEventListener('mouseleave', () => (edge = 0));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (!playing()) return;
    touch = e.pointerType === 'touch';
    if (e.pointerType !== 'mouse' && e.button === 0) pointers.set(e.pointerId, 'fire');
    if (e.button === 2 && manual()) focus = true;
    if (e.pointerType === 'mouse' && !locked) lock();
  });
  // While locked, mouse buttons can be pressed and released independently.
  canvas.addEventListener('mousedown', (e) => {
    if (!playing() || touch) return;
    if (e.button === 0) pointers.set('mouse', 'fire');
    if (e.button === 2 && manual()) focus = true;
  });
  addEventListener('mouseup', (e) => {
    if (e.button === 0) pointers.delete('mouse');
    if (e.button === 2) focus = false;
  });
  for (const b of document.querySelectorAll('[data-key],#touchfire')) {
    b.addEventListener('pointerdown', (e) => {
      if (!playing()) return;
      e.preventDefault();
      touch = true;
      pointers.set(e.pointerId, b.dataset.key || 'fire');
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener('lostpointercapture', (e) => pointers.delete(e.pointerId));
  }
  const release = (e) => pointers.delete(e.pointerId);
  addEventListener('pointerup', release);
  addEventListener('pointercancel', (e) => {
    release(e);
    if (e.pointerType === 'mouse') {
      pointers.delete('mouse');
      focus = false;
    }
  });
  function read(dt, zoom) {
    const held = { ...keys };
    for (const action of pointers.values()) held[action] = true;
    const keyboard = Number(!!held.arrowright) - Number(!!held.arrowleft);
    const scale = 0.00275 * (1 - zoom * 0.44);
    const turn = manual() ? motion * scale + (keyboard || edge) * dt * 2.55 : 0;
    const look = manual() ? pitch * scale : 0;
    motion = pitch = 0;
    return { held, fire: !!held.fire, turn, look, auto: touch, focus };
  }
  function begin(e) {
    touch = coarse.matches || e?.pointerType === 'touch';
    canvas.focus({ preventScroll: true });
    if (manual()) {
      if (e?.detail) lock();
      else fallback();
    }
  }
  return { read, clear, begin };
}
