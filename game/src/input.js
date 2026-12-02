// Keyboard (and mouse-hold steering) input. Keys are read as a live set, so
// the game loop and the autopilot both ask the same question: what is the
// driver doing right now?
export function createInput() {
  const keys = new Set();
  const input = {
    keys,
    mouseSteer: 0,
    mouseDown: false,
    attach() {
      window.addEventListener('keydown', (event) => {
        keys.add(event.code);
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
      });
      window.addEventListener('keyup', (event) => keys.delete(event.code));
      window.addEventListener('blur', () => keys.clear());
      window.addEventListener('mousedown', (event) => {
        input.mouseDown = true;
        input.mouseSteer = event.clientX < window.innerWidth / 2 ? -1 : 1;
      });
      window.addEventListener('mouseup', () => { input.mouseDown = false; input.mouseSteer = 0; });
    },
  };
  return input;
}

// Translate the live keys into a drive command for the physics step.
export function readDrive(input) {
  const keys = input.keys;
  const up = keys.has('ArrowUp') || keys.has('KeyW');
  const down = keys.has('ArrowDown') || keys.has('KeyS');
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  let steer = 0;
  if (left) steer -= 1;
  if (right) steer += 1;
  if (steer === 0 && input.mouseDown) steer = input.mouseSteer;
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer,
    drift: keys.has('Space') || keys.has('ShiftLeft'),
  };
}
