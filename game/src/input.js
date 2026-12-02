// Input: keyboard (arrows / WASD, Space, P, R, M, Enter) and mouse.
// Mouse driving: hold the pointer on the canvas to throttle, and steer by how
// far left or right of the car the pointer sits. Buttons are plain DOM, so a
// mouse alone can start, pause and restart the race.
export function makeInput(canvas, onAction) {
  const input = {
    up: false, down: false, left: false, right: false,
    mouseThrottle: false, mouseSteer: 0,
  };
  const keyMap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };
  window.addEventListener('keydown', (e) => {
    const key = keyMap[e.code];
    if (key) { input[key] = true; e.preventDefault(); return; }
    if (e.code === 'Space') { input.up = true; e.preventDefault(); return; }
    if (e.code === 'KeyP' || e.code === 'Escape') { onAction('pause'); return; }
    if (e.code === 'KeyR') { onAction('restart'); return; }
    if (e.code === 'KeyM') { onAction('mute'); return; }
    if (e.code === 'Enter') { onAction('confirm'); }
  });
  window.addEventListener('keyup', (e) => {
    const key = keyMap[e.code];
    if (key) { input[key] = false; return; }
    if (e.code === 'Space') input.up = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.mouseThrottle = false;
    input.mouseSteer = 0;
  });
  function steerFromPointer(e) {
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (canvas.width / rect.width);
    // Steer toward the pointer's horizontal offset from the car, on screen.
    const dx = px - input.carX;
    input.mouseSteer = Math.max(-1, Math.min(1, dx / 160));
  }
  canvas.addEventListener('pointerdown', (e) => {
    input.mouseThrottle = true;
    steerFromPointer(e);
    input.audioResume?.();
  });
  window.addEventListener('pointermove', (e) => {
    if (input.mouseThrottle) steerFromPointer(e);
  });
  window.addEventListener('pointerup', () => {
    input.mouseThrottle = false;
    input.mouseSteer = 0;
  });
  // The main loop writes the player's screen x here each frame.
  input.carX = 640;
  input.audioResume = null;
  return input;
}
