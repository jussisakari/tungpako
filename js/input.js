// input.js – touch controls (and keyboard + mouse for testing on a computer).
// Left side of the screen: a joystick appears where your thumb lands.
// Right side: drag to turn the camera.
export const input = {
  moveX: 0, moveY: 0,     // joystick: x = right, y = forward (-1..1)
  sprint: false,          // fast running
  lookDX: 0, lookDY: 0,   // how much the camera should turn (pixels)
  jump: false,            // true for one frame
  drop: false,            // jump out of the bus, true for one frame
  enabled: false,
};

const keys = new Set();
let stickId = null, lookId = null, base = { x: 0, y: 0 }, lastLook = { x: 0, y: 0 };
let stickEl, knobEl, sprintHeld = false;
const R = 60; // joystick size in pixels

export function initInput(layer) {
  stickEl = document.getElementById('stick');
  knobEl = document.getElementById('knob');

  layer.addEventListener('pointerdown', (e) => {
    if (!input.enabled) return;
    layer.setPointerCapture(e.pointerId);
    if (e.clientX < innerWidth * 0.45 && stickId === null && e.pointerType !== 'mouse') {
      stickId = e.pointerId;
      base = { x: e.clientX, y: e.clientY };
      stickEl.style.display = 'block';
      stickEl.style.left = base.x + 'px';
      stickEl.style.top = base.y + 'px';
      knobEl.style.transform = 'translate(-50%,-50%)';
    } else if (lookId === null) {
      lookId = e.pointerId;
      lastLook = { x: e.clientX, y: e.clientY };
    }
  });
  layer.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) {
      let dx = e.clientX - base.x, dy = e.clientY - base.y;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      input.moveX = dx / R;
      input.moveY = -dy / R;
      knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    } else if (e.pointerId === lookId) {
      input.lookDX += e.clientX - lastLook.x;
      input.lookDY += e.clientY - lastLook.y;
      lastLook = { x: e.clientX, y: e.clientY };
    }
  });
  const up = (e) => {
    if (e.pointerId === stickId) {
      stickId = null;
      input.moveX = input.moveY = 0;
      stickEl.style.display = 'none';
    }
    if (e.pointerId === lookId) lookId = null;
  };
  layer.addEventListener('pointerup', up);
  layer.addEventListener('pointercancel', up);

  // buttons on the screen
  const hold = (id, on, off) => {
    const b = document.getElementById(id);
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); b.classList.add('down'); on(); });
    const release = () => { b.classList.remove('down'); if (off) off(); };
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    b.addEventListener('pointerleave', release);
  };
  hold('btnSprint', () => (sprintHeld = true), () => (sprintHeld = false));
  hold('btnJump', () => (input.jump = true));
  hold('btnDrop', () => (input.drop = true));

  addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.code === 'Space') { input.jump = true; input.drop = true; }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
}

// Called once per frame before the game reads the input
export function pollInput() {
  let kx = 0, ky = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) ky += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) ky -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
  if (kx || ky) {
    const d = Math.hypot(kx, ky);
    input.moveX = kx / d;
    input.moveY = ky / d;
    input.keyMove = true;
  } else if (input.keyMove) {
    input.moveX = input.moveY = 0;
    input.keyMove = false;
  }
  // pushing the joystick all the way also runs fast
  const full = Math.hypot(input.moveX, input.moveY) > 0.92 && !input.keyMove;
  input.sprint = sprintHeld || full || keys.has('ShiftLeft') || keys.has('ShiftRight');
}

// Called at the end of each frame
export function endInputFrame() {
  input.lookDX = input.lookDY = 0;
  input.jump = false;
  input.drop = false;
}
