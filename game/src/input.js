// Keyboard and mouse input: arrows/WASD move, Shift sprints, C or a
// mouse click drops a chalk mark, M toggles the big map, P pauses.
export function makeInput(canvas, hooks) {
  const input = {
    left: false, right: false, up: false, down: false, sprint: false,
  };
  const keyMap = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  };
  window.addEventListener('keydown', (event) => {
    if (keyMap[event.code]) { input[keyMap[event.code]] = true; event.preventDefault(); }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.sprint = true;
    if (event.code === 'KeyC') hooks.onChalk();
    if (event.code === 'KeyM') hooks.onMap();
    if (event.code === 'KeyP' || event.code === 'Escape') hooks.onPause();
    if (event.code === 'Enter' || event.code === 'Space') hooks.onConfirm();
    if (event.code === 'KeyR') hooks.onRestart();
    hooks.onAnyKey();
  });
  window.addEventListener('keyup', (event) => {
    if (keyMap[event.code]) input[keyMap[event.code]] = false;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.sprint = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    hooks.onClick(x, y);
    hooks.onAnyKey();
  });
  return input;
}
