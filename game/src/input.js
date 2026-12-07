// Keyboard and mouse state for Striker Showdown. The game reads held keys every frame and
// consumes one-frame presses (pass, shoot, start, restart) so a single tap never fires twice.
const heldKeys = new Set();
const freshPresses = new Set();
let mouseX = 0;
let mouseY = 0;
let mouseClicked = false;

function keyName(event) {
  return event.code;
}

export function attachInput(canvas, onAnyKey) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) freshPresses.add(keyName(event));
    heldKeys.add(keyName(event));
    if (onAnyKey) onAnyKey();
  });
  window.addEventListener('keyup', (event) => {
    heldKeys.delete(keyName(event));
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    mouseClicked = true;
    if (onAnyKey) onAnyKey();
  });
  window.addEventListener('blur', () => {
    heldKeys.clear();
  });
}

export function isHeld(code) {
  return heldKeys.has(code);
}

/** True only on the frame the key went down; the main loop clears presses each frame. */
export function wasPressed(code) {
  return freshPresses.has(code);
}

export function mousePosition() {
  return { x: mouseX, y: mouseY };
}

export function mouseWasClicked() {
  return mouseClicked;
}

export function endFrameInput() {
  freshPresses.clear();
  mouseClicked = false;
}

/** WASD or arrow keys as a unit movement vector for the controlled player. */
export function moveDirection() {
  let x = 0;
  let y = 0;
  if (isHeld('KeyA') || isHeld('ArrowLeft')) x -= 1;
  if (isHeld('KeyD') || isHeld('ArrowRight')) x += 1;
  if (isHeld('KeyW') || isHeld('ArrowUp')) y -= 1;
  if (isHeld('KeyS') || isHeld('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const length = Math.hypot(x, y);
    x /= length;
    y /= length;
  }
  return { x, y };
}

export function sprintHeld() {
  return isHeld('ShiftLeft') || isHeld('ShiftRight');
}
